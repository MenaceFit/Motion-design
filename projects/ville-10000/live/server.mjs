// Live « La Grande Place » — serveur. Le plus simple : double-clic sur LANCER-LE-LIVE (Windows / Mac / Linux).
//   npm run live                                live réel : pseudo TikTok pris dans live/reglages.json (ou --user <compte>)
//   npm run live:sim                            répétition : faux abonnés de TEST (registre out/live-sim/, jamais data/)
// Réglages : live/reglages.json (tiktok, objectif, palier, rythme, port, silenceMinutes) ; clés : live/cles.txt.
// Options (prioritaires) : --user --port --objectif --host 127.0.0.1 --sign-key <Euler> --registry <fichier>
//           --rythme normal|soutenu|rush|test  --test-mode (tests automatiques : rejeu de trames TikTok, registre out/live-test/)
// Scène : http://localhost:8787/   Régie : /control   Santé : /health
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {monitorEventLoopDelay} from 'node:perf_hooks';
import {WebSocketServer} from 'ws';
import sharp from 'sharp';
import {cleanPseudo, moderate, dedupKey, detect, GOAL} from '../shared/ingest.mjs';
import {LiveQueue, RYTHMES} from './core/queue.mjs';
import {prepare} from './core/artist.mjs';
import {Registry} from './core/registry.mjs';
import {hasClaudeKey, makeClient, DEFAULT_MODEL} from './core/claude.mjs';
import {loadConfig} from './core/config.mjs';
import {LiveSession} from './core/session.mjs';
import {Vote} from './core/vote.mjs';
import {Devine} from './core/devine.mjs';
import {Tour} from './core/tour.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d) => {const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d;};
const flag = (k) => argv.includes(`--${k}`);
const SIM = flag('simulate');
const TEST = flag('test-mode');
// réglages : un test ne lit jamais les fichiers de l'utilisateur (ni sa clé API)
const CFG = loadConfig({liveDir: path.join(ROOT, 'live'), argv, env: process.env, useFiles: !TEST});
for (const [k, v] of Object.entries(CFG.env)) if (!process.env[k]) process.env[k] = v;
const PORT = CFG.settings.port;
// jeu affiché : « peintre » (portraits, défaut) ou « tour » (La Tour des 10 000, jeu séparé : --scene tour)
const SCENE = ['peintre', 'tour'].includes(arg('scene')) ? arg('scene') : 'peintre';
// option (désactivée par défaut) : un nouvel abonné avance de N places dans la file. ATTENTION règles TikTok : offrir un
// avantage en échange d'un abonnement peut rendre le live inéligible à la monétisation (voir README-LIVE, section 6).
const PRIORITE = Number(arg('priorite-abonne', CFG.settings.prioriteAbonne ?? 0)) || 0;
const HOST = arg('host', '127.0.0.1'); // régie sans mot de passe : local par défaut
const TIKTOK_USER = CFG.settings.tiktok || null;
const RYTHME = arg('rythme', CFG.settings.rythme === 'auto' ? null : CFG.settings.rythme);
if (RYTHME && !RYTHMES[RYTHME]) throw new Error(`--rythme inconnu : ${RYTHME}`);
// Règle absolue : une répétition ou un test n'écrit JAMAIS dans le vrai registre.
const REGISTRY = SIM ? path.join(ROOT, 'out/live-sim/residents.json')
  : TEST ? path.resolve(ROOT, arg('registry', 'out/live-test/residents.json'))
  : path.resolve(ROOT, arg('registry', 'data/residents.json'));
if ((SIM || TEST) && path.resolve(REGISTRY) === path.resolve(ROOT, 'data/residents.json')) throw new Error('simulation/test interdits sur data/residents.json');
// une répétition repart toujours d'une place vide (les faux abonnés d'une répétition précédente ne reviennent pas)
if (SIM && !flag('reprise')) for (const f of ['residents.json', 'residents.json.journal', 'rejected.json']) fs.rmSync(path.join(path.dirname(REGISTRY), f), {force: true});
// la tour : gardée d'un live à l'autre ; une répétition ou un test ne touche JAMAIS à la vraie tour
const TOUR_FILE = SIM ? path.join(ROOT, 'out/live-sim/tour.json') : TEST ? path.resolve(ROOT, arg('tour-fichier', `out/live-test/tour-${process.pid}.json`))
  : path.join(ROOT, 'data/tour.json');
if ((SIM || TEST) && path.resolve(TOUR_FILE) === path.resolve(ROOT, 'data/tour.json')) throw new Error('simulation/test interdits sur data/tour.json');
if (SIM && SCENE === 'tour' && !flag('reprise')) fs.rmSync(TOUR_FILE, {force: true});
const REJECTED = path.join(path.dirname(REGISTRY), (SIM || TEST) ? 'rejected.json' : 'rejected-live.json');
const MODEL = process.env.GRAFFEUR_MODEL || DEFAULT_MODEL;
const claude = hasClaudeKey() && process.env.GRAFFEUR !== 'local' ? makeClient(process.env.ANTHROPIC_BASE_URL ? {baseURL: process.env.ANTHROPIC_BASE_URL} : {}) : null;
const graffeurMode = claude ? `Claude (${MODEL})` : 'local (sans clé API)';

// ------------------------------------------------------------------ journal
const S = {mode: SIM ? 'simulation' : TEST ? 'test' : TIKTOK_USER && !flag('no-tiktok') ? `TikTok @${TIKTOK_USER}` : 'manuel', connected: SIM || TEST,
  likes: 0, gifts: 0, comments: 0, shares: 0, votes: 0, trouvailles: 0, log: [], started: Date.now(), lastActivity: null, lien: null};
