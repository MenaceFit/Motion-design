// Le Peintre Gentleman — serveur : lit le live TikTok (abonnements, cadeaux), gère la file, pousse au navigateur.
// Usage : node server.js            -> se connecte au live de @TON_PSEUDO_TIKTOK
//         node server.js --demo     -> faux abonnés pour tester sans live
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const { spawn } = require('child_process');

// ---------- promos : 1 clip par heure de live, 7 max par jour (réglable)
const PROMO_EVERY = (+process.env.PROMO_EVERY_MIN || 60) * 60000, PROMO_MAX = +process.env.PROMO_MAX || 7;
const PSTATE = path.join(__dirname, 'promos', 'etat.json');
const today = () => new Date().toISOString().slice(0, 10);
function promoState() { try { return JSON.parse(fs.readFileSync(PSTATE, 'utf8')); } catch { return { day: '', count: 0, last: 0 }; } }
function promoDue() { const s = promoState(); if (s.day !== today()) { s.day = today(); s.count = 0; } return s.count < PROMO_MAX && Date.now() - s.last > PROMO_EVERY ? s : null; }
function promoTaken(s) { s.count++; s.last = Date.now(); fs.mkdirSync(path.dirname(PSTATE), { recursive: true }); fs.writeFileSync(PSTATE, JSON.stringify(s)); }

const USER = process.env.TT_USER || 'TON_PSEUDO_TIKTOK';
const PORT = +process.env.PORT || 8765;
const DEMO = process.argv.includes('--demo');
const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.mp3': 'audio/mpeg' };
// décor : « paris » (tour Eiffel, d'origine) ou « arc » (Champs-Élysées, Arc de Triomphe en 3D) — choisi au lancement
const SCENE = (() => { const i = process.argv.indexOf('--scene'), v = (i > 0 ? process.argv[i + 1] : process.env.SCENE || 'paris').toLowerCase(); return ['paris', 'arc'].includes(v) ? v : 'paris'; })();

