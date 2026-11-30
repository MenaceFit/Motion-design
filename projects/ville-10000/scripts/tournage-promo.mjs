// Tournage des images pour les vidéos promo : la VRAIE scène du live, rendue en 1080×1920 par Chromium sans interface
// et capturée image par image (flux « screencast » du navigateur, JPEG 92), pendant qu'un scénario envoie des événements TikTok
// rejoués (serveur en mode test : rien n'est écrit dans la vraie ville).
// Spectateurs : visages DESSINÉS (aucune vraie personne) ; le spectateur principal s'appelle « ton_pseudo ».
// Sortie : out/promo/rush.mp4 + out/promo/rush.json (instants des moments forts, en secondes depuis le début).
//   node scripts/tournage-promo.mjs
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import sharp from 'sharp';
import {startServer, waitFor, sleep, wsClient, ROOT} from '../live/tests/helpers.mjs';
import * as F from '../live/tests/tiktok-frames.mjs';
import {randomFace} from '../live/sources/simulate.mjs';

const OUT = path.join(ROOT, 'out/promo'); fs.mkdirSync(OUT, {recursive: true});

// visages dessinés servis comme « photos de profil »
const faces = await Promise.all(Array.from({length: 16}, () => randomFace()));
const av = http.createServer((req, res) => {const i = Number((req.url.match(/(\d+)/) ?? [])[1]) % faces.length; res.writeHead(200, {'content-type': 'image/png'}); res.end(faces[i]);});
await new Promise((r) => av.listen(0, '127.0.0.1', r));
const face = (i) => `http://127.0.0.1:${av.address().port}/face/${i}.png`;
const u = (i, nom) => F.tiktokUser({id: 7000 + i, nickname: nom, displayId: `p${i}`, avatar: face(i)});