// lien https du tunnel (donné par le lanceur) : affiché dans la régie, à coller dans LIVE Studio (source « Lien »)
process.on('message', (m) => {if (m && typeof m.lien === 'string' && /^https:\/\/[a-z0-9.-]+$/i.test(m.lien)) {S.lien = m.lien; log(`🔗 lien pour LIVE Studio (source « Lien ») : ${S.lien}`);}});
const session = new LiveSession({objectif: CFG.settings.objectif, palier: CFG.settings.palier, objectifLikes: CFG.settings.objectifLikes});
// Clé de la régie : seules les connexions qui la présentent (régie ouverte par le lanceur) peuvent piloter le live.
// Indispensable dès que la scène est accessible par un lien public (tunnel https pour LIVE Studio).
const CLE = arg('cle', process.env.REGIE_CLE || crypto.randomBytes(9).toString('base64url'));
/** Requête arrivée par un tunnel public (Cloudflare…) : scène seulement, jamais la régie ni les commandes. */
// Locale = localhost, 127.0.0.1, ::1, une adresse IP du réseau de la maison, ou un nom en .local (régie sur téléphone).
const localHost = (h = '') => {const host = h.replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase();
  return host === 'localhost' || host === '::1' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.endsWith('.local') || host === '';};
const isPublic = (req) => !!(req.headers['cf-connecting-ip'] || req.headers['cf-ray'] || req.headers['x-forwarded-for'] || req.headers['x-forwarded-host'])
  || !localHost(req.headers.host);
const log = (msg) => {S.log.push(`${new Date().toLocaleTimeString('fr-FR')} ${msg}`); if (S.log.length > 200) S.log.splice(0, S.log.length - 200); console.log(msg);};
process.on('uncaughtException', (e) => {log(`⚠ erreur inattendue : ${e?.stack ?? e}`); try {registry.flush();} catch {}});
process.on('unhandledRejection', (e) => log(`⚠ promesse rejetée : ${e?.stack ?? e}`));

for (const w of CFG.warnings) log(`⚠ réglages : ${w}`);

// ------------------------------------------------------------------ état
const registry = new Registry(REGISTRY, {onWarn: (m) => log(m)});
const peintures = new Map();          // n -> JPEG « tableau » (photo entière), en mémoire seulement
const portraits = new Map();          // n -> PNG en mémoire (jamais sur disque), supprimé après l'effacement
// la corde : les 10 derniers portraits peints restent affichés (EN MÉMOIRE seulement) ; jamais ceux effacés par la panique
const GALLERY_MAX = 10;
const gallery = new Map();            // n -> PNG, du plus ancien au plus récent
// l'album du live : TOUS les croquis terminés de ce live (vignettes 192 px, EN MÉMOIRE seulement, jamais sur disque)
const ALBUM_MAX = 600;
const album = new Map();              // n -> {n, pseudo, png}
const albumOut = () => ({total: album.size, items: [...album.values()].slice(-150).map(({n, pseudo}) => ({n, pseudo, src: `/album/${n}.png`}))});
async function addToAlbum(n, pseudo, png) {
  try {
    const meta = await sharp(png).metadata();
    const w = meta.width > meta.height ? Math.floor(meta.width / 2) : meta.width;   // atlas : moitié gauche = portrait couleur
    const thumb = await sharp(png).extract({left: 0, top: 0, width: w, height: meta.height}).resize(192, 192).png({compressionLevel: 8}).toBuffer();
    if (registry.find((x) => x.n === n)?.banni) return;
    album.delete(n); album.set(n, {n, pseudo, png: thumb});
    while (album.size > ALBUM_MAX) album.delete(album.keys().next().value);
    pushState();
  } catch (e) {log(`⚠ album N°${n} : ${e?.message ?? e}`);}
}
// vote du chat (couleur de l'atelier) : toutes les voteMinutes (0 = jamais tout seul), ou depuis la régie
const vote = new Vote();
let ambiance = null, lastVoteEnd = Date.now();
const VOTE_EVERY = SCENE === 'tour' ? 0 : (CFG.settings.voteMinutes ?? 5) * 60000;
function startVote() {
  if (vote.actif) return;
  const s = vote.start(Number(arg('vote-secondes', 45)) * 1000, ambiance?.mot ?? null);
  log(`🗳 vote : ${s.options.map((o) => o.mot).join(' ou ')} (${s.dureeS} s)`);
  broadcast({type: 'vote', ...s}); pushState();
}
setInterval(() => {
  const r = vote.tick();
  if (r) {
    lastVoteEnd = Date.now();
    if (r.gagnant) ambiance = r.gagnant;
    log(r.gagnant ? `🗳 ${r.gagnant.mot} gagne (${r.total} vote(s))` : '🗳 vote sans participant');
    broadcast({type: 'vote-fin', ...r}); pushState();
  }
  if (VOTE_EVERY > 0 && !vote.actif && !devine.manche && S.connected && !queue.paused && Date.now() - lastVoteEnd > VOTE_EVERY) startVote();
}, 500);
let recordSpectateurs = 0, lastRecord = 0;
// mini-jeu « Devine le dessin » : jeu = portraits (jamais tout seul) | alterne (quand la file est vide, et après
// devineToutesLes portraits) | devine (manches en continu, les portraits attendent)
const devine = new Devine({dureeMs: Number(arg('devine-secondes', 45)) * 1000, pauseMs: Number(arg('devine-pause', 7)) * 1000});
// les tests automatiques ne lancent jamais de manche toute seule (sauf --jeu) : leurs files vides restent vides
let jeu = SCENE === 'tour' ? 'portraits' : arg('jeu', TEST ? 'portraits' : CFG.settings.jeu), portraitsDepuisManche = 0, mancheDemandee = false, libreDepuis = null, lastProche = 0;
const DEVINE_TOUS = Number(arg('devine-tous', CFG.settings.devineToutesLes));
const ATTENTE_LIBRE = Number(arg('devine-attente', 6)) * 1000;
function startManche(raison) {
  if (devine.manche) return;
  mancheDemandee = false;
  const s = devine.start();
  queue.hold = true;
  log(`✏️ Devine le dessin : manche ${s.manche.id} (${raison})`);
  broadcast({type: 'devine', ...s}); pushState();
}
setInterval(() => {
  const r = devine.tick();
  if (r?.type === 'perdu') {log(`✏️ personne n'a trouvé : ${r.mot}`); broadcast({type: 'devine-perdu', mot: r.mot}); pushState();}
  if (r?.type === 'termine') {portraitsDepuisManche = 0; queue.hold = jeu === 'devine'; pushState();}
  const libre = !queue.current && queue.waiting.length === 0;
  libreDepuis = libre ? libreDepuis ?? Date.now() : null;
  if (devine.manche || queue.current || queue.paused || !S.connected || vote.actif) return;
  const pause = Date.now() - devine.dernierFin;
  if (mancheDemandee) startManche('régie');
  else if (jeu === 'devine' && pause > 3000) startManche('mode jeu');
  else if (jeu === 'alterne' && queue.hold) startManche(`après ${DEVINE_TOUS} portraits`);
  else if (jeu === 'alterne' && libre && Date.now() - libreDepuis > ATTENTE_LIBRE && pause > 10000) startManche('file vide');
}, 250);
// voix du peintre (fichiers ElevenLabs découpés) : activée par défaut, coupée depuis la régie
const VOIX_DIR = path.join(ROOT, 'voix/peintre');
let voixOn = CFG.settings.voix !== false;
const lag = monitorEventLoopDelay({resolution: 20}); lag.enable();
const clients = new Set();
const send = (ws, m) => {if (ws.readyState === 1) ws.send(JSON.stringify(m));};
const broadcast = (m, only = null) => {const s = JSON.stringify(m); for (const c of clients) if (c.readyState === 1 && (!only || only(c))) c.send(s);};

