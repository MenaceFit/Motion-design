// Live « La Grande Place » — serveur bridge.
//   node live/server.mjs --user <compte_tiktok>      live réel (connecteur TikTok non officiel)
//   node live/server.mjs --simulate                  répétition : faux abonnés de TEST (registre séparé, jamais data/)
//   options : --port 8787  --sign-key <clé Euler Stream>  --no-tiktok (contrôle manuel seulement)
// Scène : http://localhost:8787/   (source navigateur OBS / TikTok LIVE Studio, 1080×1920)
// Régie : http://localhost:8787/control
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer} from 'ws';
import {cleanPseudo, moderate, dedupKey, detect, GOAL} from '../shared/ingest.mjs';
import {peindre, graffeurMode} from './graffeur.mjs';
import {simulate} from './sources/simulate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => {const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d;};
const flag = (k) => process.argv.includes(`--${k}`);
const PORT = Number(arg('port', process.env.PORT || 8787));
// Par défaut, accessible seulement depuis ce PC (la régie n'a pas de mot de passe). --host 0.0.0.0 pour le réseau local.
const HOST = arg('host', '127.0.0.1');
const SIM = flag('simulate');
const TIKTOK_USER = arg('user', process.env.TIKTOK_USER);
// Règle absolue : une répétition n'écrit JAMAIS dans le vrai registre.
const REGISTRY = SIM ? path.join(ROOT, 'out/live-sim/residents.json') : path.join(ROOT, arg('registry', 'data/residents.json'));
const REJECTED = SIM ? path.join(ROOT, 'out/live-sim/rejected.json') : path.join(ROOT, 'data/rejected-live.json');
fs.mkdirSync(path.dirname(REGISTRY), {recursive: true});

// ------------------------------------------------------------------ état
const readJSON = (f, d) => {try {return JSON.parse(fs.readFileSync(f, 'utf8'));} catch {return d;}};
const registry = readJSON(REGISTRY, {goal: GOAL, residents: []});
let saveTimer = null;
const save = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = REGISTRY + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(registry, null, 2) + '\n');
    fs.renameSync(tmp, REGISTRY); // écriture atomique : un crash ne corrompt jamais le registre
  }, 300);
};
const S = {
  mode: SIM ? 'simulation' : TIKTOK_USER ? `TikTok @${TIKTOK_USER}` : 'manuel',
  connected: false, paused: false,
  liveFollows: 0, likes: 0, gifts: 0,
  queue: [],            // {id, n, pseudo, status: 'peinture'|'prêt', look, via}
  current: null,        // {item, dur, startedAt}
  recent: registry.residents.filter((r) => r.source === 'live' && r.look && !r.banni).slice(-10),
  log: [],
};
let nextId = 1;
const log = (msg) => {S.log.push(`${new Date().toLocaleTimeString('fr-FR')} ${msg}`); S.log = S.log.slice(-60); console.log(msg);};

// ------------------------------------------------------------------ diffusion
const clients = new Set();
const send = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const broadcast = (m) => {for (const c of clients) send(c, m);};
const publicState = () => ({
  type: 'state', mode: S.mode, connected: S.connected, paused: S.paused, graffeur: graffeurMode(),
  total: registry.residents.filter((r) => !r.banni).length, goal: GOAL, liveFollows: S.liveFollows, likes: S.likes,
  queue: S.queue.map(({id, n, pseudo, status, look}) => ({id, n, pseudo, status, look})),
  current: S.current && {...S.current, item: {...S.current.item}},
  recent: S.recent.map(({n, pseudo, look, metier, couleur}) => ({n, pseudo, look, metier, couleur})),
});
const pushState = () => broadcast(publicState());

// ------------------------------------------------------------------ entrée d'un spectateur dans la file
const rejected = readJSON(REJECTED, []);
function reject(who, reason) {
  rejected.push({...who, reason, date: new Date().toISOString()});
  fs.writeFileSync(REJECTED, JSON.stringify(rejected.slice(-2000), null, 2));
  log(`✗ ${who.pseudo ?? who.tiktokId} — ${reason}`);
}