const srv = await startServer(['--rythme', 'normal', '--devine-secondes', '24', '--devine-pause', '5']);
const regie = await wsClient(srv.url);
// la fenêtre doit faire la taille de la scène, sinon le flux d'images reste en 800×600
const b = await chromium.launch({args: ['--window-size=1080,1920', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars']});
const p = await b.newPage({viewport: {width: 1080, height: 1920}});
await p.goto(`${srv.url}/?fenetre&demo=0`);
await waitFor(() => p.evaluate(() => window.__live?.online && window.__live.sounds.ok >= 20), {timeout: 30000, what: 'scène prête'});
regie.send({cmd: 'objectifLikes', value: 60});
await sleep(1500);

// images envoyées par le navigateur à chaque rendu (horodatées) -> dossier d'images, puis vidéo 30 i/s à cadence fixe
const IMG = path.join(OUT, 'images'); fs.rmSync(IMG, {recursive: true, force: true}); fs.mkdirSync(IMG);
const cdp = await p.context().newCDPSession(p);
const images = [];
cdp.on('Page.screencastFrame', async ({data, metadata, sessionId}) => {
  const f = path.join(IMG, `${String(images.length).padStart(6, '0')}.jpg`);
  images.push({f, t: metadata.timestamp});
  fs.writeFile(f, Buffer.from(data, 'base64'), () => {});
  try {await cdp.send('Page.screencastFrameAck', {sessionId});} catch {}
});
await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1});
const t0 = Date.now();
const moments = {};
const marque = (nom) => {moments[nom] = Math.round((Date.now() - t0) / 100) / 10; console.log(`  ${moments[nom].toFixed(1)} s  ${nom}`);};
const live = () => p.evaluate(() => window.__live);
const frame = (...m) => srv.frame(F.frame(...m));

marque('debut');
await sleep(2500);
await frame(F.chat(u(1, 'Lea_ldn'), 'trop beau'), F.chat(u(2, 'Max'), 'salut !'));
await sleep(1200);
marque('ton_pseudo_moi');
await frame(F.chat(u(0, 'ton_pseudo'), 'moi'));
await sleep(900);
await frame(F.chat(u(3, 'Inès'), 'moi stp'), F.like(u(9, 'fan'), 6));
await sleep(700);
await frame(F.chat(u(4, 'Noah_77'), 'moi'), F.chat(u(5, 'Sacha'), 'mi'), F.follow(u(6, 'Jade')));
await waitFor(async () => (await live()).phase === 'peinture', {timeout: 20000, what: 'peinture'});
marque('peinture_ton_pseudo');
for (let i = 0; i < 4; i++) {await frame(F.like(u(9, 'fan'), 7), F.chat(u(10 + i, ['Tom', 'Zoé', 'Eli', 'Nina'][i]), ['moi', 'bravo', 'moi aussi', 'wow'][i])); await sleep(1100);}
await waitFor(async () => (await live()).phase === 'pose', {timeout: 20000, what: 'pose'});
marque('signature');
await waitFor(async () => (await live()).phase === 'effacement', {timeout: 20000, what: 'effacement'});
marque('envol');
await sleep(2500);
// objectif de likes -> rideau -> coucher de soleil
await frame(F.like(u(9, 'fan'), 40));
await waitFor(async () => (await live()).rideau > 0.99, {timeout: 10000, what: 'rideau'});
marque('rideau');
await waitFor(async () => (await live()).scene === 'coucher' && (await live()).rideau === 0, {timeout: 12000, what: 'coucher'});
marque('coucher');
await sleep(9000);
// le mini-jeu, une fois la file vide
regie.send({cmd: 'stopManche'});
await waitFor(async () => (await live()).queue === 0 && (await live()).phase !== 'peinture', {timeout: 90000, what: 'file vide'});
regie.send({cmd: 'manche'});
await waitFor(async () => (await live()).devine?.etat === 'jeu', {timeout: 30000, what: 'manche'});
marque('devine');
await sleep(9000);
const {MOTS} = await import('../live/core/devine.mjs');
const d = (await live()).devine.d, mot = MOTS.find((m) => m.d === d).mot;
await frame(F.chat(u(11, 'Zoé'), 'un chapeau ?'));
await sleep(1500);
await frame(F.chat(u(12, 'Eli'), mot.toLowerCase()));
await waitFor(async () => (await live()).devine?.etat === 'gagne', {timeout: 8000, what: 'gagné'});
marque('devine_gagne');
await sleep(5000);
// neige
await frame(F.like(u(9, 'fan'), 70));
await waitFor(async () => (await live()).scene === 'neige' && (await live()).rideau === 0, {timeout: 15000, what: 'neige'});
marque('neige');
await frame(F.chat(u(13, 'Nina'), 'moi'));
await sleep(12000);
marque('fin');
await cdp.send('Page.stopScreencast');
await sleep(500);
// vidéo à cadence fixe : chaque image dure jusqu'à la suivante (horodatage du navigateur). La capture plafonne à ~26-31 i/s
// (encodage des images 1080×1920) : les images manquantes sont recréées par interpolation à compensation de mouvement
// (pas de doublons = pas de saccades ; le fondu simple, lui, dédouble les textes en mouvement).
const INTERPOLE = 'scale=1080:1920:flags=lanczos,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,format=yuv420p';
const T0 = images[0].t;
const taille = await sharp(images[5].f).metadata();
// le navigateur rend parfois quelques pixels de moins (1076×1912) : toléré, remis à 1080×1920 par ffmpeg
if (Math.abs(taille.width - 1080) > 12 || Math.abs(taille.height - 1920) > 20) throw new Error(`images en ${taille.width}×${taille.height} au lieu de 1080×1920`);
const liste = images.map((im, i) => `file '${im.f}'\nduration ${((images[i + 1]?.t ?? im.t + 1 / 30) - im.t).toFixed(4)}`).join('\n') + `\nfile '${images.at(-1).f}'\n`;
fs.writeFileSync(path.join(OUT, 'images.txt'), liste);
await new Promise((r, j) => spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'images.txt'), '-vf', INTERPOLE,
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', path.join(OUT, 'rush.mp4')], {stdio: 'inherit'}).on('exit', (c) => (c ? j(new Error('ffmpeg ' + c)) : r())));
const duree = images.at(-1).t - T0;
console.log(`  ${images.length} images en ${duree.toFixed(1)} s = ${(images.length / duree).toFixed(1)} images/s rendues`);
// les moments sont mesurés depuis t0 (horloge du script) ; on les recale sur le début du flux d'images
for (const k of Object.keys(moments)) moments[k] = Math.round((moments[k] - (T0 * 1000 - t0) / 1000) * 10) / 10;
fs.writeFileSync(path.join(OUT, 'rush.json'), JSON.stringify({moments, mot}, null, 2));
regie.close(); await b.close(); await srv.stop(); av.close();
console.log(`✓ ${path.relative(ROOT, path.join(OUT, 'rush.mp4'))}`);