const queue = new LiveQueue({rythme: RYTHME, onEvent: (type, d) => onQueue(type, d)});
queue.hold = jeu === 'devine';
const itemOut = (it, {galerie = false} = {}) => it && ({n: it.n, pseudo: it.pseudo, look: it.look ?? null, metier: it.metier ?? null, couleur: it.couleur ?? null,
  portrait: (galerie ? gallery.has(it.n) : it.hasPortrait) ? `/portrait/${it.n}.png` : null, peinture: !galerie && peintures.has(it.n) ? `/portrait/${it.n}-p.jpg` : null, secours: it.secours ?? null, via: it.via, retire: !!it.retire});
function publicState() {
  const q = queue.snapshot();
  return {type: 'state', mode: S.mode, connected: S.connected, paused: q.paused, graffeur: graffeurMode,
    scene: SCENE, tour: tour?.snapshot() ?? null, prioriteAbonne: PRIORITE, total: registry.size, goal: GOAL, voix: voixOn, jeu, devine: devine.snapshot(), album: albumOut(), vote: vote.snapshot(), ambiance, partages: S.shares, liveFollows: session.abonnes, likes: S.likes, session: session.snapshot(), appel: CFG.settings.appel,
    // les 60 premiers suffisent à l'écran et à la régie (un état léger, même avec 1 000 personnes en attente)
    queue: q.waiting.slice(0, 60).map((w) => ({...w, portrait: w.hasPortrait ? `/portrait/${w.n}.png` : null, peinture: peintures.has(w.n) ? `/portrait/${w.n}-p.jpg` : null})), queueTotal: q.waiting.length,
    current: q.current && {item: itemOut(q.current.item), timings: q.current.timings, rythme: q.current.rythme, phase: q.current.phase, elapsed: q.current.elapsed},
    recent: q.recent.map((r) => itemOut(r, {galerie: true}))};
}
let stateTimer = null;
const pushState = () => {if (!stateTimer) stateTimer = setTimeout(() => {stateTimer = null; broadcast(publicState());}, 30);};

function onQueue(type, d) {
  if (type === 'start') {
    broadcast({type: 'paint', item: itemOut(d.item), timings: d.timings, rythme: d.rythme, elapsed: 0});
    log(`🎨 peinture N°${d.item.n} ${d.item.pseudo} (${d.rythme}${d.item.secours ? `, secours : ${d.item.secours}` : ''})`);
  }
  if (type === 'phase') broadcast({type: 'phase', phase: d.phase, n: d.item.n});
  if (type === 'done') {
    session.peints++;
    // après N portraits (mode alterné) : la file attend, une manche de « Devine le dessin » commence
    if (jeu === 'alterne' && DEVINE_TOUS > 0 && ++portraitsDepuisManche >= DEVINE_TOUS && queue.waiting.length) queue.hold = true;
    registry.set(d.item.n, {peint: true}, ['_avatarUrl']);
    const png = portraits.get(d.item.n);
    if (png && !d.item.retire) {gallery.delete(d.item.n); gallery.set(d.item.n, png); while (gallery.size > GALLERY_MAX) gallery.delete(gallery.keys().next().value); addToAlbum(d.item.n, d.item.pseudo, peintures.get(d.item.n) ?? png);}
    portraits.delete(d.item.n); peintures.delete(d.item.n);
  }
  pushState();
}
setInterval(() => queue.tick(), 50);

