// Vidéo de démonstration de la scène du live (pour regarder les déplacements du gentleman, ses gestes et ses bulles) :
// la vraie scène, en 1080×1920, avec un scénario d'événements TikTok rejoués (serveur en mode test, visages DESSINÉS),
// et le VRAI son de la page (voix, musique, bruitages) enregistré dans le navigateur, calé sur l'image.
//   node scripts/video-demo.mjs        ->  out/demo/demo-scene.mp4
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawnSync} from 'node:child_process';
import {chromium} from 'playwright';
import sharp from 'sharp';
import {startServer, waitFor, sleep, wsClient, ROOT} from '../live/tests/helpers.mjs';
import * as F from '../live/tests/tiktok-frames.mjs';
import {randomFace} from '../live/sources/simulate.mjs';

const OUT = path.join(ROOT, 'out/demo'); fs.mkdirSync(OUT, {recursive: true});
const IMG = path.join(OUT, 'images'); fs.rmSync(IMG, {recursive: true, force: true}); fs.mkdirSync(IMG);
// photos de test libres (domaine public NASA / CC0, live/tests/fixtures) pour les portraits peints, visages dessinés sinon
const faces = await Promise.all(Array.from({length: 8}, () => randomFace()));
const FIX = path.join(ROOT, 'live/tests/fixtures');
const photos = {2: fs.readFileSync(path.join(FIX, 'selfie.jpg')), 3: fs.readFileSync(path.join(FIX, 'cafe.jpg')), 4: fs.readFileSync(path.join(FIX, 'chat.webp'))};
const av = http.createServer((req, res) => {const i = Number((req.url.match(/(\d+)/) ?? [])[1]);
  if (photos[i]) {res.writeHead(200, {'content-type': i === 4 ? 'image/webp' : 'image/jpeg'}); res.end(photos[i]); return;}
  res.writeHead(200, {'content-type': 'image/png'}); res.end(faces[i % faces.length]);});
await new Promise((r) => av.listen(0, '127.0.0.1', r));
const u = (i, nom) => F.tiktokUser({id: 8000 + i, nickname: nom, displayId: `d${i}`, avatar: `http://127.0.0.1:${av.address().port}/face/${i}.png`});

const srv = await startServer(['--rythme', 'normal']);
const regie = await wsClient(srv.url);
// la machine de tournage n'a pas de carte graphique : la scène (mise en page 1080×1920 inchangée) est rendue en 720×1280
// pour filmer ~30 images/s réelles, puis agrandie en 1080×1920 (sur un vrai PC, elle tourne en 1080×1920 à 60 i/s)
const ECH = 2 / 3;
const b = await chromium.launch({args: [`--window-size=${Math.round(1080 * ECH)},${Math.round(1920 * ECH)}`, '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars']});
// (la scène s'ajuste d'elle-même à la fenêtre : 720×1280 = toute la scène, réduite ; un deviceScaleFactor, lui, ne serait
//  pas appliqué au flux d'images : on ne filmerait que le coin haut-gauche)
const ctx = await b.newContext({viewport: {width: Math.round(1080 * ECH), height: Math.round(1920 * ECH)}});
// tout ce qui sort vers les haut-parleurs est aussi envoyé à un enregistreur (le son exact de la scène)
await ctx.addInitScript(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...r) {
    if (dest instanceof AudioDestinationNode) {const c = this.context; c.__msd ??= c.createMediaStreamDestination(); window.__msd = c.__msd; connect.call(this, c.__msd);}
    return connect.call(this, dest, ...r);
  };
});
const p = await ctx.newPage();
await p.goto(`${srv.url}/?fenetre`);
await waitFor(() => p.evaluate(() => window.__live?.online && window.__live.sounds.ok >= 20 && window.__live.voix?.decodees >= 40 && !!window.__msd), {timeout: 40000, what: 'scène + sons prêts'});
regie.send({cmd: 'objectifLikes', value: 60});
await sleep(1500);

// départ simultané : enregistreur audio (dans la page) et flux d'images (navigateur)
const cdp = await p.context().newCDPSession(p);
const images = [];
cdp.on('Page.screencastFrame', async ({data, metadata, sessionId}) => {
  const f = path.join(IMG, `${String(images.length).padStart(6, '0')}.jpg`);
  images.push({f, t: metadata.timestamp}); fs.writeFile(f, Buffer.from(data, 'base64'), () => {});
  try {await cdp.send('Page.screencastFrameAck', {sessionId});} catch {}
});
const audioT0 = await p.evaluate(() => new Promise((ok) => {
  const rec = new MediaRecorder(window.__msd.stream, {mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000});
  window.__chunks = []; rec.ondataavailable = (e) => window.__chunks.push(e.data); window.__rec = rec;
  rec.onstart = () => ok(Date.now() / 1000); rec.start(500);
}));
await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 94, maxWidth: 720, maxHeight: 1281, everyNthFrame: 1});
const t0 = Date.now();
const live = () => p.evaluate(() => window.__live);
const frame = (...m) => srv.frame(F.frame(...m));
const log = (m) => console.log(`  ${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${m}`);

