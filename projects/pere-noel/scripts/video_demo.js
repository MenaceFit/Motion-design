// Vidéo de démonstration / contrôle du live (outil de développement, pas nécessaire pour faire le live).
// Le VRAI serveur en mode démo (fausses lettres, abonnés, cadeaux, likes), la vraie page dans Chromium, la vraie voix
// Piper et les vrais bruitages de la page, enregistrés dans le navigateur et calés sur l'image.
//   node scripts/video_demo.js [durée_s=45] [sortie=out/demo_pere_noel_brut.mp4]
// Il faut : Playwright + Chromium, ffmpeg, et Python + piper-tts + la voix (sinon la vidéo est muette côté voix).
// Ensuite : tools/finish.sh brut.mp4 final.mp4 && python3 tools/qc_check.py final.mp4
// Leçons reprises de la Ville des 10 000 : sans carte graphique, filmer une fenêtre 720×1280 (la page s'y ajuste)
// puis agrandir ; ne pas utiliser deviceScaleFactor (le flux d'images n'en tient pas compte).
const fs = require('fs'), path = require('path'), net = require('net');
const { spawn, spawnSync } = require('child_process');
const { chromium } = require('playwright');

const DIR = path.join(__dirname, '..');
const DUREE = +(process.argv[2] || 45), SORTIE = path.resolve(process.argv[3] || path.join(DIR, 'out', 'demo_pere_noel_brut.mp4'));
const TMP = path.join(path.dirname(SORTIE), 'demo_tmp'); fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portLibre = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });

(async () => {
  const port = await portLibre();
  const srv = spawn(process.execPath, ['server.js', '--demo'], { cwd: DIR, env: { ...process.env, PORT: String(port), SANS_IA: '1', DEMO_LIKES: process.env.DEMO_LIKES || '120', BONTE_MS: '20000' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
  let nav;
  try {
    for (let i = 0; i < 150 && !/prêt/.test(log); i++) await sleep(100);
    for (let i = 0; i < 100 && !/Voix du Père Noël prête|voix prête|\[VOIX\] ✔/i.test(log); i++) await sleep(100);   // modèle de voix chargé (≈ 2 s)
    const W = 720, H = 1280;
    nav = await chromium.launch({ args: [`--window-size=${W},${H}`, '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] });
    const ctx = await nav.newContext({ viewport: { width: W, height: H } });
    // tout ce qui part vers les haut-parleurs est aussi envoyé à un enregistreur (le son exact de la page)
    await ctx.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest, ...r) {
        if (dest instanceof AudioDestinationNode) { const c = this.context; c.__msd = c.__msd || c.createMediaStreamDestination(); window.__msd = c.__msd; connect.call(this, c.__msd); }
        return connect.call(this, dest, ...r);
      };
    });
    const p = await ctx.newPage();
    const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.goto(`http://127.0.0.1:${port}/`);
    for (let i = 0; i < 100 && !(await p.evaluate(() => !!window.__msd)); i++) await sleep(100);
    if (!(await p.evaluate(() => !!window.__msd))) throw new Error('le son de la page n\'a pas démarré');
    await sleep(1200);

    const cdp = await ctx.newCDPSession(p), images = [];
    cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
      const f = path.join(TMP, `${String(images.length).padStart(6, '0')}.jpg`);
      images.push({ f, t: metadata.timestamp }); fs.writeFile(f, Buffer.from(data, 'base64'), () => {});
      try { await cdp.send('Page.screencastFrameAck', { sessionId }); } catch {}
    });
    const audioT0 = await p.evaluate(() => new Promise((ok) => {
      const rec = new MediaRecorder(window.__msd.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
      window.__chunks = []; rec.ondataavailable = (e) => window.__chunks.push(e.data); window.__rec = rec;
      rec.onstart = () => ok(Date.now() / 1000); rec.start(500);
    }));
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: W, maxHeight: H + 1, everyNthFrame: 1 });
    const t0 = Date.now();
    while (Date.now() - t0 < DUREE * 1000) { await sleep(1000); process.stdout.write(`\r  tournage ${Math.round((Date.now() - t0) / 1000)} / ${DUREE} s  (${images.length} images)`); }
    process.stdout.write('\n');
    await cdp.send('Page.stopScreencast');
    const b64 = await p.evaluate(() => new Promise((ok) => { window.__rec.onstop = async () => {
      const a = new Uint8Array(await new Blob(window.__chunks, { type: 'audio/webm' }).arrayBuffer()); let s = '';
      for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); ok(btoa(s)); }; window.__rec.stop(); }));
    await sleep(500);
    if (erreurs.length) throw new Error('erreurs dans la page : ' + erreurs.join(' | '));
    fs.writeFileSync(path.join(TMP, 'son.webm'), Buffer.from(b64, 'base64'));

    // images horodatées -> 30 i/s constantes, agrandies en 1080×1920 ; son calé sur la première image
    const liste = images.map((im, i) => `file '${im.f}'\nduration ${(((images[i + 1] || {}).t || im.t + 1 / 30) - im.t).toFixed(4)}`).join('\n') + `\nfile '${images[images.length - 1].f}'\n`;
    fs.writeFileSync(path.join(TMP, 'images.txt'), liste);
    const reel = images[images.length - 1].t - images[0].t;
    console.log(`  ${images.length} images en ${reel.toFixed(1)} s (${(images.length / reel).toFixed(1)} i/s réelles)`);
    const decalage = Math.max(0, images[0].t - audioT0);
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(TMP, 'images.txt'), '-ss', decalage.toFixed(3), '-i', path.join(TMP, 'son.webm'),
      '-map', '0:v', '-map', '1:a', '-vf', 'fps=30,scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', SORTIE], { stdio: 'inherit' });
    if (r.status) throw new Error('assemblage ffmpeg');
    console.log(`✓ ${SORTIE}  (son décalé de ${decalage.toFixed(3)} s)`);
    fs.writeFileSync(SORTIE.replace(/\.mp4$/, '.log.txt'), log);
    fs.rmSync(TMP, { recursive: true, force: true });
  } finally {
    if (nav) await nav.close().catch(() => {});
    srv.kill();
  }
})().catch((e) => { console.error('✖', e.message); process.exitCode = 1; });