// ------------------------------------------------------------------ entrée d'un spectateur
function reject(who, reason) {
  let list = [];
  try {list = JSON.parse(fs.readFileSync(REJECTED, 'utf8'));} catch {}
  list.push({pseudo: who.pseudo, tiktokId: who.tiktokId ?? null, reason, date: new Date().toISOString()});
  fs.writeFileSync(REJECTED, JSON.stringify(list.slice(-2000), null, 2));
  log(`✗ ${who.pseudo ?? who.tiktokId} — ${reason}`);
  return {ok: false, reason};
}
// Préparation des portraits : 3 à la fois, dans l'ordre d'arrivée (un pic d'abonnements ne sature pas la machine
// et la tête de file est toujours servie en premier).
const PREP_CONCURRENCY = Number(arg('prep', 3));
const prepWaiting = []; let prepRunning = 0;
function pumpPrep() {
  while (prepRunning < PREP_CONCURRENCY && prepWaiting.length) {
    const job = prepWaiting.shift();
    prepRunning++;
    job().finally(() => {prepRunning--; pumpPrep();});
  }
}
function startPreparation(r, who) {
  prepWaiting.push(() => runPreparation(r, who));
  pumpPrep();
}
function runPreparation(r, who) {
  if (registry.find((x) => x.n === r.n)?.banni) return Promise.resolve();
  return prepare({pseudo: r.pseudo, avatarUrl: who.avatarUrl, avatarBuffer: who.avatarBuffer}, {claude, model: MODEL}).then((p) => {
    if (registry.find((x) => x.n === r.n)?.banni) return;
    if (p.png) portraits.set(r.n, p.png);
    if (p.peinture) peintures.set(r.n, p.peinture);
    const look = {...p.look, metier: r.metier ?? p.look.metier};
    registry.set(r.n, {look, ...(p.photoOk ? {} : {photoRefusee: true})});
    queue.markReady(r.n, {look, secours: p.secours, hasPortrait: !!p.png, photoOk: p.photoOk});
    if (p.erreurs.length) log(`  N°${r.n} ${r.pseudo} : ${p.erreurs.join(' ; ')}`);
  }).catch((e) => {log(`⚠ préparation N°${r.n} : ${e?.message ?? e}`); queue.markReady(r.n, {secours: 'erreur de préparation', hasPortrait: false});});
}
/** who = {tiktokId, uniqueId, nickname, avatarUrl?, avatarBuffer?, texte?, via} */
function enter(who) {
  const raw = who.nickname || who.uniqueId;
  let {display, reason} = cleanPseudo(raw);
  if (!display && who.uniqueId && who.uniqueId !== raw) ({display, reason} = cleanPseudo(who.uniqueId));
  if (!display) return reject({pseudo: raw, tiktokId: who.tiktokId}, reason);
  const bad = moderate(display) ?? moderate(who.uniqueId ?? '') ?? moderate(who.texte ?? '');
  if (bad) return reject({pseudo: display, tiktokId: who.tiktokId}, bad);
  const key = dedupKey(display.replace('…', ''));
  const known = registry.find((r) => (who.tiktokId && r.tiktokId === who.tiktokId) || r.key === key);
  if (known) {
    if (known.banni) return {ok: false, reason: 'retiré par la régie'};
    if (who.via === 'chat') broadcast({type: 'toast', text: `${known.pseudo} habite déjà la ville : N°${known.n}`});
    return {ok: false, reason: 'déjà habitant', n: known.n};
  }
  if (registry.residents.length >= GOAL) {broadcast({type: 'toast', text: 'La ville est complète : 10 000 habitants !'}); return {ok: false, reason: 'complet'};}
  const {metier, couleur, couleurNom} = detect(who.texte ?? '', raw);
  const r = registry.add({n: registry.nextN(), pseudo: display, key, tiktokId: who.tiktokId ?? null, metier, couleur, couleurNom,
    date: new Date().toISOString(), episode: null, source: 'live', look: null, peint: false, ...(who.avatarUrl ? {_avatarUrl: who.avatarUrl} : {})});
  queue.enqueue({n: r.n, pseudo: display, metier, couleur, via: who.via});
  log(`+ N°${r.n} ${display} (${who.via})`);
  {const rang = queue.waiting.length + (queue.current ? 1 : 0); const t = queue.current?.timings; const per = t ? t.approche + t.peinture + t.pose + t.effacement : 10;
    broadcast({type: 'place', pseudo: display, n: r.n, via: who.via, rang, attenteS: Math.round(Math.max(0, rang - 1) * per)});}
  startPreparation(r, who);
  return {ok: true, n: r.n};
}

// reprise après redémarrage : ceux qui étaient dans la file (numéro attribué, pas encore peints) y retournent, dans l'ordre
for (const r of registry.residents) {
  if (r.source === 'live' && r.peint === false && !r.banni) {
    queue.enqueue({n: r.n, pseudo: r.pseudo, metier: r.metier, couleur: r.couleur, via: 'reprise'});
    startPreparation(r, {avatarUrl: r._avatarUrl});
  }
}
if (queue.waiting.length) log(`↺ reprise : ${queue.waiting.length} personne(s) remise(s) dans la file`);