log('attente : gestes du gentleman');
await sleep(1500); regie.send({cmd: 'dire', categorie: 'calme'}); log('il parle (bulle)');
await sleep(6500); await frame(F.chat(u(1, 'Max'), 'trop beau')); log('commentaire');
await sleep(8000); regie.send({cmd: 'dire', categorie: 'calme'}); log('il parle encore');
await sleep(5000);
await frame(F.chat(u(2, 'Lea_ldn'), 'moi')); log('Lea_ldn écrit « moi »');
await sleep(1200); await frame(F.chat(u(3, 'Ines'), 'moi stp'), F.like(u(9, 'fan'), 8));
await waitFor(async () => (await live()).phase === 'peinture', {timeout: 30000, what: 'peinture'}); log('il peint Lea_ldn');
await sleep(2500); await frame(F.follow(u(4, 'Jade'))); log('Jade s’abonne');
await waitFor(async () => (await live()).phase === 'pose', {timeout: 30000, what: 'pose'}); log('signature + bulle');
await waitFor(async () => (await live()).phase === 'effacement', {timeout: 30000, what: 'salut'}); log('coup de chapeau, envol');
await waitFor(async () => (await live()).n === 2 && (await live()).phase === 'peinture', {timeout: 30000, what: '2e portrait'}); log('il peint Ines');
await waitFor(async () => (await live()).n === 2 && (await live()).phase === 'pose', {timeout: 40000, what: 'pose 2'}); log('2e signature');
await waitFor(async () => (await live()).phase === 'attente', {timeout: 30000, what: 'retour au repos'}); log('file vide : gestes');
await sleep(4000); await frame(F.like(u(9, 'fan'), 60)); log('objectif de likes -> feu d’artifice, rideau');
await waitFor(async () => (await live()).scene === 'coucher' && (await live()).rideau === 0, {timeout: 15000, what: 'coucher'}); log('nouvelle scène');
await sleep(7000); log('fin');
await cdp.send('Page.stopScreencast');
const audioB64 = await p.evaluate(() => new Promise((ok) => {window.__rec.onstop = async () => {
  const buf = await new Blob(window.__chunks, {type: 'audio/webm'}).arrayBuffer(); let s = ''; const a = new Uint8Array(buf);
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); ok(btoa(s));}; window.__rec.stop();}));
await sleep(500);
regie.close(); await b.close(); await srv.stop(); av.close();
fs.writeFileSync(path.join(OUT, 'son.webm'), Buffer.from(audioB64, 'base64'));

// images -> vidéo 30 i/s (images manquantes interpolées en parallèle), puis son calé sur la première image
const taille = await sharp(images[5].f).metadata();
if (Math.abs(taille.width - 720) > 12 || Math.abs(taille.height - 1280) > 20) throw new Error(`images en ${taille.width}×${taille.height}`);
const liste = images.map((im, i) => `file '${im.f}'\nduration ${((images[i + 1]?.t ?? im.t + 1 / 30) - im.t).toFixed(4)}`).join('\n') + `\nfile '${images.at(-1).f}'\n`;
fs.writeFileSync(path.join(OUT, 'images.txt'), liste);
console.log(`  ${images.length} images en ${(images.at(-1).t - images[0].t).toFixed(1)} s`);
const r = spawnSync('python3', [path.join(ROOT, 'scripts/assembler-rush.py'), '--liste', path.join(OUT, 'images.txt'), '--sortie', path.join(OUT, 'image.mp4'), '--interp-natif'], {stdio: 'inherit'});
if (r.status) throw new Error('assemblage');
const decalage = images[0].t - audioT0;           // le son a commencé avant la première image : on en coupe le début
const brut = path.join(OUT, 'demo-brut.mp4');
const m = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(OUT, 'image.mp4'), '-ss', Math.max(0, decalage).toFixed(3), '-i', path.join(OUT, 'son.webm'),
  '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', brut], {stdio: 'inherit'});
if (m.status) throw new Error('mux');
console.log(`✓ ${path.relative(ROOT, brut)} (son décalé de ${decalage.toFixed(3)} s)`);
