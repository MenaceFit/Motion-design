// Bout-en-bout dans un vrai navigateur (Chromium via Playwright) : la page du live tourne en 1080×1920 avec le serveur
// en mode démo, sans erreur JavaScript, l'image n'est pas vide, les effets se lancent, l'écran se déclare net et fluide.
// Ignoré si Playwright n'est pas installé (cas normal sur le PC du live : ce test sert au développement).
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('net'), path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('ws');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch {}
const DIR = path.join(__dirname, '..');
const portLibre = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

test('page du live dans Chromium : verdicts joués, effets, aucune erreur', { skip: !chromium && 'Playwright absent', timeout: 120000 }, async (t) => {
  const port = await portLibre();
  const ch = spawn(process.execPath, ['server.js', '--demo'], { cwd: DIR, env: { ...process.env, PORT: String(port), SANS_VOIX: '1', SANS_IA: '1', DEMO_FAST: '1', DEMO_LIKES: '245' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; ch.stdout.on('data', (d) => (log += d)); ch.stderr.on('data', (d) => (log += d));
  t.after(() => ch.kill());
  for (let i = 0; i < 150 && !/prêt/.test(log); i++) await new Promise((r) => setTimeout(r, 100));

  // observateur passif : compte les verdicts que la PAGE termine (c'est elle qui envoie « fini »)
  const obs = new WebSocket(`ws://127.0.0.1:${port}`), verdicts = [];
  obs.on('message', (m) => { const o = JSON.parse(m); if (o.type === 'verdict') verdicts.push(o); });

  const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  t.after(() => nav.close());
  const page = await nav.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erreurs.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/`);

  const t0 = Date.now();
  while (verdicts.length < 3 && Date.now() - t0 < 60000) await page.waitForTimeout(500);
  assert.ok(verdicts.length >= 3, `la page a enchaîné ${verdicts.length} lettres en 60 s`);

  // image : pas noire, pas uniforme
  const stats = await page.evaluate(() => {
    const c = document.querySelector('canvas'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data;
    let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 97) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; s2 += v * v; n++; }
    const m = s / n; return { w: c.width, h: c.height, moyenne: m, ecart: Math.sqrt(s2 / n - m * m) };
  });
  assert.equal(stats.w, 1080); assert.equal(stats.h, 1920);
  assert.ok(stats.moyenne > 25 && stats.ecart > 20, JSON.stringify(stats));

  // effets déclenchés par des mots du chat (via les crochets de test de la page)
  for (const fx of ['neige', 'rire', 'danse', 'traineau', 'tempete', 'paillettes']) {
    await page.goto(`http://127.0.0.1:${port}/?fx=${fx}`);
    await page.waitForTimeout(1500);
  }
  await page.goto(`http://127.0.0.1:${port}/?bonte`);
  await page.waitForTimeout(2500);

  assert.deepEqual(erreurs, []);
  assert.match(log, /Écran connecté : 1080×1920/);
  assert.match(log, /\[BONTÉ\]/);
  obs.close();
});