// ------------------------------------------------------------------ événements de foule (effets visuels seulement, jamais de priorité)
let likeAcc = 0, lastComment = 0, lastShare = 0;
setInterval(() => {if (likeAcc) {broadcast({type: 'likes', count: likeAcc}); likeAcc = 0;}}, 1000);
function celebrate(g) {
  log(`🎉 OBJECTIF ATTEINT : ${g.abonnes} abonnés pendant ce live ! Prochain objectif : ${g.prochain}`);
  broadcast({type: 'objectif', ...g});
}
const handlers = {
  follow: (u) => {
    const g = session.follow(u.tiktokId ?? null);
    const r = enter({...u, via: SIM ? 'simulation' : 'follow'});
    let rang = null;
    if (PRIORITE > 0 && r?.n) {
      rang = queue.avancer(r.n, PRIORITE);
      if (rang !== null) {rang += queue.current ? 1 : 0; log(`⭐ N°${r.n} avance de ${PRIORITE} places (abonnement) : ${rang}e`);}
    }
    {const {display} = cleanPseudo(u?.nickname || u?.uniqueId || ''); if (display && !moderate(display)) broadcast({type: 'abonne', pseudo: display, ...(rang ? {places: PRIORITE, rang} : {})});}
    if (g) celebrate(g);
    pushState();
    return r;
  },
  chatCommand: (u, cmd) => (cmd.cmd === 'moi' ? enter({...u, texte: cmd.texte, via: 'chat'}) : null),
  // n'importe quel commentaire : petite réaction à l'écran (pseudo seulement, jamais le texte du commentaire)
  comment: (u, texte = '') => {
    if (devine.manche?.etat === 'jeu') {
      const {display: nom0} = cleanPseudo(u?.nickname || u?.uniqueId || '');
      const nom = nom0 && !moderate(nom0) && !moderate(u?.uniqueId ?? '') ? nom0 : 'un spectateur';
      const g = devine.propose(nom, texte);
      if (g?.gagne) {S.trouvailles++; log(`🏆 ${nom} a trouvé « ${g.mot} » (+${g.points})`); broadcast({type: 'devine-gagne', ...g}); pushState();}
      else if (g?.proche && Date.now() - lastProche > 2500) {lastProche = Date.now(); broadcast({type: 'devine-proche', pseudo: nom});}
    }
    if (vote.actif && vote.vote(u?.tiktokId || u?.uniqueId, texte)) {S.votes++; pushState();}
    const {display} = cleanPseudo(u?.nickname || u?.uniqueId || '');
    if (!display || moderate(display) || moderate(u?.uniqueId ?? '')) return;
    const now = Date.now();
    if (now - lastComment < 700) return;          // au plus ~1,4 réaction par seconde, même si le chat s'emballe
    lastComment = now; S.comments++;
    broadcast({type: 'comment', pseudo: display});
  },
  like: (n) => {
    S.likes += n; likeAcc += n;
    const g = session.like(n);
    if (g) {log(`❤️ OBJECTIF DE LIKES ATTEINT : ${g.likes} likes ! Feu d'artifice. Prochain : ${g.prochain}`); broadcast({type: 'likes-objectif', ...g});}
  },
  // partage du live : remerciement public (jamais de récompense promise : règles TikTok)
  share: (u) => {
    S.shares++;
    const {display} = cleanPseudo(u?.nickname || u?.uniqueId || '');
    const ok = display && !moderate(display);
    const now = Date.now();
    if (now - lastShare > 1500) {lastShare = now; broadcast({type: 'share', pseudo: ok ? display : '', total: S.shares});}
    pushState();
  },
  gift: (pseudo, count) => {S.gifts += count; broadcast({type: 'gift', pseudo, count});},
  status: (ok, msg) => {S.connected = ok; log(msg); pushState();},
  error: (msg) => log(`⚠ ${msg}`),
  viewers: (n) => {
    const before = session.spectateurs; session.viewers(n); if (before !== session.spectateurs) pushState();
    // record de spectateurs du live (à partir de 10, au plus une fête toutes les 2 min)
    if (session.spectateurs >= 10 && session.spectateurs > recordSpectateurs) {
      const first = recordSpectateurs === 0; recordSpectateurs = session.spectateurs;
      if (!first && Date.now() - lastRecord > 120000) {lastRecord = Date.now(); log(`👀 record de spectateurs : ${recordSpectateurs}`); broadcast({type: 'record', n: recordSpectateurs});}
    }
  },
  activity: () => {S.lastActivity = Date.now();},
};
// ------------------------------------------------------------------ La Tour des 10 000 (jeu séparé)
const tour = SCENE === 'tour' ? new Tour({fichier: TOUR_FILE, palierLikes: Number(arg('palier-grue', 300))}) : null;
function poserBrique(u, type) {
  const raw = u?.nickname || u?.uniqueId || '';
  let {display, reason} = cleanPseudo(raw);
  if (!display && u?.uniqueId) ({display, reason} = cleanPseudo(u.uniqueId));
  if (!display) return {ok: false, reason};
  const bad = moderate(display) ?? moderate(u?.uniqueId ?? '');
  if (bad) {log(`✗ brique refusée : ${display} — ${bad}`); return {ok: false, reason: bad};}
  const r = tour.ajouter({pseudo: display, id: u?.tiktokId ?? u?.uniqueId ?? display, type});
  if (r.deja) return {ok: false, reason: 'déjà posée pendant ce live', n: r.bloc.n};
  if (r.dore) {log(`✨ brique n°${r.bloc.n} de ${display} devient dorée (abonnement)`); broadcast({type: 'tour-dore', bloc: r.bloc});}
  else {
    log(`🧱 brique n°${r.bloc.n} : ${display}${type === 'abonne' ? ' (abonné, dorée)' : ''} — ${tour.hauteur} m`);
    broadcast({type: 'tour-bloc', bloc: r.bloc, hauteur: tour.hauteur, repere: r.repere});
    if (r.repere) log(`🎉 la tour dépasse ${r.repere.nom} (${r.repere.m} m) !`);
  }
  pushState();
  return {ok: true, n: r.bloc.n};
}
if (tour) {
  setInterval(() => {try {tour.save();} catch (e) {log(`⚠ tour non enregistrée : ${e?.message ?? e}`);}}, 3000).unref();
  handlers.follow = (u) => {
    const g = session.follow(u.tiktokId ?? null);
    const r = poserBrique(u, 'abonne');
    {const {display} = cleanPseudo(u?.nickname || u?.uniqueId || ''); if (display && !moderate(display)) broadcast({type: 'abonne', pseudo: display});}
    if (g) celebrate(g);
    pushState();
    return r;
  };
  handlers.chatCommand = (u, cmd) => (cmd.cmd === 'moi' ? poserBrique(u, 'chat') : null);
  handlers.tour = true;   // la répétition envoie aussi des « moi » du chat
  const like0 = handlers.like;
  handlers.like = (n) => {
    like0(n);
    for (const r of tour.like(n)) {log(`🏗 la grue pose un étage bonus (${r.bloc.pseudo})`); broadcast({type: 'tour-bloc', bloc: r.bloc, hauteur: tour.hauteur, repere: r.repere});}
  };
  log(`🧱 La Tour des 10 000 : ${tour.blocs.length} briques (${tour.hauteur} m), live n°${tour.lives}`);
}
let replay = null;
if (SIM) (await import('./sources/simulate.mjs')).simulate(handlers, {rate: Number(arg('rate', 6))});
else if (TEST) replay = (await import('./sources/tiktok.mjs')).replaySource(handlers);
else if (TIKTOK_USER && !flag('no-tiktok')) (await import('./sources/tiktok.mjs')).connectTikTok(TIKTOK_USER, handlers,
  {signApiKey: arg('sign-key', process.env.EULER_API_KEY), silenceMs: CFG.settings.silenceMinutes * 60000});