/** who = {tiktokId, nickname, uniqueId, avatarUrl, avatarBuffer, texte, via: 'follow'|'chat'|'manuel'|'simulation'} */
function enter(who) {
  const raw = who.nickname || who.uniqueId;
  let {display, reason} = cleanPseudo(raw);
  if (!display && who.uniqueId && who.uniqueId !== raw) ({display, reason} = cleanPseudo(who.uniqueId));
  if (!display) return reject({pseudo: raw, tiktokId: who.tiktokId}, reason);
  const bad = moderate(display) ?? moderate(who.uniqueId ?? '');
  if (bad) return reject({pseudo: display, tiktokId: who.tiktokId}, bad);
  const key = dedupKey(display.replace('…', ''));
  const known = registry.residents.find((r) => (who.tiktokId && r.tiktokId === who.tiktokId) || r.key === key);
  if (known) {
    if (who.via === 'chat') broadcast({type: 'toast', text: `${known.pseudo} habite déjà la ville : N°${known.n}`});
    return;
  }
  if (S.queue.some((q) => q.key === key)) return;
  if (registry.residents.length >= GOAL) return broadcast({type: 'toast', text: 'La ville est complète : 10 000 habitants !'});
  const {metier, couleur, couleurNom} = detect(who.texte ?? '', raw);
  const r = {n: registry.residents.length + 1, pseudo: display, key, tiktokId: who.tiktokId ?? null, metier, couleur, couleurNom,
    date: new Date().toISOString(), episode: null, source: 'live', look: null};
  registry.residents.push(r); save();             // numéro définitif dès l'entrée dans la file
  const item = {id: nextId++, n: r.n, pseudo: display, key, status: 'peinture', look: null, via: who.via, metier, couleur, enqueuedAt: Date.now()};
  S.queue.push(item);
  log(`+ N°${r.n} ${display} (${who.via})`);
  pushState();
  peindre({pseudo: display, avatarUrl: who.avatarUrl, avatarBuffer: who.avatarBuffer}).then((p) => {
    r.look = p.look; if (!p.photoOk) r.photoRefusee = true; save();
    item.look = {...p.look, metier: metier ?? p.look.metier}; item.status = 'prêt';
    if (p.error) log(`  graffeur ${p.source} pour ${display} : ${p.error}`);
    pushState();
  });
}

// ------------------------------------------------------------------ séquenceur (le serveur cadence la peinture pour tous les écrans)
const DUR_NORMAL = 6.5, DUR_RAFALE = 3.4;
function tick() {
  if (S.paused) return;
  const now = Date.now();
  if (S.current && now - S.current.startedAt >= S.current.dur * 1000) {
    const it = S.current.item;
    S.recent.push({n: it.n, pseudo: it.pseudo, look: it.look, metier: it.metier, couleur: it.couleur});
    S.recent = S.recent.slice(-10);
    S.current = null;
    pushState();
  }
  if (!S.current) {
    const i = S.queue.findIndex((q) => q.status === 'prêt');
    const head = S.queue[0];
    // on respecte l'ordre d'arrivée ; si la tête de file attend le graffeur depuis > 8 s, on la double
    const pick = i === 0 ? 0 : head && now - head.enqueuedAt > 8000 && i > 0 ? i : -1;
    if (pick >= 0) {
      const [item] = S.queue.splice(pick, 1);
      const dur = S.queue.length > 8 ? DUR_RAFALE : DUR_NORMAL;
      S.current = {item, dur, startedAt: now};
      broadcast({type: 'paint', item, dur});
      pushState();
    }
  }
}
setInterval(tick, 200);

