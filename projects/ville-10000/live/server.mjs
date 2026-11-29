// Live « La Grande Place » — serveur.
//   npm run live -- --user <compte_tiktok>      live réel (connecteur TikTok non officiel)
//   npm run live:sim                            répétition : faux abonnés de TEST (registre out/live-sim/, jamais data/)
// Options : --port 8787 --host 127.0.0.1 --sign-key <Euler> --registry <fichier> --rythme normal|soutenu|rush|test
//           --test-mode (tests automatiques : rejeu de trames TikTok via POST /test/frame, registre out/live-test/)
// Scène : http://localhost:8787/   Régie : /control   Santé : /health
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {monitorEventLoopDelay} from 'node:perf_hooks';
import {WebSocketServer} from 'ws';
import {cleanPseudo, moderate, dedupKey, detect, GOAL} from '../shared/ingest.mjs';
import {LiveQueue, RYTHMES} from './core/queue.mjs';
import {prepare} from './core/artist.mjs';
import {Registry} from './core/registry.mjs';
import {hasClaudeKey, makeClient, DEFAULT_MODEL} from './core/claude.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d) => {const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d;};
const flag = (k) => argv.includes(`--${k}`);
const PORT = Number(arg('port', process.env.PORT || 8787));
const HOST = arg('host', '127.0.0.1'); // régie sans mot de passe : local par défaut
const SIM = flag('simulate');
const TEST = flag('test-mode');
const TIKTOK_USER = arg('user', process.env.TIKTOK_USER);
const RYTHME = arg('rythme', null);
if (RYTHME && !RYTHMES[RYTHME]) throw new Error(`--rythme inconnu : ${RYTHME}`);
// Règle absolue : une répétition ou un test n'écrit JAMAIS dans le vrai registre.
const REGISTRY = SIM ? path.join(ROOT, 'out/live-sim/residents.json')
  : TEST ? path.resolve(ROOT, arg('registry', 'out/live-test/residents.json'))
  : path.resolve(ROOT, arg('registry', 'data/residents.json'));
if ((SIM || TEST) && path.resolve(REGISTRY) === path.resolve(ROOT, 'data/residents.json')) throw new Error('simulation/test interdits sur data/residents.json');
const REJECTED = path.join(path.dirname(REGISTRY), (SIM || TEST) ? 'rejected.json' : 'rejected-live.json');
const MODEL = process.env.GRAFFEUR_MODEL || DEFAULT_MODEL;
const claude = hasClaudeKey() && process.env.GRAFFEUR !== 'local' ? makeClient(process.env.ANTHROPIC_BASE_URL ? {baseURL: process.env.ANTHROPIC_BASE_URL} : {}) : null;
const graffeurMode = claude ? `Claude (${MODEL})` : 'local (sans clé API)';

// ------------------------------------------------------------------ journal
const S = {mode: SIM ? 'simulation' : TEST ? 'test' : TIKTOK_USER ? `TikTok @${TIKTOK_USER}` : 'manuel', connected: SIM || TEST, liveFollows: 0, likes: 0, gifts: 0, log: [], started: Date.now()};
const log = (msg) => {S.log.push(`${new Date().toLocaleTimeString('fr-FR')} ${msg}`); if (S.log.length > 200) S.log.splice(0, S.log.length - 200); console.log(msg);};
process.on('uncaughtException', (e) => {log(`⚠ erreur inattendue : ${e?.stack ?? e}`); try {registry.flush();} catch {}});
process.on('unhandledRejection', (e) => log(`⚠ promesse rejetée : ${e?.stack ?? e}`));

// ------------------------------------------------------------------ état
const registry = new Registry(REGISTRY);
const portraits = new Map();          // n -> PNG en mémoire (jamais sur disque), supprimé après l'effacement
const lag = monitorEventLoopDelay({resolution: 20}); lag.enable();
const clients = new Set();
const send = (ws, m) => {if (ws.readyState === 1) ws.send(JSON.stringify(m));};
const broadcast = (m) => {const s = JSON.stringify(m); for (const c of clients) if (c.readyState === 1) c.send(s);};

const queue = new LiveQueue({rythme: RYTHME, onEvent: (type, d) => onQueue(type, d)});
const itemOut = (it) => it && ({n: it.n, pseudo: it.pseudo, look: it.look ?? null, metier: it.metier ?? null, couleur: it.couleur ?? null,
  portrait: it.hasPortrait ? `/portrait/${it.n}.png` : null, secours: it.secours ?? null, via: it.via});
