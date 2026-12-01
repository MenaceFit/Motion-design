// Captures de contrôle du cadrage de la scène Londres (attente, approche, peinture, pose, file pleine) avec les zones de
// l'interface TikTok LIVE dessinées par-dessus (en-tête, commentaires, bords rognés des téléphones allongés).
//   node scripts/cadrage.mjs <dossier>          (RYTHME=normal pour le vrai rythme ; « calme » par défaut : captures posées)
// Les spectateurs ont des photos (fixtures libres de droits + visages dessinés) : la file ressemble à un vrai live.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from 'playwright';
import {startServer, waitFor, sleep, wsClient, ROOT} from '../live/tests/helpers.mjs';
import * as F from '../live/tests/tiktok-frames.mjs';
import {randomFace} from '../live/sources/simulate.mjs';
const OUT = process.argv[2] ?? 'out/cadrage'; fs.mkdirSync(OUT, {recursive: true});
const FIX = path.join(ROOT, 'live/tests/fixtures');
const photos = {1: 'selfie.jpg', 2: 'cafe.jpg', 3: 'chat.webp', 4: 'astronaute.jpg'};
const faces = await Promise.all(Array.from({length: 10}, () => randomFace()));
const av = http.createServer((req, res) => {const i = Number((req.url.match(/(\d+)/) ?? [])[1]);
  if (photos[i]) {res.writeHead(200, {'content-type': photos[i].endsWith('webp') ? 'image/webp' : 'image/jpeg'}); res.end(fs.readFileSync(path.join(FIX, photos[i]))); return;}
  res.writeHead(200, {'content-type': 'image/png'}); res.end(faces[i % faces.length]);});
await new Promise((r) => av.listen(0, '127.0.0.1', r));
const NOMS = ['Lea_ldn', 'Max', 'Ines', 'Tom.art', 'Sofia', 'Yanis', 'Nora', 'Lucas_92', 'Emma', 'Adam', 'Jade', 'Hugo', 'Lina', 'Rayan', 'Chloé', 'Noah', 'Sarah', 'Enzo'];
const u = (i) => F.tiktokUser({id: 300 + i, nickname: NOMS[i - 1], displayId: NOMS[i - 1], avatar: `http://127.0.0.1:${av.address().port}/p/${i}.jpg`});

const srv = await startServer(['--rythme', process.env.RYTHME ?? 'calme']);
const regie = await wsClient(srv.url);
const b = await chromium.launch({args: ['--window-size=1080,1920', '--hide-scrollbars']});
const p = await b.newPage({viewport: {width: 1080, height: 1920}});
await p.goto(`${srv.url}/?fenetre`);
await waitFor(() => p.evaluate(() => window.__live?.online), {timeout: 30000});
const zones = () => p.addStyleTag({content: `body::after{content:'';position:fixed;inset:0;pointer-events:none;z-index:99999;
  background:
   linear-gradient(rgba(255,0,80,.28),rgba(255,0,80,.28)) 0 0/100% 9.4% no-repeat,
   linear-gradient(rgba(255,0,80,.22),rgba(255,0,80,.22)) 0 100%/70% 21.9% no-repeat,
   linear-gradient(rgba(0,160,255,.25),rgba(0,160,255,.25)) 0 0/3.7% 100% no-repeat,
   linear-gradient(rgba(0,160,255,.25),rgba(0,160,255,.25)) 100% 0/3.7% 100% no-repeat;}`});
await sleep(3000);
await p.screenshot({path: `${OUT}/1-attente.png`});
await srv.frame(F.frame(F.chat(u(1), 'moi'), F.chat(u(2), 'salut'), F.chat(u(3), 'moi stp')));
await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'approche', {timeout: 30000});
await sleep(400);
await p.screenshot({path: `${OUT}/2-approche.png`});
// la file se remplit (16 personnes : 2 rangées de 7 + la case « +N »)
for (let i = 4; i <= 18; i++) {await srv.frame(F.frame(F.chat(u(i), 'moi'))); await sleep(120);}
await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'peinture', {timeout: 30000});
const P = (await p.evaluate(() => window.__live)).phase;
await sleep(process.env.RYTHME === 'normal' ? 1000 : 2600);
await p.screenshot({path: `${OUT}/3-peinture.png`});
await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'pose', {timeout: 30000});
await sleep(process.env.RYTHME === 'normal' ? 700 : 1800);
await p.screenshot({path: `${OUT}/4-pose.png`}); await zones(); await p.screenshot({path: `${OUT}/4-pose-zones.png`});
regie.close(); await b.close(); await srv.stop(); av.close();
console.log('ok', OUT, P);