// ------------------------------------------------------------------ événements de foule (effets visuels seulement, jamais de priorité)
let likeAcc = 0;
setInterval(() => {if (likeAcc) {broadcast({type: 'likes', count: likeAcc}); likeAcc = 0;}}, 1000);
const onLike = (n) => {S.likes += n; likeAcc += n;};
const onGift = (pseudo, count) => {S.gifts += count; broadcast({type: 'gift', pseudo, count});};

// ------------------------------------------------------------------ sources
const handlers = {
  follow: (u) => {S.liveFollows++; enter({...u, via: SIM ? 'simulation' : 'follow'});},
  chat: (u, text) => {
    const t = String(text ?? '').trim();
    if (/^!moi\b/i.test(t)) enter({...u, texte: t.slice(4), via: 'chat'});
  },
  like: onLike, gift: onGift,
  status: (ok, msg) => {S.connected = ok; log(msg); pushState();},
};
if (SIM) simulate(handlers, {rate: Number(arg('rate', 4))});
else if (TIKTOK_USER && !flag('no-tiktok')) {
  const {connectTikTok} = await import('./sources/tiktok.mjs');
  connectTikTok(TIKTOK_USER, handlers, {signApiKey: arg('sign-key', process.env.EULER_API_KEY)});
}

// ------------------------------------------------------------------ régie (commandes depuis /control)
function command(m) {
  if (m.cmd === 'add' && m.pseudo) enter({nickname: m.pseudo, texte: m.texte ?? '', via: 'manuel'});
  if (m.cmd === 'pause') {S.paused = !S.paused; log(S.paused ? '⏸ pause' : '▶ reprise');}
  if (m.cmd === 'skip' && S.current) {S.current.dur = 0;}
  if (m.cmd === 'ban' && m.n) {
    const r = registry.residents.find((x) => x.n === Number(m.n));
    if (r) {r.banni = true; save(); S.queue = S.queue.filter((q) => q.n !== r.n); S.recent = S.recent.filter((q) => q.n !== r.n); log(`⛔ N°${r.n} ${r.pseudo} retiré`);}
  }
  pushState();
}

// ------------------------------------------------------------------ HTTP + WebSocket
const DIST = path.join(ROOT, 'live/scene/dist');
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.svg': 'image/svg+xml'};
const serveFile = (res, f) => {
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {res.writeHead(404); return res.end('introuvable');}
  res.writeHead(200, {'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache'});
  fs.createReadStream(f).pipe(res);
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/control') return serveFile(res, path.join(ROOT, 'live/control.html'));
  if (url.startsWith('/audio/')) {
    const f = path.join(ROOT, path.normalize(url));
    return serveFile(res, f.startsWith(path.join(ROOT, 'audio')) ? f : '/nonexistent');
  }
  if (!fs.existsSync(DIST)) {res.writeHead(500); return res.end('Scène non construite : lance « npm run live:build ».');}
  const f = path.join(DIST, path.normalize(url === '/' ? '/index.html' : url).replace(/^(\.\.[/\\])+/, ''));
  serveFile(res, f.startsWith(DIST) ? f : path.join(DIST, 'index.html'));
});
const wss = new WebSocketServer({server, path: '/ws'});
wss.on('connection', (ws) => {
  clients.add(ws);
  send(ws, publicState());
  if (S.current) send(ws, {type: 'paint', item: S.current.item, dur: S.current.dur, elapsed: (Date.now() - S.current.startedAt) / 1000});
  send(ws, {type: 'log', lines: S.log});
  ws.on('message', (buf) => {try {command(JSON.parse(String(buf)));} catch {}});
  ws.on('close', () => clients.delete(ws));
});
setInterval(() => broadcast({type: 'log', lines: S.log.slice(-20)}), 2000);
server.listen(PORT, HOST, () => {
  log(`La Grande Place — ${S.mode} — graffeur : ${graffeurMode()}`);
  log(`Scène : http://localhost:${PORT}/   Régie : http://localhost:${PORT}/control   Registre : ${path.relative(ROOT, REGISTRY)}`);
  if (process.send) process.send({ready: true, port: PORT});
});