function publicState() {
  const q = queue.snapshot();
  return {type: 'state', mode: S.mode, connected: S.connected, paused: q.paused, graffeur: graffeurMode,
    total: registry.size, goal: GOAL, liveFollows: S.liveFollows, likes: S.likes,
    queue: q.waiting.map((w) => ({...w, portrait: w.hasPortrait ? `/portrait/${w.n}.png` : null})),
    current: q.current && {item: itemOut(q.current.item), timings: q.current.timings, rythme: q.current.rythme, phase: q.current.phase, elapsed: q.current.elapsed},
    recent: q.recent.map(itemOut)};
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
    registry.set(d.item.n, {peint: true}, ['_avatarUrl']);
    portraits.delete(d.item.n);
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
let likeAcc = 0;
setInterval(() => {if (likeAcc) {broadcast({type: 'likes', count: likeAcc}); likeAcc = 0;}}, 1000);
const handlers = {
  follow: (u) => {S.liveFollows++; return enter({...u, via: SIM ? 'simulation' : 'follow'});},
  chatCommand: (u, cmd) => (cmd.cmd === 'moi' ? enter({...u, texte: cmd.texte, via: 'chat'}) : null),
  like: (n) => {S.likes += n; likeAcc += n;},
  gift: (pseudo, count) => {S.gifts += count; broadcast({type: 'gift', pseudo, count});},
  status: (ok, msg) => {S.connected = ok; log(msg); pushState();},
  error: (msg) => log(`⚠ ${msg}`),
};
let replay = null;
if (SIM) (await import('./sources/simulate.mjs')).simulate(handlers, {rate: Number(arg('rate', 6))});
else if (TEST) replay = (await import('./sources/tiktok.mjs')).replaySource(handlers);
else if (TIKTOK_USER && !flag('no-tiktok')) (await import('./sources/tiktok.mjs')).connectTikTok(TIKTOK_USER, handlers, {signApiKey: arg('sign-key', process.env.EULER_API_KEY)});

// ------------------------------------------------------------------ régie
function command(m) {
  switch (m?.cmd) {
    case 'add': if (m.pseudo) return enter({nickname: String(m.pseudo).slice(0, 60), texte: String(m.texte ?? '').slice(0, 80), via: 'manuel'}); break;
    case 'pause': queue.paused ? queue.resume() : queue.pause(); log(queue.paused ? '⏸ pause' : '▶ reprise'); break;
    case 'skip': queue.skip(); break;
    case 'erase': if (queue.eraseNow()) log('🧽 effacement immédiat demandé par la régie'); break;
    case 'ban': {
      const r = registry.find((x) => x.n === Number(m.n));
      if (r) {registry.set(r.n, {banni: true}, ['_avatarUrl']); queue.remove(r.n); portraits.delete(r.n); log(`⛔ N°${r.n} ${r.pseudo} retiré`);}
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
  if (url === '/health') {
    const q = queue.snapshot();
    return json(res, 200, {ok: true, mode: S.mode, connected: S.connected, graffeur: graffeurMode, enFile: q.waiting.length, enCours: q.current?.item.n ?? null,
      phase: q.current?.phase ?? null, habitants: registry.size, portraitsEnMemoire: portraits.size, clients: clients.size, liveFollows: S.liveFollows,
      lagP99ms: Math.round(lag.percentile(99) / 1e6), rssMo: Math.round(process.memoryUsage().rss / 1e6), uptimeS: Math.round((Date.now() - S.started) / 1000), ecrituresRegistre: registry.writes});
  }
  const pm = url.match(/^\/portrait\/(\d+)\.png$/);
  if (pm) {
    // seuls le portrait en cours et les 2 suivants (préchargement) sont servis ; jamais d'archive
    const n = Number(pm[1]);
    const allowed = queue.current?.item.n === n || queue.waiting.slice(0, 2).some((w) => w.n === n);
    const png = allowed ? portraits.get(n) : null;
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
  if (url === '/control') return serveFile(res, path.join(ROOT, 'live/control.html'));
  if (url.startsWith('/audio/')) {const f = path.join(ROOT, path.normalize(url)); return serveFile(res, inside(path.join(ROOT, 'audio'), f) ? f : null);}
  if (!fs.existsSync(DIST)) {res.writeHead(500, {'content-type': 'text/plain; charset=utf-8'}); return res.end('Scène non construite : lance « npm run live:build ».');}
  const f = path.join(DIST, path.normalize(url === '/' ? '/index.html' : url));
  return serveFile(res, inside(DIST, f) && fs.existsSync(f) ? f : path.join(DIST, 'index.html'));
});
const wss = new WebSocketServer({server, path: '/ws', maxPayload: 64 * 1024});
wss.on('connection', (ws) => {
  clients.add(ws);
  send(ws, publicState());
  const q = queue.snapshot();
  if (q.current) send(ws, {type: 'paint', item: itemOut(q.current.item), timings: q.current.timings, rythme: q.current.rythme, elapsed: q.current.elapsed});
  send(ws, {type: 'log', lines: S.log.slice(-60)});
  ws.on('message', (buf) => {try {command(JSON.parse(String(buf)));} catch (e) {log(`⚠ commande illisible : ${e?.message}`);}});
  ws.on('close', () => clients.delete(ws));
  ws.on('error', () => clients.delete(ws));
});
setInterval(() => broadcast({type: 'log', lines: S.log.slice(-30), sante: {lagP99ms: Math.round(lag.percentile(99) / 1e6), rssMo: Math.round(process.memoryUsage().rss / 1e6), ecrans: clients.size, portraits: portraits.size}}), 2000);
setInterval(() => pushState(), 1000); // re-synchronisation régulière des horloges des écrans

const shutdown = () => {log('Arrêt : registre enregistré.'); registry.flush(); process.exit(0);};
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
server.listen(PORT, HOST, () => {
  log(`La Grande Place — ${S.mode} — graffeur : ${graffeurMode}`);
  log(`Scène : http://localhost:${PORT}/   Régie : http://localhost:${PORT}/control   Registre : ${path.relative(ROOT, REGISTRY)}`);
  if (process.send) process.send({ready: true, port: PORT});
});
