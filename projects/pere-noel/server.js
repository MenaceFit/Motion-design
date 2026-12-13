// Le Père Noël de mauvaise foi — serveur du live : lit le live TikTok (commentaires = lettres, abonnements, cadeaux, likes),
// tire le verdict CADEAU ou CHARBON au sort, fait écrire la réplique (Claude si une clé est présente, sinon moteur local),
// la fait dire par la voix locale (Piper) et pousse tout au navigateur (page 1080×1920 capturée par TikTok LIVE Studio).
// Usage : node server.js            -> se connecte au live de @TT_USER
//         node server.js --demo     -> fausses lettres pour tester sans live
// Infrastructure reprise du Peintre Gentleman (projects/peintre-gentleman) : clé du lien Cloudflare, proxy d'avatars,
// musique, likes, contrôle de l'écran et de la fluidité, explications de connexion.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { isBad, simple } = require('./lib/filtre');
const { choisirVerdict, ecrireLocal, propre } = require('./lib/verdicts');
const claude = require('./lib/claude');
const { Voix } = require('./lib/voix');
const { creerMusique } = require('./lib/musique');

const USER = process.env.TT_USER || 'TON_PSEUDO_TIKTOK';
const PORT = +process.env.PORT || 8765;
const DEMO = process.argv.includes('--demo');
const PUB = path.join(__dirname, 'public'), VOIX_DIR = path.join(__dirname, 'voix_live');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wav': 'audio/wav' };

// ---------- réglages (reglages.txt, relu à chaque modification, sans relancer)
const REG_TXT = path.join(__dirname, 'reglages.txt');
const REG_DEFAUT = { proportion_cadeaux: 30, cadeau_priorite: 'oui', places_abonne: 10, voix: 'oui', ia: 'auto', modele: claude.DEFAULT_MODEL, rejuge_minutes: 15, objectif_likes: '' };
if (!fs.existsSync(REG_TXT)) try { fs.writeFileSync(REG_TXT, [
  '# Réglages du live du Père Noël. Pris en compte en quelques secondes, sans relancer le live.',
  '# Part des lettres qui reçoivent un CADEAU (les autres : CHARBON), en % :', 'proportion_cadeaux=30',
  '# Un cadeau TikTok fait lire la lettre plus tôt (jamais un meilleur verdict). « non » pour désactiver :', 'cadeau_priorite=oui',
  '# Places gagnées dans la file en s\'abonnant pendant le live :', 'places_abonne=10',
  '# Voix du Père Noël (oui / non) :', 'voix=oui',
  '# Répliques écrites par Claude : auto (si une clé est dans cle_claude.txt) / non (toujours le moteur local, gratuit) :', 'ia=auto',
  '# Modèle Claude (claude-haiku-5-5 coûte environ 40 fois moins cher, répliques un peu moins fines) :', `modele=${claude.DEFAULT_MODEL}`,
  '# Minutes avant qu\'une même personne puisse envoyer une nouvelle lettre :', 'rejuge_minutes=15',
  '# Likes pour la Minute de bonté (vide = paliers automatiques 250, 500, 1000…) :', 'objectif_likes=', ''].join('\r\n')); } catch {}
function lireReglages() {
  const r = { ...REG_DEFAUT };
  try { for (const l of fs.readFileSync(REG_TXT, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([a-z_]+)\s*[=:]\s*(.*?)\s*$/i); if (m && !l.trim().startsWith('#') && m[1].toLowerCase() in r) r[m[1].toLowerCase()] = m[2]; } } catch {}
  const oui = v => !/^(non|no|off|0|false)$/i.test(String(v).trim());
  return { proportion: Math.max(0, Math.min(100, +r.proportion_cadeaux || 0)) / 100, priorite: oui(r.cadeau_priorite), places: Math.max(0, Math.round(+r.places_abonne) || 0),
    voix: oui(r.voix), ia: oui(r.ia), modele: /^claude-[a-z0-9.-]+$/i.test(r.modele) ? r.modele : claude.DEFAULT_MODEL,
    rejugeMs: Math.max(1, +r.rejuge_minutes || 15) * 60000, objectif: Math.max(0, Math.round(+r.objectif_likes) || 0) };
}
let REG = lireReglages();
fs.watchFile(REG_TXT, { interval: 3000 }, () => { REG = lireReglages(); console.log(`[RÉGLAGES] ${Math.round(REG.proportion * 100)} % de cadeaux · voix ${REG.voix ? 'oui' : 'non'} · IA ${REG.ia ? 'auto' : 'non'} · priorité cadeau ${REG.priorite ? 'oui' : 'non'}`); });