// ---------- serveur HTTP (page + proxy d'avatars pour le canvas)
// accès depuis Internet (lien https Cloudflare) : clé secrète obligatoire, sinon refus
// La clé (cle_page.txt, créée par lien.js) est relue toutes les 3 s : le lien peut être lancé avant ou après le serveur.
let PAGE_KEY = null, pageKeyAt = 0;
const pageKey = () => { if (Date.now() - pageKeyAt > 3000) { pageKeyAt = Date.now(); try { const k = fs.readFileSync(path.join(__dirname, 'cle_page.txt'), 'utf8').trim(); PAGE_KEY = k.length >= 8 ? k : null; } catch { PAGE_KEY = null; } } return PAGE_KEY; };
const fromInternet = req => !!(req.headers['cf-connecting-ip'] || req.headers['cf-ray'] || req.headers['x-forwarded-for']);
const paramK = s => { try { return new URL(s, 'http://x').searchParams.get('k'); } catch { return null; } };
const keyOk = (req, u) => { if (!fromInternet(req)) return true; const k = pageKey(); if (!k) return false;
  const ck = /(?:^|;\s*)pk=([^;]+)/.exec(req.headers.cookie || '');
  return u.searchParams.get('k') === k || paramK(req.headers.referer || '') === k || (!!ck && ck[1] === k); };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (!keyOk(req, u)) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Accès refusé : ouvre le lien complet affiché par la fenêtre « Peintre - lien https » (avec ?k=…).'); }
  if (fromInternet(req) && u.searchParams.get('k') === pageKey()) res.setHeader('Set-Cookie', 'pk=' + pageKey() + '; Path=/; Secure; SameSite=None');
  if (fromInternet(req) && u.pathname === '/asset') { res.writeHead(403); return res.end(); }
  if (u.pathname === '/asset') {                            // dépôt d'images générées (fond, peintre)
    res.setHeader('Access-Control-Allow-Origin', 'https://chatgpt.com');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const name = (u.searchParams.get('name') || '').replace(/[^a-z0-9_.-]/gi, '');
    if (req.method !== 'POST' || !/\.(png|jpe?g|webp)$/i.test(name)) { res.writeHead(400); return res.end(); }
    const dir = path.join(PUB, 'assets'); fs.mkdirSync(dir, { recursive: true });
    const w = fs.createWriteStream(path.join(dir, name)); req.pipe(w);
    return w.on('finish', () => { console.log('Image reçue :', name); res.end('ok'); });
  }
  if (u.pathname === '/save' && req.method === 'POST') {   // enregistrement de test / clips promo
    const promo = u.searchParams.has('promo');
    const out = path.join(__dirname, promo ? 'promos/brut' : 'enregistrements'); fs.mkdirSync(out, { recursive: true });
    const f = path.join(out, `${promo ? 'clip' : 'live'}_${Date.now()}.webm`), w = fs.createWriteStream(f);
    req.pipe(w); return w.on('finish', () => {
      console.log('Enregistré :', f); res.end(f);
      if (promo) {                                         // montage automatique de la vidéo promo
        const p = spawn('python', [path.join(__dirname, 'promo.py'), f], { cwd: __dirname });
        p.stdout.on('data', d => process.stdout.write('[promo] ' + d)); p.stderr.on('data', d => process.stdout.write('[promo] ' + d));
      }
    });
  }
  if (u.pathname === '/img') {
    const src = u.searchParams.get('u') || '';
    let host = '';
    try { host = new URL(src).hostname; } catch {}
    if (!/(^|\.)(tiktokcdn|tiktokcdn-us|tiktokcdn-eu|ibyteimg|muscdn|byteimg)\.com$/.test(host)) { res.writeHead(403); return res.end(); }   // (et pas « faux-tiktokcdn.com »)
    try {
      const r = await fetch(src);
      res.writeHead(r.ok ? 200 : 502, { 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'max-age=3600' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    } catch { res.writeHead(502); return res.end(); }
  }
  if (u.pathname.startsWith('/musique/')) {                // morceaux du dossier musique (lecture par plages : avance rapide, reprise)
    let n = ''; try { n = decodeURIComponent(u.pathname.slice(9)); } catch {}
    const p = pistes.find(x => x.f === n), f = p && path.join(MUS_DIR, p.f); let st = null; try { st = f && fs.statSync(f); } catch {}
    if (!st) { res.writeHead(404); return res.end(); }
    const type = MUS_EXT[path.extname(f).toLowerCase()], m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      const a = m[1] ? +m[1] : Math.max(0, st.size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
      if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 });
      return fs.createReadStream(f, { start: a, end: b }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size });
    return fs.createReadStream(f).pipe(res);
  }
  const f = path.join(PUB, path.normalize(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!f.startsWith(PUB) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const wss = new WebSocketServer({ server, verifyClient: (info) => keyOk(info.req, new URL(info.req.url, 'http://x')) });
const send = (o) => { const s = JSON.stringify(o); wss.clients.forEach(c => c.readyState === 1 && c.send(s)); };

// ---------- file d'attente
// entrées : 0 = commentaire, 1 = abonnement (+20 places), 2 = cadeau (+10 places par pièce)
const queue = [];          // {id, name, avatar, tier}
const painted = new Set(); // déjà peints pendant ce live (un portrait par personne)
const recent = [];         // spectateurs récents (pour les croquis quand la file est vide)
const retires = new Set(); // désabonnés pendant l'attente (pas « déjà peints »)
let painting = null, lastActivity = Date.now();
const DFILE = path.join(__dirname, 'promos', 'portraits_jour.json');
let done = 0; if (!DEMO) try { const d = JSON.parse(fs.readFileSync(DFILE, 'utf8')); if (d.day === new Date().toISOString().slice(0, 10)) done = d.done; } catch {}
const saveDone = () => { if (DEMO) return; try { fs.mkdirSync(path.dirname(DFILE), { recursive: true }); fs.writeFileSync(DFILE, JSON.stringify({ day: new Date().toISOString().slice(0, 10), done })); } catch {} };
const crown = c => c >= 500 ? 'diamant' : c >= 100 ? 'emeraude' : c >= 10 ? 'or' : c >= 5 ? 'rose' : null;
const state = () => ({ type: 'queue', queue: queue.slice(0, 14).map(q => ({ id: q.id, name: q.name, avatar: q.avatar, crown: crown(q.coins || 0), sub: !!q.sub })), waiting: queue.length, done });
const TAG = ['[COMMENTAIRE]', '[ABONNÉ]', '[CADEAU]'];

function remember(user) {
  if (!user || !user.avatar || painted.has(user.id)) return;
  const i = recent.findIndex(r => r.id === user.id); if (i >= 0) recent.splice(i, 1);
  recent.push(user); if (recent.length > 30) recent.shift();
}

// désabonné pendant l'attente : retiré de la file sans rien afficher (détecté quand la personne commente)
function unfollowed(user) {
  const i = queue.findIndex(q => q.id === user.id && q.sub);
  if (i < 0) return;
  queue.splice(i, 1); painted.add(user.id); retires.add(user.id);
  console.log(`[DÉSABONNÉ] ${user.name} retiré de la file  (file : ${queue.length})`); send(state());
}

// COUPE-FILE (comme X3NON) : commentaire = entrée en fin de file ; abonnement = +5 places (une fois) ; cadeau = +10 places par pièce
// réponse visible à CHAQUE commentaire, même de quelqu'un déjà dans la file ou déjà peint (au plus une toutes les
// 20 s par personne) : sinon, quand on recommente, rien ne bouge et le live a l'air de ne pas lire le chat
const rappels = new Map();
function rappel(user, texte) {
  if (!user || !user.id) return;
  const t = Date.now(); if (t - (rappels.get(user.id) || 0) < 20000) return;
  rappels.set(user.id, t); if (rappels.size > 1000) rappels.clear();
  send({ type: 'rappel', name: user.name, avatar: user.avatar, text: texte });
}
function add(user, tier, coins = 0) {
  if (!user || !user.id || retires.has(user.id)) return;
  if (painting && painting.id === user.id && !painting.sketch) { if (tier === 0) rappel(user, "· c'est ton tour, je te peins ! 🎨"); return; }
  if (painted.has(user.id)) { if (tier === 0) rappel(user, '· ton portrait est déjà fait ✅'); return; }
  let i = queue.findIndex(q => q.id === user.id), item, gain = 0;
  if (i < 0) { item = { ...user, coins: 0, sub: false }; queue.push(item); i = queue.length - 1; }
  else { item = queue[i]; if (tier === 0) { rappel(user, `· tu es n°${i + 1} dans la file`); return; } }
  if (tier === 1) { if (item.sub) return; item.sub = true; gain = 20; }
  if (tier === 2) { item.coins = (item.coins || 0) + coins; gain = coins * 10; }
  if (gain) { const to = Math.max(0, i - gain); queue.splice(i, 1); queue.splice(to, 0, item); }
  console.log(`${TAG[tier]} ${user.name}${gain ? ` +${gain} places` : ''}  (file : ${queue.length})`);
  const pos = queue.indexOf(item) + 1;
  send({ type: 'join', name: user.name, avatar: user.avatar, pos, tier, gain, vip: tier === 2 });   // annonce à l'écran
  send(state());
}

let jidSeq = 0, paintedBy = null, paintStart = 0, lastGrand = Date.now();
const GRAND_MS = (process.env.GRAND_MIN !== undefined ? +process.env.GRAND_MIN : 10) * 60000;   // grand portrait toutes les 10 min (0 = désactivé)
function next() {
  // sécurité : portrait bloqué (> 20 s) ou écran fermé -> on le remet en tête de file
  if (painting && (Date.now() - paintStart > 20000 || (paintedBy && paintedBy.readyState !== 1))) {
    console.log('[sécurité] portrait relancé :', painting.name); if (!painting.sketch) queue.unshift(painting); painting = null;
  }
  if (painting) return;
  paintedBy = [...wss.clients].filter(c => c.readyState === 1).pop() || null;   // l'écran connecté le plus récent
  if (!paintedBy) return;
  if (!queue.length) {             // file vide : petit croquis d'un spectateur récent, pour que l'écran vive toujours
    if (Date.now() - lastActivity < 3000) return;
    const pool = recent.filter(r => !painted.has(r.id) && !r.sketched);
    const who = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    if (!who) return;
    who.sketched = true; painting = { ...who, sketch: true, jid: ++jidSeq }; paintStart = Date.now();
    send({ type: 'paint', who: painting }); return;
  }
  if (GRAND_MS && queue.length >= 3 && Date.now() - lastGrand > GRAND_MS) {   // grand portrait : un spectateur tiré au sort passe en premier
    const j = Math.floor(Math.random() * queue.length), it = queue.splice(j, 1)[0]; it.grand = true; queue.unshift(it); lastGrand = Date.now();
    console.log(`[GRAND PORTRAIT] ${it.name} tiré au sort`);
  }
  painting = queue.shift(); painting.jid = ++jidSeq; paintStart = Date.now(); painted.add(painting.id);
  const ps = DEMO && !process.env.PROMO_EVERY_MIN ? null : promoDue();   // pas de promo en démo (sauf test)
  if (ps && painting.avatar) { promoTaken(ps); paintedBy.send(JSON.stringify({ type: 'rec', secs: 21 })); console.log(`[promo] clip ${ps.count}/${PROMO_MAX} du jour`); }
  send({ type: 'paint', who: painting });   // tous les écrans (aperçu + diffusion de LIVE Studio) peignent le même portrait
  send(state());
}

// Qualité : la page dessine en 1080×1920 puis s'adapte à la taille de la source. Une source « Lien » qui n'est pas en
// 1080×1920 (souvent 1920×1080 par défaut) réduit l'image ; « Remplir l'écran » l'agrandit ensuite = image floue.
function ecran(ws, o) {
  const pw = Math.round((+o.w || 0) * (+o.dpr || 1)), ph = Math.round((+o.h || 0) * (+o.dpr || 1)), cle = pw + 'x' + ph;
  if (!pw || !ph || ws.ecran === cle) return; ws.ecran = cle;
  const vertical = Math.abs(pw / ph - 1080 / 1920) < 0.02;
  if (vertical && pw >= 1070) console.log(`🖥  Écran connecté : ${pw}×${ph} (vertical, pleine définition) : image nette ✔`);
  else console.log(`⚠  Écran connecté : ${pw}×${ph}. Ce n'est pas du 1080×1920 : la page est réduite, puis LIVE Studio l'agrandit = IMAGE FLOUE.
` +
    `   → LIVE Studio : clic droit sur la source « Lien » → Propriétés → « Résolution personnalisée » : largeur 1080, hauteur 1920 ;
` +
    `     puis clic droit → « Ajuster à l'écran » (pas « Remplir l'écran »). (Un aperçu dans ton navigateur peut aussi afficher ce message.)`);
}

// fluidité réelle de chaque écran (toutes les 10 s) : prévenir quand l'ordinateur n'arrive plus à suivre
function perf(ws, o) {
  const fps = +o.fps || 0, t = Date.now();
  if (fps && fps < 24 && t - (ws.perfAlerte || 0) > 60000) { ws.perfAlerte = t;
    console.log(`⚠  L'écran du live saccade : ${fps} images/s (il en faut 30).${o.mem ? ` Mémoire de la page : ${o.mem} Mo.` : ''}\n   → ferme les programmes lourds (jeux, navigateurs, montage) ; LIVE Studio : encodeur matériel (NVIDIA/AMD/Intel) ; pas d'aperçu en double.`); }
  else if (fps >= 24 && !ws.perfOk) { ws.perfOk = true; console.log(`🖥  Fluidité de l'écran : ${fps} images/s ✔`); }
}

// ---------- likes du live (compteur en bas à droite) : total officiel envoyé par TikTok, sinon cumul des paquets reçus
let likes = DEMO ? (process.env.DEMO_LIKES !== undefined ? +process.env.DEMO_LIKES || 0 : 940) : 0;
function likeRecu(n, total) {
  n = Math.max(1, Math.min(Math.round(+n) || 1, 5000)); const t = Math.round(+total) || 0;
  likes = t > 0 ? Math.max(likes, t) : likes + n;      // le total de TikTok fait foi (les paquets peuvent arriver dans le désordre)
  send({ type: 'like', n, total: likes });
}

// ---------- musique du live : les morceaux du dossier « musique » (fichiers de l'utilisateur, MP3 conseillé), joués par la page
// en aléatoire et en boucle, son seul (aucun lecteur ni clip à l'écran). radio.txt : « volume=35 », « titres=non » (cacher le nom
// du morceau à l'écran), « non » pour couper. musique/playlist.txt : la liste voulue ; le serveur dit lesquels manquent au dossier.
const RADIO_TXT = path.join(__dirname, 'radio.txt'), MUS_DIR = path.join(__dirname, 'musique'), MUS_LISTE = path.join(MUS_DIR, 'playlist.txt');
const MUS_EXT = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.webm': 'audio/webm' };
try { fs.mkdirSync(MUS_DIR, { recursive: true }); } catch {}
try {   // radio.txt absent, ou ancienne version (lien YouTube) : on écrit le modèle en gardant le volume et le « non »
  const ancien = fs.existsSync(RADIO_TXT) ? fs.readFileSync(RADIO_TXT, 'utf8') : null;
  if (ancien === null || /youtu/i.test(ancien)) {
    const vol = ancien && ancien.match(/^\s*volume\s*[=:]\s*(\d+)/im), non = ancien && /^\s*(non|off|aucune?|coup[ée]e?)\s*$/im.test(ancien);
    fs.writeFileSync(RADIO_TXT, ['# Musique du live : les morceaux du dossier « musique » (MP3), en aléatoire et en boucle. Son seul : pas de clip à l\'écran.',
      '# Volume de 0 à 100. « titres=non » cache le nom du morceau à l\'écran. Écris « non » sur une ligne pour couper la musique.',
      '# Pris en compte en quelques secondes, sans relancer le live.', ...(non ? ['non'] : []), 'volume=' + (vol ? vol[1] : 35), 'titres=oui', ''].join('\r\n'));
  }
} catch {}
function lireRadio() {
  let lignes = []; try { lignes = fs.readFileSync(RADIO_TXT, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')); } catch {}
  if (process.env.RADIO) lignes.push(process.env.RADIO);
  if (process.env.RADIO_VOLUME) lignes.push('volume=' + process.env.RADIO_VOLUME);
  const r = { actif: true, volume: 35, titres: true };
  for (const l of lignes) {
    const v = l.match(/^volume\s*[=:]\s*(\d+)/i); if (v) { r.volume = Math.max(0, Math.min(100, +v[1])); continue; }
    const t = l.match(/^titres?\s*[=:]\s*(\S+)/i); if (t) { r.titres = !/^(non|off|0|false)$/i.test(t[1]); continue; }
    if (/^(non|off|aucune?|coup[ée]e?|0)$/i.test(l)) r.actif = false; else if (/^(oui|on)$/i.test(l)) r.actif = true;
  }
  return r;
}
// titre et artiste lus dans les étiquettes ID3 du MP3 (sinon : le nom du fichier)
function id3(f) {
  const fd = fs.openSync(f, 'r');
  try {
    const h = Buffer.alloc(10); fs.readSync(fd, h, 0, 10, 0);
    if (h.toString('latin1', 0, 3) !== 'ID3') return {};
    const ver = h[3], ss = (b, o) => ((b[o] & 127) << 21) | ((b[o + 1] & 127) << 14) | ((b[o + 2] & 127) << 7) | (b[o + 3] & 127);
    const b = Buffer.alloc(Math.min(ss(h, 6), 1 << 20)); fs.readSync(fd, b, 0, b.length, 10);
    const txt = d => { if (!d.length) return ''; const e = d[0]; let x = d.subarray(1), s;
      if (e === 1 || e === 2) { let be = e === 2; if (x[0] === 0xff && x[1] === 0xfe) x = x.subarray(2); else if (x[0] === 0xfe && x[1] === 0xff) { x = x.subarray(2); be = true; }
        x = Buffer.from(x.subarray(0, x.length & ~1)); if (be) x.swap16(); s = x.toString('utf16le'); }
      else s = x.toString(e === 3 ? 'utf8' : 'latin1');
      return s.replace(/\0+$/, '').replace(/\0/g, ', ').trim(); };
    const r = {}, ids = ver === 2 ? { TT2: 'titre', TP1: 'artiste' } : { TIT2: 'titre', TPE1: 'artiste' };
    let p = (ver !== 2 && h[5] & 0x40) ? (ver === 4 ? ss(b, 0) : b.readUInt32BE(0) + 4) : 0;
    const hl = ver === 2 ? 6 : 10;
    while (p + hl <= b.length && b[p] !== 0) {
      const id = b.toString('latin1', p, p + (ver === 2 ? 3 : 4));
      const sz = ver === 2 ? b.readUIntBE(p + 3, 3) : ver === 4 ? ss(b, p + 4) : b.readUInt32BE(p + 4);
      if (sz <= 0 || p + hl + sz > b.length) break;
      if (ids[id]) r[ids[id]] = txt(b.subarray(p + hl, p + hl + sz));
      p += hl + sz;
    }
    return r;
  } finally { fs.closeSync(fd); }
}
const tagsCache = new Map();
function scanMusique() {
  let noms = []; try { noms = fs.readdirSync(MUS_DIR); } catch {}
  return noms.filter(n => MUS_EXT[path.extname(n).toLowerCase()]).sort((a, b) => a.localeCompare(b, 'fr')).map(n => {
    const f = path.join(MUS_DIR, n); let st; try { st = fs.statSync(f); } catch { return null; }
    if (!st.isFile() || st.size < 20000) return null;
    const k = n + '|' + st.size + '|' + st.mtimeMs;
    if (!tagsCache.has(k)) { let tg = {}; if (path.extname(n).toLowerCase() === '.mp3') try { tg = id3(f); } catch {} tagsCache.set(k, tg); }
    const tg = tagsCache.get(k), base = path.basename(n, path.extname(n)).replace(/_/g, ' ').replace(/^\s*(\d{1,3}\s*[-.)]\s*|0\d\s+)/, '').replace(/\s+/g, ' ').trim();
    return { f: n, t: (tg.titre ? (tg.artiste ? tg.artiste + ' – ' + tg.titre : tg.titre) : base.replace(/\s+-\s+/, ' – ')).slice(0, 90), k: `${tg.artiste || ''} ${tg.titre || ''} ${base}`, e: [tg.titre, base] };
  }).filter(Boolean);
}
const normMus = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
function lireListe() { try { return fs.readFileSync(MUS_LISTE, 'utf8').split(/\r?\n/).map(l => l.replace(/^[\s*•·\-–—]+/, '').trim()).filter(l => l && !l.startsWith('#')); } catch { return []; } }
function manquants(pistes) {   // morceaux de playlist.txt introuvables dans le dossier (titre dans le nom ou les étiquettes ; artiste exigé si le titre est court)
  const sacs = pistes.map(p => normMus(p.k)), exacts = new Set(pistes.flatMap(p => p.e.map(normMus)));   // exact : fichier « Ciel.mp3 »
  return lireListe().filter(l => {
    const m = l.split(/\s+[–—-]\s+/), titre = normMus(m.length > 1 ? m.slice(1).join(' ') : l);
    const noms = (m.length > 1 ? m[0] : '').split(/\s+(?:&|x|et|feat\.?|ft\.?)\s+|,/i).map(normMus).filter(a => a.length >= 3);
    return titre && !exacts.has(titre) && !sacs.some(s => s.includes(titre) && (titre.length >= 6 || !noms.length || noms.some(a => s.includes(a))));
  });
}
let radio = lireRadio(), pistes = scanMusique(), sigMus = '', dernierTitre = '', dernierTitreAt = 0;
const radioPage = () => ({ ...radio, pistes: pistes.map(({ f, t }) => ({ f, t })) });
function bilanMusique() {
  const liste = lireListe(), m = manquants(pistes), fm = path.join(MUS_DIR, 'manquants.txt');
  if (!pistes.length) console.log('[MUSIQUE] ⚠ le dossier « musique » est vide : mets-y tes fichiers MP3 (voir musique/LISEZ-MOI.txt). Pas de musique en attendant.');
  else console.log(`[MUSIQUE] ${pistes.length} morceau${pistes.length > 1 ? 'x' : ''} dans le dossier · volume ${radio.volume}${radio.actif ? '' : ' · COUPÉE (radio.txt ou choix du lanceur)'}` +
    (liste.length ? ` · playlist : ${liste.length - m.length}/${liste.length}` + (m.length ? (m.length <= 8 ? ` (manquent : ${m.join(' ; ')})` : ' (manquants listés dans musique/manquants.txt)') : ' ✔') : ''));
  try { if (m.length && pistes.length) fs.writeFileSync(fm, ['Morceaux de playlist.txt pas encore trouvés dans le dossier musique :', ...m, ''].join('\r\n')); else if (fs.existsSync(fm)) fs.unlinkSync(fm); } catch {}
}
function majMusique(forcer) {
  const p = scanMusique(); let lm = 0; try { lm = fs.statSync(MUS_LISTE).mtimeMs; } catch {}
  const sig = JSON.stringify([p.map(x => [x.f, x.t]), lm]); if (sig === sigMus && !forcer) return;
  const change = JSON.stringify(p.map(x => [x.f, x.t])) !== JSON.stringify(pistes.map(x => [x.f, x.t]));
  sigMus = sig; pistes = p; bilanMusique(); if (change || forcer) send({ type: 'radio', radio: radioPage() });
}
majMusique(); setInterval(majMusique, 5000);
fs.watchFile(RADIO_TXT, { interval: 3000 }, () => { const r = lireRadio(); if (JSON.stringify(r) === JSON.stringify(radio)) return;
  radio = r; console.log(`[MUSIQUE] radio.txt modifié : ${r.actif ? 'volume ' + r.volume + (r.titres ? '' : ', titres cachés') : 'musique coupée'}`); send({ type: 'radio', radio: radioPage() }); });
function radioMsg(o) {
  if (o.etat === 'titre' && o.titre && (o.titre !== dernierTitre || Date.now() - dernierTitreAt > 600000)) { dernierTitre = o.titre; dernierTitreAt = Date.now(); console.log(`[MUSIQUE] ♪ ${String(o.titre).slice(0, 90)}`); }
  if (o.etat === 'erreur') console.log(`[MUSIQUE] morceau passé, illisible : ${String(o.f || '').slice(0, 90)} (fichier abîmé ou format non pris en charge : préfère le MP3)`);
  if (o.etat === 'bloque') console.log('[MUSIQUE] ⚠ le navigateur bloque le son automatique : pas de musique ni de voix tant qu\'on n\'a pas cliqué. Dans LIVE Studio, clique une fois sur la source « Lien » (mode Interagir) ou ouvre la page dans Chrome et clique dessus.');
  if (o.etat === 'panne') console.log('[MUSIQUE] ⚠ aucun morceau du dossier ne se lit : vérifie les fichiers (MP3 conseillé). Nouvel essai dans 1 min.');
}

const BOOT = Date.now();
wss.on('connection', ws => {
  ws.send(JSON.stringify({ type: 'hello', boot: BOOT, day, next: Math.max(0, themeAt + THEME_MS - Date.now()), scene: SCENE, likes, radio: radioPage() }));   // la page se recharge si le programme a été relancé
  ws.send(JSON.stringify(state()));
  ws.on('message', m => {
    let o; try { o = JSON.parse(m); } catch { return; }
    if (o.type === 'ecran') { ecran(ws, o); return; }
    if (o.type === 'perf') { perf(ws, o); return; }
    if (o.type === 'radio') { radioMsg(o); return; }
    if (o.type === 'ready' && (!painting || (o.jid && o.jid === painting.jid) || ws === paintedBy)) { /* le 1er écran qui finit fait avancer la file */ if (o.finished && painting && !painting.sketch) { done++; saveDone(); } painting = null; lastActivity = Date.now(); send(state()); next(); }
  });
});
setInterval(next, 500);

// ---------- conversion d'un utilisateur TikTok
const avatarOf = (u) => {
  const l = (u?.avatarLarge || u?.avatarMedium || u?.avatarThumb)?.urlList || [];
  const url = l.find(x => /\.jpe?g|\.webp|\.png/.test(x)) || l[0];
  return url ? '/img?u=' + encodeURIComponent(url) : null;
};
// filtre anti-grossièretés (pseudos signés + commentaires affichés) : FR, EN, arabe translittéré, autres langues courantes
const BAD = ['pute','putain','salope','connard','connasse','encule','enculer','batard','fdp','ntm','nique','niquer','tamere','ta mere','pd','pede','tapette','bougnoul','negro','negre','bite','couille','chatte','branle','suce','sucer',
  'fuck','fck','shit','bitch','dick','cock','pussy','cunt','nigga','nigger','whore','slut','porn','sex','nazi','hitler',
  'zebi','zeb','nik','nikmok','nikomok','qahba','kahba','9ahba','sharmouta','charmouta','zamel','zemel','miboun','hmar',
  'kurva','anyad','puta','puto','mierda','cabron','cazzo','merda','vaffanculo','scheisse','fotze','hure','blyat','suka','pizda','kurwa','orospu','sik','amk'];
const norm = t => (t || '').normalize('NFKC').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/[5$]/g, 's');
const isBad = t => { const n = norm(t), flat = n.replace(/[^a-z]/g, ''), words = n.split(/[^a-z0-9]+/);
  return BAD.some(b => b.length <= 4 ? words.includes(b.replace(' ', '')) || (b.includes(' ') && n.includes(b)) : flat.includes(b.replace(' ', ''))); };

// pseudo affiché : le surnom s'il contient au moins 2 lettres/chiffres, sinon le @identifiant
const nameOf = (u) => { const n = (u.nickname || '').replace(/[ㅤᅟᅠﾠ￰-￿​-‏⁠-⁯]/g, '').trim(); return /[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(n) && n.length <= 30 ? n : (/[\p{L}\p{N}]/u.test(u.uniqueId || '') ? u.uniqueId : 'Un abonné'); };
const toUser = (u) => u && ({ id: u.uniqueId || u.userId || u.nickname, name: (n => isBad(n) || isBad(u.uniqueId) ? 'Un abonné' : n)(nameOf(u)), handle: u.uniqueId, avatar: avatarOf(u) });
if (process.env.DEBUG_AVATAR) setInterval(() => queue[0] && console.log('AVATAR', queue[0].avatar), 5000);

// ---------- connexion au live
let lastRoom = null, lastFx = 0, nChats = 0, lastArrive = 0;
// explication en clair des échecs de connexion les plus courants (le nom technique reste affiché)
function aideConnexion(e) {
  const nom = e?.constructor?.name || 'Erreur', msg = String(e?.message || e || ''), t = nom + ' ' + msg;
  if (USER === 'TON_PSEUDO_TIKTOK') return 'pseudo non réglé (lance « Installer et lancer le live.bat » ou définis TT_USER)';
  if (/offline|not.*live|isn't online|UserOffline|LIVE has ended/i.test(t)) return `pas en live en ce moment, ou pseudo faux (vérifie pseudo_tiktok.txt : « ${USER} ») [${nom}]`;
  if (/sign|rate.?limit|429|too many/i.test(t)) return `service de signature saturé ou refusé : crée une clé gratuite sur eulerstream.com et définis EULER_KEY [${nom} : ${msg.slice(0, 100)}]`;
  if (/not.?found|USER_NOT_FOUND|19881007/i.test(t)) return `compte « ${USER} » introuvable : vérifie pseudo_tiktok.txt [${nom}]`;
  if (/ENOTFOUND|ECONN|ETIMEDOUT|network|fetch failed/i.test(t)) return `pas d'accès à TikTok (connexion Internet, pare-feu ou VPN ?) [${nom} : ${msg.slice(0, 100)}]`;
  return `${nom} : ${msg.slice(0, 160)}`;
}
// toutes les 2 min (connecté) : combien de commentaires sont arrivés — 0 alors que le chat parle = problème de lecture
setInterval(() => { if (lastRoom) console.log(`… ${nChats} commentaire(s) reçu(s) depuis le lancement · ${queue.length} dans la file · ${likes} likes`); }, 120000);
// cycle jour / nuit : toutes les 10 min la file repart à zéro et le décor alterne (jour au départ)
const THEME_MS = (+process.env.THEME_MIN || 10) * 60000;
// décor au lancement : jour (d'origine) ; THEME_START=nuit pour commencer de nuit
let day = process.env.THEME_START !== 'nuit', themeAt = Date.now();
function switchTheme(why) { day = !day; themeAt = Date.now(); queue.length = 0; painted.clear(); retires.clear(); recent.length = 0; send(state()); send({ type: 'theme', day, next: THEME_MS }); console.log(`[DÉCOR] ${day ? 'jour' : 'nuit'} (${why}) : file remise à zéro`); }
setInterval(() => { if (Date.now() - themeAt >= THEME_MS) switchTheme('10 min'); }, 5000);
// mots-clés des commentaires -> effets visuels pour tout le monde (aucune récompense)
const fxOf = (c) => { const n = norm(c || ''); const m = n.match(/\b(rouge|bleu|vert|rose|or|violet|neige)\b/) || (/arc ?en ?ciel/.test(n) ? ['arcenciel', 'arcenciel'] : null) || (/\b(tricolore|france)\b|bleu blanc rouge/.test(n) ? ['tricolore', 'tricolore'] : null); return m ? m[1] : null; };
// mot-clé dans un commentaire -> effet visuel pour tout le monde (au plus un toutes les 8 s ; aucune récompense)
function effet(u, texte) { const fx = fxOf(texte); if (!fx || !u || Date.now() - lastFx < 8000 || isBad(texte)) return; lastFx = Date.now(); send({ type: 'fx', fx, name: u.name, avatar: u.avatar }); console.log(`[EFFET] ${u.name} : ${fx}`); }
async function live() {
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');
  const conn = new TikTokLiveConnection(USER, { signApiKey: process.env.EULER_KEY || undefined });
  conn.on(WebcastEvent.CHAT, d => {                 // commentaire : affiché à l'écran + entrée dans la file
    const u = toUser(d.user); if (!u) return; remember(u); nChats++;
    console.log(`[CHAT] ${u.name} : ${String(d.comment || '').slice(0, 80)}`);
    if (d.userIdentity && d.userIdentity.isFollowerOfAnchor === false) unfollowed(u);   // s'est désabonné ?
    if (!isBad(d.comment)) send({ type: 'chat', name: u.name, avatar: u.avatar, text: String(d.comment || '').slice(0, 80) });
    effet(u, d.comment);
    add(u, 0);
  });
  conn.on(WebcastEvent.MEMBER, d => { const u = toUser(d.user); remember(u);
    // nouveau spectateur : le gentleman l'accueille par son nom (au plus 1 toutes les 12 s, file courte seulement)
    if (u && u.name !== 'Un abonné' && !painted.has(u.id) && queue.length < 6 && Date.now() - lastArrive > 12000) { lastArrive = Date.now(); send({ type: 'arrive', name: u.name, avatar: u.avatar }); } });
  // likes : la v3 du protocole TikTok envoie « count » (ce paquet) et « total » (total du live) ; les anciennes, likeCount / totalLikeCount
  conn.on(WebcastEvent.LIKE, d => likeRecu(d.count ?? d.likeCount, d.total ?? d.totalLikeCount));
  conn.on(WebcastEvent.FOLLOW, d => { const u = toUser(d.user); remember(u); add(u, 1); });
  conn.on(WebcastEvent.GIFT, d => {
    if (d.giftDetails?.giftType === 1 && !d.repeatEnd) return;   // série en cours : on attend la fin
    const u = toUser(d.user); remember(u);
    add(u, 0);   // cadeau : simple entrée dans la file (aucun avantage), le gentleman remercie
    send({ type: 'thanks', name: u && u.name, avatar: u && u.avatar });
  });
  conn.on(ControlEvent.DISCONNECTED, () => { console.log('Déconnecté — nouvelle tentative dans 20 s'); setTimeout(tryConnect, 20000); });
  conn.on(WebcastEvent.STREAM_END, () => console.log('Live terminé.'));
  async function tryConnect() {
    try { const s = await conn.connect(); console.log(`\n✅ CONNECTÉ au live de @${USER} (room ${s.roomId}).\n   Écris un commentaire dans ton live : il doit apparaître ici sous la forme [CHAT] … dans les secondes qui suivent.\n`);
      if (s.roomId !== lastRoom) { if (lastRoom) { queue.length = 0; painted.clear(); recent.length = 0; send(state()); console.log('Nouveau live : file remise à zéro'); }
        if (lastRoom || !likes) { const ri = conn.roomInfo?.data || {}; likes = Math.round(+(ri.like_count ?? ri.stats?.like_count ?? 0)) || 0; send({ type: 'like', n: 0, total: likes, reset: true }); } day = process.env.THEME_START !== 'nuit'; themeAt = Date.now(); send({ type: 'theme', day, next: THEME_MS }); console.log(`[DÉCOR] ${day ? 'jour' : 'nuit'} (début du live)`); lastRoom = s.roomId; } send({ type: 'status', live: true }); }
    catch (e) { console.log(`⏳ Pas connecté au live de @${USER} : ${aideConnexion(e)} — nouvel essai dans 20 s`); setTimeout(tryConnect, 20000); }
  }
  tryConnect();
}

// ---------- mode démo
const NAMES = ['Inès_rose', 'karim.officiel', 'Lou 🌸', 'theo_mtl', 'Yasmine', 'nathan.prd', 'Sofia ✨', 'Mehdi93', 'clara.lune', 'Rayan', 'Jade_08', 'adam.bzh', 'Léa', 'zakaria_x', 'Manon'];
const DEMO_TXT = ['moi stp 🙏', 'trop beau 😍', 'il peint vite 😂', 'je veux mon portrait', 'tricolore 🇫🇷', 'magnifique', 'c\'est quand mon tour ?', 'Paris ❤️', 'violet', 'wow'];
function demo() {
  let k = 0;
  setInterval(() => { if (Math.random() < .6) likeRecu(1 + Math.floor(Math.random() * 12), 0); }, 700);   // tapotements de likes
  const tick = () => {
    const n = NAMES[k % NAMES.length] + (k >= NAMES.length ? k : '');
    const pics = fs.existsSync(path.join(PUB, 'demo')) ? fs.readdirSync(path.join(PUB, 'demo')).filter(f => /\.jpe?g$/.test(f)) : [];
    const u = { id: 'demo' + k, name: n, handle: n, avatar: pics.length && k % 2 === 0 ? '/demo/' + pics[(k / 2) % pics.length] : '/demo/' + pics[k % pics.length], demo: k };
    remember({ id: 'viewer' + k, name: 'spectateur_' + k, avatar: '/demo/' + pics[(k + 1) % pics.length] });   // simple spectateur (croquis)
    if (process.env.DEMO_STOP && k >= +process.env.DEMO_STOP) return;
    const r = Math.random(); remember(u);
    if (k % 7 === 3 && Date.now() - lastArrive > 12000) { lastArrive = Date.now(); send({ type: 'arrive', name: 'spectateur_' + k, avatar: null }); }
    const revient = k % 5 === 4 ? [...queue, ...recent.filter(x => x.demo !== undefined)] : [];   // quelqu'un recommente
    if (revient.length) { const q = revient[Math.floor(Math.random() * revient.length)]; send({ type: 'chat', name: q.name, avatar: q.avatar, text: 'c\'est bientôt moi ?' }); add(q, 0); }
    else if (r < .65) { send({ type: 'chat', name: n, avatar: u.avatar, text: DEMO_TXT[k % DEMO_TXT.length] }); add(u, 0); effet(u, DEMO_TXT[k % DEMO_TXT.length]); }
    else add(u, 1);
    k++; setTimeout(tick, process.env.DEMO_FAST ? 600 + Math.random() * 1200 : 2500 + Math.random() * 4000);
  };
  tick();
}

// lien https Cloudflare (fenêtre « Peintre - lien https ») : affiché ici aussi, et signalé s'il change en cours de live
const LIEN_TXT = path.join(__dirname, 'lien_live.txt'); let lienVu = '';
function lienMaj() { let l = ''; try { l = fs.readFileSync(LIEN_TXT, 'utf8').trim(); } catch {} if (!l || l === lienVu) return;   // (lien_live.txt est effacé à chaque lancement)
  const avant = lienVu; lienVu = l;
  console.log(avant ? `[LIEN] ⚠ NOUVEAU lien Cloudflare : recolle-le dans LIVE Studio → ${l}` : `[LIEN] Lien Cloudflare du live : ${l}`); }
fs.watchFile(LIEN_TXT, { interval: 2000 }, lienMaj);
server.listen(PORT, () => { lienMaj();
  console.log(`Peintre prêt : http://localhost:${PORT}  ${DEMO ? '(MODE DÉMO)' : '(live @' + USER + ')'}  · décor : ${SCENE === 'arc' ? 'Champs-Élysées (Arc de Triomphe)' : 'Paris (tour Eiffel)'}`);
  DEMO ? demo() : live();
});