// ------------------------------------------------------------------ régie
function command(m) {
  switch (m?.cmd) {
    case 'add': if (m.pseudo && tour) return poserBrique({nickname: String(m.pseudo).slice(0, 60)}, 'chat');
      if (m.pseudo) return enter({nickname: String(m.pseudo).slice(0, 60), texte: String(m.texte ?? '').slice(0, 80), via: 'manuel'}); break;
    case 'pause': queue.paused ? queue.resume() : queue.pause(); log(queue.paused ? '⏸ pause' : '▶ reprise'); break;
    case 'skip': queue.skip(); break;
    case 'erase': if (queue.eraseNow()) {if (queue.current) gallery.delete(queue.current.item.n); log('🧽 effacement immédiat demandé par la régie (pas sur la corde)');} break;
    case 'vote': startVote(); break;
    case 'jeu': if (['portraits', 'alterne', 'devine'].includes(m.value)) {jeu = m.value; queue.hold = !!devine.manche || jeu === 'devine'; portraitsDepuisManche = 0; log(`🎮 jeu : ${jeu}`);} break;
    case 'manche': if (devine.manche?.etat !== 'jeu') {mancheDemandee = true; queue.hold = true; log(queue.current ? '✏️ manche demandée : elle commence après le portrait en cours' : '✏️ manche demandée');} break;
    case 'stopManche': if (devine.manche) {devine.stop(); queue.hold = jeu === 'devine'; log('✏️ manche arrêtée par la régie'); broadcast({type: 'devine-stop'});} mancheDemandee = false; break;
    case 'album': broadcast({type: 'album-show'}); log(`📚 album montré (${album.size} croquis)`); break;
    case 'voix': voixOn = typeof m.on === 'boolean' ? m.on : !voixOn; log(voixOn ? '🗣 voix du peintre activée' : '🔇 voix du peintre coupée'); break;
    case 'dire': if (/^[a-z]{2,12}$/.test(String(m.categorie ?? ''))) broadcast({type: 'dire', categorie: m.categorie}); break;
    case 'objectif': if (session.setObjectif(m.value)) log(`🎯 objectif du live : ${session.objectif} abonnés`); break;
    case 'objectifLikes': if (session.setObjectifLikes(m.value)) log(`❤️ objectif de likes : ${session.likesObjectif}`); break;
    case 'brique': if (tour && tour.retirer(m.n)) log(`⛔ brique n°${m.n} retirée`); break;
    case 'ban': {
      const r = registry.find((x) => x.n === Number(m.n));
      if (r) {registry.set(r.n, {banni: true}, ['_avatarUrl']); queue.remove(r.n); portraits.delete(r.n); peintures.delete(r.n); gallery.delete(r.n); album.delete(r.n); log(`⛔ N°${r.n} ${r.pseudo} retiré`);}
      break;
    }
  }
  pushState();
  return null;
}