// ---------- Claude (facultatif) : clé dans la variable ANTHROPIC_API_KEY ou dans cle_claude.txt (jamais dans le dépôt)
// (ou connexion « ant auth login » : profil dans ~/.config/anthropic, lu tout seul par le SDK)
let cleFichier = ''; try { cleFichier = claude.lireCle(fs.readFileSync(path.join(__dirname, 'cle_claude.txt'), 'utf8')); } catch {}
const profilAnt = !!process.env.ANTHROPIC_PROFILE || fs.existsSync(path.join(require('os').homedir(), '.config', 'anthropic'));
const CLIENT = process.env.SANS_IA ? null : process.env.CLAUDE_FAUX_SERVEUR ? claude.makeClient({ apiKey: 'test', baseURL: process.env.CLAUDE_FAUX_SERVEUR })
  : claude.hasClaudeKey() ? claude.makeClient() : cleFichier ? claude.makeClient({ apiKey: cleFichier }) : profilAnt ? claude.makeClient() : null;
let iaPanne = 0;   // échecs d'affilée : après 3, pause de 5 min (le moteur local répond pendant ce temps)

// ---------- voix locale
const voix = new Voix({ dossier: __dirname });
if (!process.env.SANS_VOIX) voix.demarrer();
const cacheFixe = new Map();   // phrases fixes (attente, remerciements) : synthétisées une fois
async function direFixe(texte) {
  if (!REG.voix) return null; const h = 'f' + crypto.createHash('sha1').update(texte).digest('hex').slice(0, 12);
  if (cacheFixe.has(h)) return cacheFixe.get(h);
  const r = await voix.dire(texte); if (!r.ok) return null;
  try { fs.renameSync(path.join(VOIX_DIR, path.basename(r.url)), path.join(VOIX_DIR, h + '.wav')); } catch { return r; }
  const v = { ok: true, url: `/voix_live/${h}.wav`, duree: r.duree }; cacheFixe.set(h, v); return v;
}

// ---------- serveur HTTP
// accès depuis Internet (lien https Cloudflare) : clé secrète obligatoire (cle_page.txt, créée par lien.js), relue toutes les 3 s
let PAGE_KEY = null, pageKeyAt = 0;
const pageKey = () => { if (Date.now() - pageKeyAt > 3000) { pageKeyAt = Date.now(); try { const k = fs.readFileSync(path.join(__dirname, 'cle_page.txt'), 'utf8').trim(); PAGE_KEY = k.length >= 8 ? k : null; } catch { PAGE_KEY = null; } } return PAGE_KEY; };
const fromInternet = req => !!(req.headers['cf-connecting-ip'] || req.headers['cf-ray'] || req.headers['x-forwarded-for']);
const paramK = s => { try { return new URL(s, 'http://x').searchParams.get('k'); } catch { return null; } };
const keyOk = (req, u) => { if (!fromInternet(req)) return true; const k = pageKey(); if (!k) return false;
  const ck = /(?:^|;\s*)pk=([^;]+)/.exec(req.headers.cookie || '');
  return u.searchParams.get('k') === k || paramK(req.headers.referer || '') === k || (!!ck && ck[1] === k); };
