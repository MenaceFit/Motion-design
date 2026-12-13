// Revue visuelle : un abonné avec photo, captures aux moments clés de chaque phase (stills/live-review/).
// Usage : node live/tests/visual-review.mjs [fixture=selfie.jpg] [cam]
import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import {startServer, startAvatarServer, waitFor, ROOT} from './helpers.mjs';
import * as F from './tiktok-frames.mjs';

const fixture = process.argv[2] ?? 'selfie.jpg';
const out = path.join(ROOT, 'stills/live-review'); fs.mkdirSync(out, {recursive: true});
const av = await startAvatarServer();
const srv = await startServer(['--rythme', process.env.RYTHME ?? 'lent']);
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']});
const page = await browser.newPage({viewport: {width: 1080, height: 1920}});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`${srv.url}/?qualite=haute&demo=0${process.argv[3] ? `&cam=${process.argv[3]}` : ''}`);
await waitFor(() => page.evaluate(() => window.__live?.online), {what: 'scène connectée'});
await page.waitForTimeout(1500);
await page.screenshot({path: `${out}/0-attente.jpg`, quality: 85, type: 'jpeg'});
await srv.frame(F.frame(F.follow(F.tiktokUser({id: 1, nickname: 'Léa_92', displayId: 'lea_92', avatar: av.url(`/ok/${fixture}`)})),
  F.follow(F.tiktokUser({id: 2, nickname: 'Max Gamer', displayId: 'maxg', avatar: av.url('/ok/chat.webp')})),
  F.follow(F.tiktokUser({id: 3, nickname: '🔥🔥', displayId: 'nina.k', avatar: av.url('/gray')}))));
// peinture en étapes : croquis (~0,2), encre (~0,45), couleurs (~0,75), fini (0,98) ; pose (halo) ; envol vers la corde
const shots = [['approche', 0.5], ['peinture', 0.2], ['peinture', 0.45], ['peinture', 0.75], ['peinture', 0.98], ['pose', 0.5], ['effacement', 0.5]];
for (const [i, [phase, k]] of shots.entries()) {
  await waitFor(() => page.evaluate(([p, kk]) => window.__live?.n === 1 && window.__live?.phase === p && window.__live.k >= kk, [phase, k]), {timeout: 90000, what: `${phase} ${k}`});
  await page.screenshot({path: `${out}/${i + 1}-${phase}-${Math.round(k * 100)}.jpg`, quality: 85, type: 'jpeg'});
  console.log(phase, k, JSON.stringify(await page.evaluate(() => window.__live)));
}
await waitFor(() => page.evaluate(() => window.__live?.n === 2 && window.__live?.phase === 'pose'), {timeout: 150000, what: 'n°2 pose'});
await page.screenshot({path: `${out}/8-suivant-pose.jpg`, quality: 85, type: 'jpeg'});
console.log('erreurs console :', errors.length ? errors.join('\n') : 'aucune');
await browser.close(); await srv.stop(); await av.close();