// ------------------------------------------------------------------ HTTP + WebSocket
const DIST = path.join(ROOT, 'live/scene/dist');
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'};
const inside = (base, f) => f === base || f.startsWith(base + path.sep);
const serveFile = (res, f) => {
  if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {res.writeHead(404); return res.end('introuvable');}
  res.writeHead(200, {'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache'});
  fs.createReadStream(f).pipe(res);
};
const json = (res, code, o) => {res.writeHead(code, {'content-type': 'application/json'}); res.end(JSON.stringify(o));};
const server = http.createServer(async (req, res) => {
  let url;
  try {url = decodeURIComponent(new URL(req.url, 'http://x').pathname);} catch {res.writeHead(400); return res.end();}
  // tunnel public : la scène et ses fichiers seulement
  if (isPublic(req) && (url === '/health' || url === '/control' || url === '/album' || url.startsWith('/test/'))) {res.writeHead(403, {'content-type': 'text/plain; charset=utf-8'}); return res.end('réservé à ton ordinateur');}
  if (url === '/health') {
    const q = queue.snapshot();
    return json(res, 200, {ok: true, pid: process.pid, mode: S.mode, connected: S.connected, graffeur: graffeurMode, enFile: q.waiting.length, enCours: q.current?.item.n ?? null,
      phase: q.current?.phase ?? null, habitants: registry.size, portraitsEnMemoire: portraits.size, clients: clients.size, liveFollows: session.abonnes,
      session: session.snapshot(), ecrans: ecrans(), port: PORT, tiktokSilenceS: S.lastActivity ? Math.round((Date.now() - S.lastActivity) / 1000) : null,
      galerie: gallery.size, album: album.size, voix: voixOn, commentaires: S.comments, partages: S.shares, votes: S.votes, ambiance: ambiance?.mot ?? null, scene: SCENE, briques: tour?.blocs.length ?? null, jeu, manches: devine.nb, trouvailles: S.trouvailles, lagP99ms: Math.round(lag.percentile(99) / 1e6), rssMo: Math.round(process.memoryUsage().rss / 1e6), uptimeS: Math.round((Date.now() - S.started) / 1000), ecrituresRegistre: registry.writes});
  }
  const pj = url.match(/^\/portrait\/(\d+)-p\.jpg$/);
  if (pj) {
    const n = Number(pj[1]);
    const jpg = queue.current?.item.n === n || queue.waiting.slice(0, 60).some((w) => w.n === n) ? peintures.get(n) : null;
    if (!jpg) {res.writeHead(404, {'cache-control': 'no-store'}); return res.end();}
    res.writeHead(200, {'content-type': 'image/jpeg', 'cache-control': 'no-store'});
    return res.end(jpg);
  }
  const pm = url.match(/^\/portrait\/(\d+)\.png$/);
  if (pm) {
    // servis : le portrait en cours, la file (médaillons du panneau « file d'attente ») et les 10 de la galerie ;
    // rien d'autre, rien sur disque
    const n = Number(pm[1]);
    const allowed = queue.current?.item.n === n || queue.waiting.slice(0, 60).some((w) => w.n === n);
    const png = allowed ? portraits.get(n) : gallery.get(n);
    if (!png) {res.writeHead(404, {'cache-control': 'no-store'}); return res.end();}
    res.writeHead(200, {'content-type': 'image/png', 'cache-control': 'no-store'});
    return res.end(png);
  }
  if (url === '/test/frame' && req.method === 'POST') {
    if (!TEST || !replay) {res.writeHead(403); return res.end('mode test uniquement');}
    const chunks = []; for await (const c of req) chunks.push(c);
    try {return json(res, 200, {messages: await replay.feed(Buffer.concat(chunks))});} catch (e) {return json(res, 400, {error: String(e?.message ?? e)});}
  }
  if (url === '/test/flush' && TEST) {registry.flush(); return json(res, 200, {ok: true});}
  const am = url.match(/^\/album\/(\d+)\.png$/);
  if (am) {
    const e = album.get(Number(am[1]));
    if (!e) {res.writeHead(404, {'cache-control': 'no-store'}); return res.end();}
    res.writeHead(200, {'content-type': 'image/png', 'cache-control': 'no-store'});
    return res.end(e.png);
  }
  if (url === '/album') return serveFile(res, path.join(ROOT, 'live/album.html'));
  if (url === '/voix/repliques.json') {
    // manifeste vivant : chaque réplique dit si son fichier audio est présent (sinon : phrase affichée sans voix)
    try {
      const m = JSON.parse(fs.readFileSync(path.join(VOIX_DIR, 'repliques.json'), 'utf8'));
      for (const r of m.repliques) {r.audio = /^[a-z]+-\d{2}\.mp3$/.test(r.fichier) && fs.existsSync(path.join(VOIX_DIR, r.fichier)); delete r.aGenerer;}
      return json(res, 200, m);
    } catch {return json(res, 200, {repliques: []});}
  }
  if (url.startsWith('/voix/')) {const name = url.slice(6); return serveFile(res, /^[a-z]+-\d{2}\.mp3$|^repliques\.json$/.test(name) ? path.join(VOIX_DIR, name) : null);}
  if (url === '/control') return serveFile(res, path.join(ROOT, 'live/control.html'));
  if (url.startsWith('/audio/')) {const f = path.join(ROOT, path.normalize(url)); return serveFile(res, inside(path.join(ROOT, 'audio'), f) ? f : null);}
  if (!fs.existsSync(DIST)) {res.writeHead(500, {'content-type': 'text/plain; charset=utf-8'}); return res.end('Scène non construite : lance « npm run live:build ».');}
  const f = path.join(DIST, path.normalize(url === '/' ? '/index.html' : url));
  const cible = inside(DIST, f) && fs.existsSync(f) && !fs.statSync(f).isDirectory() ? f : path.join(DIST, 'index.html');
  if (SCENE !== 'peintre' && cible === path.join(DIST, 'index.html')) {
    // la page indique à la scène quel jeu afficher (le lien LIVE Studio reste le même : « / »)
    res.writeHead(200, {'content-type': MIME['.html'], 'cache-control': 'no-cache'});
    return res.end(fs.readFileSync(cible, 'utf8').replace('<head>', `<head><script>window.__SCENE=${JSON.stringify(SCENE)}</script>`));
  }
  return serveFile(res, cible);
});
// erreur au démarrage (port occupé…) : message clair et arrêt. Branché AVANT le serveur WebSocket, qui relaie aussi
// l'erreur : sans gestionnaire de son côté, l'exception partait dans uncaughtException et le serveur restait à moitié vivant.
let listenFailed = false;
function onListenError(e) {
  if (listenFailed) return; listenFailed = true;
  if (e.code === 'EADDRINUSE') console.error(`\n✗ Le port ${PORT} est déjà utilisé : un live tourne sans doute déjà dans une autre fenêtre (ferme-la),\n  ou choisis un autre port : « port » dans live/reglages.json, ou --port ${PORT + 1}.\n`);
  else if (e.code === 'EACCES') console.error(`\n✗ Accès refusé au port ${PORT} : choisis un port entre 1024 et 65535.\n`);
  else console.error(`\n✗ Démarrage impossible : ${e?.message ?? e}\n`);
  try {registry.flush();} catch {}
  process.exit(2);
}
server.on('error', onListenError);
const wss = new WebSocketServer({server, path: '/ws', maxPayload: 64 * 1024});
wss.on('error', onListenError);
wss.on('connection', (ws, req) => {
  let cle = null;
  try {cle = new URL(req.url, 'http://x').searchParams.get('cle');} catch {}
  ws.admin = !isPublic(req) && cle !== null && cle.length === CLE.length && crypto.timingSafeEqual(Buffer.from(cle), Buffer.from(CLE));
  clients.add(ws);
  send(ws, publicState());
  const q = queue.snapshot();
  if (q.current) send(ws, {type: 'paint', item: itemOut(q.current.item), timings: q.current.timings, rythme: q.current.rythme, elapsed: q.current.elapsed});
  if (ws.admin) send(ws, {type: 'log', lines: S.log.slice(-60), lien: S.lien}); // journal : régie seulement (jamais par le tunnel)
  ws.on('message', (buf) => {
    let m;
    try {m = JSON.parse(String(buf));} catch (e) {return log(`⚠ commande illisible : ${e?.message}`);}
    if (m?.cmd === 'ecran') return void (ws.ecran = ecranReport(m));   // la scène indique sa fluidité réelle
    if (!ws.admin) {if (!ws.warned) {ws.warned = true; log('⚠ commande refusée : régie sans clé (ouvre la régie depuis le lanceur)');} return send(ws, {type: 'toast-regie', text: 'Commande refusée : ouvre la régie depuis le lanceur (adresse avec ?cle=…)'});}
    try {command(m);} catch (e) {log(`⚠ commande : ${e?.message ?? e}`);}
  });
  ws.on('close', () => clients.delete(ws));
  ws.on('error', () => clients.delete(ws));
});
// fluidité réelle des écrans (scène dans OBS / navigateur) : images/s mesurées par la scène elle-même
const QUALITES = ['haute', 'moyenne', 'basse'];
function ecranReport(m) {
  const fps = Math.round(Number(m.fps));
  const cadre = Array.isArray(m.cadre) && m.cadre.length === 2 && m.cadre.every((v) => Number.isFinite(Number(v)))
    ? m.cadre.map((v) => Math.max(0, Math.min(8000, Math.round(Number(v))))) : null;
  return {fps: Number.isFinite(fps) ? Math.max(0, Math.min(240, fps)) : null, qualite: QUALITES.includes(m.qualite) ? m.qualite : null,
    auto: m.auto === true, cadre, at: Date.now()};
}
const ecrans = () => [...clients].filter((c) => c.ecran && Date.now() - c.ecran.at < 10000).map(({ecran: {fps, qualite, auto, cadre}}) => ({fps, qualite, auto, cadre}));
let lastSlowWarn = 0;
setInterval(() => {
  const e = ecrans();
  const slow = e.filter((x) => x.fps !== null && x.fps < 20);
  if (slow.length && Date.now() - lastSlowWarn > 60000) {
    lastSlowWarn = Date.now();
    log(`⚠ écran lent : ${slow.map((x) => `${x.fps} img/s (${x.qualite})`).join(', ')} — active l'accélération matérielle (OBS) ou ferme les programmes lourds`);
  }
  broadcast({type: 'log', lines: S.log.slice(-30), sante: {lagP99ms: Math.round(lag.percentile(99) / 1e6), rssMo: Math.round(process.memoryUsage().rss / 1e6),
    ecrans: clients.size, portraits: portraits.size, reponse: devine.manche?.e.mot ?? null, commentaires: S.comments, partages: S.shares, votes: S.votes, affichage: e, tiktokSilenceS: S.lastActivity ? Math.round((Date.now() - S.lastActivity) / 1000) : null}, lien: S.lien}, (c) => c.admin);
}, 2000);
setInterval(() => pushState(), 1000); // re-synchronisation régulière des horloges des écrans