let musique;
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (!keyOk(req, u)) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Accès refusé : ouvre le lien complet affiché par la fenêtre « Père Noël - lien https » (avec ?k=…).'); }
  if (fromInternet(req) && u.searchParams.get('k') === pageKey()) res.setHeader('Set-Cookie', 'pk=' + pageKey() + '; Path=/; Secure; SameSite=None');
  if (u.pathname === '/save' && req.method === 'POST' && !fromInternet(req)) {   // enregistrement de test (bouton de la page)
    const out = path.join(__dirname, 'enregistrements'); fs.mkdirSync(out, { recursive: true });
    const f = path.join(out, `live_${Date.now()}.webm`), w = fs.createWriteStream(f);
    req.pipe(w); return w.on('finish', () => { console.log('Enregistré :', f); res.end(f); });
  }
  if (u.pathname === '/img') {                             // avatars TikTok (même origine, sinon le canvas est « sali »)
    const src = u.searchParams.get('u') || ''; let host = '';
    try { host = new URL(src).hostname; } catch {}
    if (!/(^|\.)(tiktokcdn|tiktokcdn-us|tiktokcdn-eu|ibyteimg|muscdn|byteimg)\.com$/.test(host)) { res.writeHead(403); return res.end(); }
    try {
      const r = await fetch(src);
      res.writeHead(r.ok ? 200 : 502, { 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'max-age=3600' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    } catch { res.writeHead(502); return res.end(); }
  }
  if (u.pathname.startsWith('/voix_live/')) {              // répliques synthétisées (fichiers .wav)
    const n = path.basename(u.pathname), f = path.join(VOIX_DIR, n);
    if (!/^[a-z0-9_-]+\.wav$/i.test(n) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' }); return fs.createReadStream(f).pipe(res);
  }
  if (musique.servir(req, res, u)) return;
  const f = path.join(PUB, path.normalize(decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const wss = new WebSocketServer({ server, verifyClient: (info) => keyOk(info.req, new URL(info.req.url, 'http://x')) });
const send = (o) => { const s = JSON.stringify(o); wss.clients.forEach(c => c.readyState === 1 && c.send(s)); };
musique = creerMusique({ dossier: __dirname, send });

// ---------- compteurs du jour (cadeaux / charbons)
const CFILE = path.join(__dirname, 'compteurs_jour.json'), jour = () => new Date().toISOString().slice(0, 10);
let compte = { cadeau: 0, charbon: 0 };
if (!DEMO) try { const d = JSON.parse(fs.readFileSync(CFILE, 'utf8')); if (d.day === jour()) compte = { cadeau: +d.cadeau || 0, charbon: +d.charbon || 0 }; } catch {}
const saveCompte = () => { if (!DEMO) try { fs.writeFileSync(CFILE, JSON.stringify({ day: jour(), ...compte })); } catch {} };

// ---------- file des lettres : un commentaire = une lettre (la dernière écrite compte), une lettre par personne toutes les 15 min
const queue = [];              // {id, name, avatar, texte, sub, express}
const lus = new Map();         // id -> heure de la dernière lettre lue
let courant = null, jidSeq = 0, debutCourant = 0, lastActivity = Date.now();
const state = () => ({ type: 'queue', queue: queue.slice(0, 8).map(q => ({ name: q.name, avatar: q.avatar, sub: !!q.sub, express: !!q.express })), waiting: queue.length, compte });
const rappels = new Map();
function rappel(user, texte) {   // réponse visible quand on recommente (au plus une toutes les 20 s par personne)
  if (!user || !user.id) return; const t = Date.now(); if (t - (rappels.get(user.id) || 0) < 20000) return;
  rappels.set(user.id, t); if (rappels.size > 1000) rappels.clear();
  send({ type: 'rappel', name: user.name, avatar: user.avatar, text: texte });
}
function monter(item, places) { const i = queue.indexOf(item); if (i < 0 || !places) return; queue.splice(i, 1); queue.splice(Math.max(0, i - places), 0, item); }
function lettre(user, texte) {
  if (!user || !user.id) return;
  texte = propre(texte).slice(0, 160); if (!texte || isBad(texte)) return;
  if (courant && courant.id === user.id) return rappel(user, '· c\'est ta lettre que je lis ! 👓');
  const vu = lus.get(user.id), attente = vu ? REG.rejugeMs - (Date.now() - vu) : 0;
  if (attente > 0) return rappel(user, `· ta lettre a été lue ✅ nouvelle lettre dans ${Math.ceil(attente / 60000)} min`);
  let item = queue.find(q => q.id === user.id);
  if (item) { item.texte = texte; return rappel(user, `· lettre mise à jour, tu es n°${queue.indexOf(item) + 1} 📬`); }
  item = { ...user, texte, sub: false, express: false };
  if (expressEnAttente.has(user.id)) { expressEnAttente.delete(user.id); item.express = true; queue.splice(Math.min(queue.length, nExpress()), 0, item); }
  else queue.push(item);
  if (queue.length > 80) { const j = queue.map(q => !q.sub && !q.express).lastIndexOf(true); queue.splice(j >= 0 ? j : queue.length - 1, 1); }
  console.log(`[LETTRE] ${user.name} : ${texte.slice(0, 80)}  (file : ${queue.length})`);
  if (courant) prefetch();
  send({ type: 'join', name: user.name, avatar: user.avatar, pos: queue.indexOf(item) + 1, express: item.express }); send(state());
}
const nExpress = () => queue.filter(q => q.express).length;
const expressEnAttente = new Set();   // cadeau envoyé avant d'avoir écrit sa lettre
function abonne(user) {
  const item = user && queue.find(q => q.id === user.id); if (!item || item.sub) return;
  item.sub = true; monter(item, REG.places); console.log(`[ABONNÉ] ${user.name} +${REG.places} places`);
  send({ type: 'join', name: user.name, avatar: user.avatar, pos: queue.indexOf(item) + 1, sub: true, gain: REG.places }); send(state());
}

// ---------- préparation d'une réponse : verdict tiré au sort, réplique (Claude ou local), voix
const recentes = [];
let bonteJusqu = 0;
const bonte = () => Date.now() < bonteJusqu;
async function ecrire(texte, verdict, b) {
  const iaOk = CLIENT && REG.ia && Date.now() > iaPanne;
  if (iaOk) {
    try {
      const r = await claude.ecrireClaude(CLIENT, { texte, verdict, bonte: b, recentes, model: REG.modele, timeoutMs: +process.env.CLAUDE_DELAI_MS || 7000 });
      iaPanne = 0; return r;
    } catch (e) {
      iaPanne = iaPanne < 0 ? iaPanne - 1 : -1;
      if (iaPanne <= -3) { iaPanne = Date.now() + 300000; console.log('[IA] ⚠ 3 échecs d\'affilée : moteur local pendant 5 min.'); }
      if (e.status === 401 || e.status === 403) { iaPanne = Infinity; console.log('[IA] ✖ Clé Claude refusée : vérifie cle_claude.txt (ou « ant auth login »). Moteur local jusqu\'à la fin du live.'); }
      if (e.status === 404) console.log(`[IA] ⚠ Modèle « ${REG.modele} » inconnu : corrige la ligne modele= de reglages.txt.`);
      console.log(`[IA] réponse locale (${e.refus ? 'refus du modèle' : String(e.message || e).slice(0, 120)})`);
    }
  }
  return ecrireLocal({ texte, verdict, bonte: b });
}
let bonteAnnoncee = true;   // la première réplique de la Minute de bonté l'annonce, les suivantes non (sinon c'est répétitif)
async function preparer(item) {
  const b = bonte(), verdict = choisirVerdict({ bonte: b, proportion: REG.proportion }), annonce = b && !bonteAnnoncee;
  if (annonce) bonteAnnoncee = true;
  const r = await ecrire(item.texte, verdict, annonce);
  const v = REG.voix ? await voix.dire(r.reponse, 5000) : { ok: false };
  return { ...r, bonte: b, texte: item.texte, voix: v.ok ? v.url : null, duree: v.ok ? v.duree : 0 };
}
function prefetch() {   // la lettre suivante est préparée pendant que la courante est jouée : pas d'attente entre deux lettres
  const q = queue[0]; if (!q || (q.prep && q.prep.texte === q.texte)) return;
  q.prep = { texte: q.texte, p: preparer(q).catch(() => null) };
}

async function next() {
  if (courant && Date.now() - debutCourant > 40000) { console.log('[sécurité] lettre bloquée, on passe :', courant.name); courant = null; }
  if (courant) return;
  const ecrans = [...wss.clients].filter(c => c.readyState === 1); if (!ecrans.length) return;
  if (!queue.length) return attente();
  const item = queue.shift(); const jid = ++jidSeq;
  courant = { ...item, jid }; debutCourant = Date.now(); lus.set(item.id, Date.now()); lastActivity = Date.now();
  send({ type: 'lettre', jid, name: item.name, avatar: item.avatar, texte: item.texte, sub: item.sub, express: item.express, rapide: queue.length > 12, reste: queue.length });
  send(state());
  let r = item.prep && item.prep.texte === item.texte ? await item.prep.p : null;
  if (r && bonte() && r.verdict === 'charbon') r = null;   // la Minute de bonté a commencé entre-temps
  if (!r) r = await preparer(item).catch(() => null);
  if (!r) { const l = ecrireLocal({ texte: item.texte, verdict: choisirVerdict({ bonte: bonte(), proportion: REG.proportion }) }); r = { ...l, voix: null, duree: 0 }; }
  if (!courant || courant.jid !== jid) return;
  compte[r.verdict]++; saveCompte();
  recentes.push(r.reponse); if (recentes.length > 6) recentes.shift();
  console.log(`[VERDICT] ${r.verdict.toUpperCase()}${r.grave ? ' (sujet grave)' : ''} · ${r.source}${r.voix ? '' : ' · sans voix'} : ${r.reponse}`);
  send({ type: 'verdict', jid, verdict: r.verdict, reponse: r.reponse, cadeau: r.cadeau || null, grave: !!r.grave, bonte: !!r.bonte, voix: r.voix, duree: r.duree, source: r.source, compte });
  prefetch();
}
setInterval(() => { next().catch(e => console.log('[erreur]', e.message)); }, 400);

// file vide : le Père Noël s'adresse au chat de temps en temps (phrases fixes, voix gardée en mémoire)
const ATTENTE = ['Ho ho ho ! Le bureau des lettres est ouvert. Écris ta lettre en commentaire : cadeau, ou charbon ?',
  'Personne ne m\'écrit ? Très bien. Je relis la lettre de mon renne. Toujours du charbon.',
  'Écris-moi en commentaire ce que tu veux pour Noël. Je suis de mauvaise foi, mais je lis tout.',
  'Mes lutins s\'ennuient. Une lettre, vite, en commentaire !',
  'Écris « neige » dans le chat, et regarde par la fenêtre.',
  'Avec assez de likes, c\'est la Minute de bonté : cadeau pour tout le monde. Je déteste cette règle.',
  'Écris « danse » si tu veux voir le Père Noël danser. Je ne promets rien.'];
let iAttente = 0, derniereAttente = 0;
async function attente() {
  if (Date.now() - lastActivity < 6000 || Date.now() - derniereAttente < 22000) return;
  derniereAttente = Date.now(); const texte = ATTENTE[iAttente++ % ATTENTE.length];
  const v = await direFixe(texte);
  send({ type: 'parle', texte, voix: v && v.url, duree: v ? v.duree : 0 });
}
const prononcer = n => { const p = String(n || '').replace(/[_.\d]+/g, ' ').replace(/[^\p{L}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim(); return (p.match(/\p{L}/gu) || []).length >= 2 && p.length <= 20 ? p : ''; };
async function parlerA(user, modele) {
  const n = prononcer(user && user.name), texte = modele.replace('{n}', n ? ' ' + n : '');
  const v = n ? (REG.voix ? await voix.dire(texte, 4000) : null) : await direFixe(texte);
  return { texte, voix: v && v.ok ? v.url : null, duree: v && v.ok ? v.duree : 0 };
}

// ---------- likes du live : total officiel envoyé par TikTok, sinon cumul ; un palier atteint = Minute de bonté (60 s de cadeaux)
let likes = DEMO ? (process.env.DEMO_LIKES !== undefined ? +process.env.DEMO_LIKES || 0 : 180) : 0;
const pas = l => l < 1000 ? 250 : l < 5000 ? 500 : l < 20000 ? 1000 : 5000;
const pasDe = l => REG.objectif || pas(l), objectifApres = l => (Math.floor(l / pasDe(l)) + 1) * pasDe(l);
let objectif = objectifApres(likes), pasObjectif = pasDe(likes);
function likeRecu(n, total) {
  n = Math.max(1, Math.min(Math.round(+n) || 1, 5000)); const t = Math.round(+total) || 0;
  likes = t > 0 ? Math.max(likes, t) : likes + n;
  if (likes >= objectif) {
    objectif = objectifApres(likes); pasObjectif = pasDe(likes); const ms = +process.env.BONTE_MS || 60000; bonteJusqu = Date.now() + ms; bonteAnnoncee = false;
    console.log(`[BONTÉ] ${likes} likes : Minute de bonté ! Cadeau pour tout le monde pendant ${ms / 1000} s`);
    send({ type: 'bonte', ms, likes });
  }
  send({ type: 'like', n, total: likes, objectif, pas: pasObjectif });
}

// ---------- effets demandés dans le chat (au plus un toutes les 8 s, aucune récompense)
let lastFx = 0;
const fxOf = (c) => { const n = simple(c);
  return /\bho+ ?ho+\b|\bhoho/.test(n) ? 'rire' : /\bneige\b|\bflocons?\b/.test(n) ? 'neige' : /\bdanse\b|\bdance\b/.test(n) ? 'danse' : /\b(rudolph|rudolf|rennes?|traineau)\b/.test(n) ? 'traineau' : null; };
async function effet(u, texte) { const fx = fxOf(texte); if (!fx || !u || Date.now() - lastFx < 8000 || isBad(texte)) return; lastFx = Date.now(); console.log(`[EFFET] ${u.name} : ${fx}`);
  const v = fx === 'rire' ? await direFixe('Ho ho ho ho !') : null;
  send({ type: 'fx', fx, name: u.name, avatar: u.avatar, voix: v && v.url, duree: v ? v.duree : 0 }); }

// ---------- cadeaux TikTok : merci + effet selon la valeur ; « lettre express » si activé (jamais un meilleur verdict)
const MERCI = ['Merci{n} ! Ça ne change pas ton verdict, mais ça me réchauffe la barbe.', 'Ho ho ho, merci{n} ! Mes rennes te saluent.', 'Merci{n} ! Les lutins applaudissent. Moi aussi, un peu.'];
let iMerci = 0;
async function cadeauTikTok(u, coins) {
  if (!u) return;
  const fx = coins >= 100 ? 'tempete' : coins >= 10 ? 'traineau' : 'paillettes';
  let express = false;
  if (REG.priorite) { const it = queue.find(q => q.id === u.id);
    if (it && !it.express) { it.express = true; queue.splice(queue.indexOf(it), 1); queue.splice(nExpress(), 0, it); express = true; send(state()); }
    else if (!it && !(courant && courant.id === u.id)) expressEnAttente.add(u.id); }
  console.log(`[CADEAU] ${u.name} (${coins} pièce${coins > 1 ? 's' : ''})${express ? ' : lettre express' : ''}`);
  const p = await parlerA(u, MERCI[iMerci++ % MERCI.length]);
  send({ type: 'thanks', name: u.name, avatar: u.avatar, coins, fx, express, ...p });
}

// ---------- contrôle de l'écran capturé (taille, fluidité) — repris du Peintre
function ecran(ws, o) {
  const pw = Math.round((+o.w || 0) * (+o.dpr || 1)), ph = Math.round((+o.h || 0) * (+o.dpr || 1)), cle = pw + 'x' + ph;
  if (!pw || !ph || ws.ecran === cle) return; ws.ecran = cle;
  const vertical = Math.abs(pw / ph - 1080 / 1920) < 0.02;
  if (vertical && pw >= 1070) console.log(`🖥  Écran connecté : ${pw}×${ph} (vertical, pleine définition) : image nette ✔`);
  else console.log(`⚠  Écran connecté : ${pw}×${ph}. Ce n'est pas du 1080×1920 : la page est réduite, puis LIVE Studio l'agrandit = IMAGE FLOUE.\n` +
    `   → LIVE Studio : clic droit sur la source « Lien » → Propriétés → « Résolution personnalisée » : largeur 1080, hauteur 1920 ;\n` +
    `     puis clic droit → « Ajuster à l'écran » (pas « Remplir l'écran »). (Un aperçu dans ton navigateur peut aussi afficher ce message.)`);
}
function perf(ws, o) {
  const fps = +o.fps || 0, t = Date.now();
  if (fps && fps < 24 && t - (ws.perfAlerte || 0) > 60000) { ws.perfAlerte = t;
    console.log(`⚠  L'écran du live saccade : ${fps} images/s (il en faut 30).${o.mem ? ` Mémoire de la page : ${o.mem} Mo.` : ''}\n   → ferme les programmes lourds (jeux, navigateurs, montage) ; LIVE Studio : encodeur matériel (NVIDIA/AMD/Intel) ; pas d'aperçu en double.`); }
  else if (fps >= 24 && !ws.perfOk) { ws.perfOk = true; console.log(`🖥  Fluidité de l'écran : ${fps} images/s ✔`); }
}

const BOOT = Date.now();
wss.on('connection', ws => {
  ws.send(JSON.stringify({ type: 'hello', boot: BOOT, likes, objectif, pas: pasObjectif, bonte: Math.max(0, bonteJusqu - Date.now()), compte, radio: musique.radioPage(), demo: DEMO }));
  ws.send(JSON.stringify(state()));
  ws.on('message', m => {
    let o; try { o = JSON.parse(m); } catch { return; }
    if (o.type === 'ecran') return ecran(ws, o);
    if (o.type === 'perf') return perf(ws, o);
    if (o.type === 'radio') return musique.radioMsg(o);
    if (o.type === 'fini' && courant && o.jid === courant.jid) { courant = null; lastActivity = Date.now(); send(state()); }
  });
});

// ---------- utilisateurs TikTok
const avatarOf = (u) => { const l = (u?.avatarLarge || u?.avatarMedium || u?.avatarThumb)?.urlList || [];
  const url = l.find(x => /\.jpe?g|\.webp|\.png/.test(x)) || l[0]; return url ? '/img?u=' + encodeURIComponent(url) : null; };
const nameOf = (u) => { const n = (u.nickname || '').replace(/[ㅤᅟᅠﾠ￰-￿​-‏⁠-⁯]/g, '').trim(); return /[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(n) && n.length <= 30 ? n : (/[\p{L}\p{N}]/u.test(u.uniqueId || '') ? u.uniqueId : 'Un lutin'); };
const toUser = (u) => u && ({ id: u.uniqueId || u.userId || u.nickname, name: (n => isBad(n) || isBad(u.uniqueId) ? 'Un lutin' : n)(nameOf(u)), handle: u.uniqueId, avatar: avatarOf(u) });

// ---------- connexion au live
let lastRoom = null, nChats = 0, lastArrive = 0;
function aideConnexion(e) {
  const nom = e?.constructor?.name || 'Erreur', msg = String(e?.message || e || ''), t = nom + ' ' + msg;
  if (USER === 'TON_PSEUDO_TIKTOK') return 'pseudo non réglé (lance « Installer et lancer le live.bat » ou définis TT_USER)';
  if (/offline|not.*live|isn't online|UserOffline|LIVE has ended/i.test(t)) return `pas en live en ce moment, ou pseudo faux (vérifie pseudo_tiktok.txt : « ${USER} ») [${nom}]`;
  if (/sign|rate.?limit|429|too many/i.test(t)) return `service de signature saturé ou refusé : crée une clé gratuite sur eulerstream.com et définis EULER_KEY [${nom} : ${msg.slice(0, 100)}]`;
  if (/not.?found|USER_NOT_FOUND|19881007/i.test(t)) return `compte « ${USER} » introuvable : vérifie pseudo_tiktok.txt [${nom}]`;
  if (/ENOTFOUND|ECONN|ETIMEDOUT|network|fetch failed/i.test(t)) return `pas d'accès à TikTok (connexion Internet, pare-feu ou VPN ?) [${nom} : ${msg.slice(0, 100)}]`;
  return `${nom} : ${msg.slice(0, 160)}`;
}
setInterval(() => { if (lastRoom) console.log(`… ${nChats} commentaire(s) reçu(s) · ${queue.length} lettre(s) en attente · ${compte.cadeau} cadeaux / ${compte.charbon} charbons · ${likes} likes`); }, 120000);
async function live() {
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');
  const conn = new TikTokLiveConnection(USER, { signApiKey: process.env.EULER_KEY || undefined });
  conn.on(WebcastEvent.CHAT, d => {
    const u = toUser(d.user); if (!u) return; nChats++;
    console.log(`[CHAT] ${u.name} : ${String(d.comment || '').slice(0, 80)}`);
    effet(u, d.comment).catch(() => {}); lettre(u, d.comment);
  });
  conn.on(WebcastEvent.MEMBER, d => { const u = toUser(d.user);   // nouveau spectateur : petit mot d'accueil (au plus 1 / 12 s, file courte)
    if (u && u.name !== 'Un lutin' && queue.length < 5 && Date.now() - lastArrive > 12000) { lastArrive = Date.now(); send({ type: 'arrive', name: u.name, avatar: u.avatar }); } });
  conn.on(WebcastEvent.LIKE, d => likeRecu(d.count ?? d.likeCount, d.total ?? d.totalLikeCount));
  conn.on(WebcastEvent.FOLLOW, d => abonne(toUser(d.user)));
  conn.on(WebcastEvent.GIFT, d => {
    if (d.giftDetails?.giftType === 1 && !d.repeatEnd) return;   // série en cours : on attend la fin
    const coins = Math.max(1, (+(d.giftDetails?.diamondCount ?? d.diamondCount) || 1) * (+d.repeatCount || 1));
    cadeauTikTok(toUser(d.user), coins).catch(() => {});
  });
  conn.on(ControlEvent.DISCONNECTED, () => { console.log('Déconnecté — nouvelle tentative dans 20 s'); setTimeout(tryConnect, 20000); });
  conn.on(WebcastEvent.STREAM_END, () => console.log('Live terminé.'));
  async function tryConnect() {
    try { const s = await conn.connect(); console.log(`\n✅ CONNECTÉ au live de @${USER} (room ${s.roomId}).\n   Écris un commentaire dans ton live : il doit apparaître ici sous la forme [CHAT] … dans les secondes qui suivent.\n`);
      if (s.roomId !== lastRoom) {
        if (lastRoom) { queue.length = 0; lus.clear(); send(state()); console.log('Nouveau live : file remise à zéro'); }
        if (lastRoom || !likes) { const ri = conn.roomInfo?.data || {}; likes = Math.round(+(ri.like_count ?? ri.stats?.like_count ?? 0)) || 0; objectif = objectifApres(likes); pasObjectif = pasDe(likes); send({ type: 'like', n: 0, total: likes, objectif, pas: pasObjectif, reset: true }); }
        lastRoom = s.roomId; } }
    catch (e) { console.log(`⏳ Pas connecté au live de @${USER} : ${aideConnexion(e)} — nouvel essai dans 20 s`); setTimeout(tryConnect, 20000); }
  }
  tryConnect();
}

// ---------- mode démo : fausses lettres, abonnements, cadeaux et likes
const NOMS = ['Inès_rose', 'karim.officiel', 'Lou 🌸', 'theo_mtl', 'Yasmine', 'nathan.prd', 'Sofia ✨', 'Mehdi93', 'clara.lune', 'Rayan', 'Jade_08', 'adam.bzh', 'Léa', 'zakaria_x', 'Manon'];
const LETTRES = ['je veux une ps5 stp 🙏', 'j\'ai été très sage cette année promis', 'tu existes pas de toute façon 😂', 'je veux un iPhone 17', '🎄🎅❤️',
  'j\'ai eu 16 en maths ce trimestre', 'moi', 'je t\'aime père noël', 'des chocolats et un chien', 'j\'ai aidé ma mère à faire la vaisselle',
  'ho ho ho', 'neige', 'est-ce que Rudolph va bien ?', 'mon papi est malade, je voudrais qu\'il guérisse', 'je veux juste dormir pendant les vacances',
  'danse', 'je mérite un cadeau parce que je suis le meilleur', 'des bonbons stp', 'c\'est ton père qui est déguisé 😭', 'une voiture rouge'];
function demo() {
  let k = 0;
  setInterval(() => { if (Math.random() < .6) likeRecu(1 + Math.floor(Math.random() * 12), 0); }, 700);
  const tick = () => {
    if (process.env.DEMO_STOP && k >= +process.env.DEMO_STOP) return;
    const n = NOMS[k % NOMS.length] + (k >= NOMS.length ? k : ''), u = { id: 'demo' + k, name: n, handle: n, avatar: null };
    const texte = LETTRES[k % LETTRES.length];
    effet(u, texte).catch(() => {}); lettre(u, texte);
    if (k % 6 === 4) setTimeout(() => abonne(u), 1500);
    if (k % 9 === 7) setTimeout(() => cadeauTikTok(u, [1, 10, 100][(k / 9 | 0) % 3]).catch(() => {}), 2500);
    if (k % 7 === 3 && Date.now() - lastArrive > 12000) { lastArrive = Date.now(); send({ type: 'arrive', name: 'spectateur_' + k, avatar: null }); }
    k++; setTimeout(tick, process.env.DEMO_FAST ? 600 + Math.random() * 1200 : 3000 + Math.random() * 5000);
  };
  tick();
}

// ---------- lien https Cloudflare (fenêtre « Père Noël - lien https ») : affiché ici aussi, et signalé s'il change
const LIEN_TXT = path.join(__dirname, 'lien_live.txt'); let lienVu = '';
function lienMaj() { let l = ''; try { l = fs.readFileSync(LIEN_TXT, 'utf8').trim(); } catch {} if (!l || l === lienVu) return;
  const avant = lienVu; lienVu = l;
  console.log(avant ? `[LIEN] ⚠ NOUVEAU lien Cloudflare : recolle-le dans LIVE Studio → ${l}` : `[LIEN] Lien Cloudflare du live : ${l}`); }
fs.watchFile(LIEN_TXT, { interval: 2000 }, lienMaj);
server.listen(PORT, () => { lienMaj();
  const ia = !REG.ia ? 'moteur local (ia=non)' : CLIENT ? `Claude (${REG.modele}, repli automatique activé) + moteur local en secours` : 'moteur local (pas de clé Claude : gratuit)';
  console.log(`Père Noël prêt : http://localhost:${PORT}  ${DEMO ? '(MODE DÉMO)' : '(live @' + USER + ')'}\n   Répliques : ${ia} · ${Math.round(REG.proportion * 100)} % de cadeaux`);
  DEMO ? demo() : live();
});
