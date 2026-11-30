// Captures de contrôle du cadrage de la scène Londres (attente, peinture, pose) avec les zones de l'interface TikTok
// LIVE dessinées par-dessus (en-tête, commentaires, colonne de boutons, recadrage des téléphones très allongés).
//   node scripts/cadrage.mjs <dossier>
import fs from 'node:fs';
import {chromium} from 'playwright';
import {startServer, waitFor, sleep, wsClient} from '../live/tests/helpers.mjs';
import * as F from '../live/tests/tiktok-frames.mjs';
const OUT = process.argv[2] ?? 'out/cadrage'; fs.mkdirSync(OUT, {recursive: true});
const srv = await startServer(['--rythme', 'normal']);
const regie = await wsClient(srv.url);
const b = await chromium.launch({args: ['--window-size=1080,1920', '--hide-scrollbars']});
const p = await b.newPage({viewport: {width: 1080, height: 1920}});
await p.goto(`${srv.url}/?fenetre`);
await waitFor(() => p.evaluate(() => window.__live?.online), {timeout: 30000});
const zones = () => p.addStyleTag({content: `body::after{content:'';position:fixed;inset:0;pointer-events:none;z-index:99999;
  background:
   linear-gradient(rgba(255,0,80,.28),rgba(255,0,80,.28)) 0 0/100% 10.4% no-repeat,
   linear-gradient(rgba(255,0,80,.22),rgba(255,0,80,.22)) 0 100%/66% 34% no-repeat,
   linear-gradient(rgba(255,0,80,.22),rgba(255,0,80,.22)) 100% 88%/13% 40% no-repeat,
   linear-gradient(rgba(0,160,255,.25),rgba(0,160,255,.25)) 0 0/8.9% 100% no-repeat,
   linear-gradient(rgba(0,160,255,.25),rgba(0,160,255,.25)) 100% 0/8.9% 100% no-repeat;}`});
await sleep(3000);
await p.screenshot({path: `${OUT}/1-attente.png`}); await zones(); await p.screenshot({path: `${OUT}/1-attente-zones.png`});
await p.reload(); await waitFor(() => p.evaluate(() => window.__live?.online), {timeout: 30000});
const u = (i, n) => F.tiktokUser({id: 300 + i, nickname: n, displayId: n});
await srv.frame(F.frame(F.chat(u(1, 'Lea_ldn'), 'moi'), F.chat(u(2, 'Max'), 'salut'), F.chat(u(3, 'Ines'), 'moi stp')));
await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'approche', {timeout: 30000});
await sleep(600);
await p.screenshot({path: `${OUT}/2-approche.png`});
await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'peinture', {timeout: 30000});
await sleep(2500);
await p.screenshot({path: `${OUT}/3-peinture.png`});
await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'pose', {timeout: 30000});
await sleep(1800);
await p.screenshot({path: `${OUT}/4-pose.png`}); await zones(); await p.screenshot({path: `${OUT}/4-pose-zones.png`});
regie.close(); await b.close(); await srv.stop();
console.log('ok', OUT);