// bilan chiffré du live (aucune donnée personnelle), pour suivre la progression vers 10 000
function writeBilan() {
  if (SIM || TEST || (!session.abonnes && !session.peints)) return null;
  const b = {...session.bilan(), habitantsTotal: registry.size, likes: S.likes, cadeaux: S.gifts, commentaires: S.comments, partages: S.shares, manchesDevine: devine.nb, ...(tour ? {tourBriques: tour.blocs.length, tourHauteurM: tour.hauteur, briquesPoseesCeLive: tour.posesCeLive} : {}), trouvailles: S.trouvailles, mode: S.mode};
  const dir = path.join(ROOT, 'out/lives');
  fs.mkdirSync(dir, {recursive: true});
  const f = path.join(dir, `bilan-${b.debut.slice(0, 16).replace(/[:T]/g, '-')}.json`);
  fs.writeFileSync(f, JSON.stringify(b, null, 2) + '\n');
  return {f, b};
}
let stopping = false;
const shutdown = () => {
  if (stopping) return; stopping = true;
  registry.flush();
  try {tour?.save();} catch {}
  try {
    const r = writeBilan();
    if (r) log(`Bilan : ${r.b.abonnesPendantLeLive} abonnés pendant ce live, ${r.b.peints} portraits peints, ${r.b.habitantsTotal} habitants (${path.relative(ROOT, r.f)})`);
  } catch (e) {log(`⚠ bilan non écrit : ${e?.message ?? e}`);}
  log('Arrêt : registre enregistré.');
  process.exit(0);
};
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown); // fenêtre du terminal fermée (Windows : bouton X)
if (process.platform === 'win32') process.on('SIGBREAK', shutdown);
server.listen(PORT, HOST, () => {
  log(`${SCENE === 'tour' ? 'La Tour des 10 000' : 'Le peintre de Londres'} — ${S.mode} — graffeur : ${graffeurMode} — objectif du live : ${session.objectif} abonnés`);
  log(`Scène : http://localhost:${PORT}/   Régie : http://localhost:${PORT}/control?cle=${CLE}   Registre : ${path.relative(ROOT, REGISTRY)}`);
  if (process.send) process.send({ready: true, port: PORT, cle: CLE});
});
