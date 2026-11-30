// Planche des étapes de la peinture d'un portrait (photo de test réelle) : pour juger la vitesse et la qualité du rendu.
//   node scripts/etapes-peinture.mjs <dossier> [photo]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from 'playwright';
import {startServer, waitFor, sleep, ROOT} from '../live/tests/helpers.mjs';
import * as F from '../live/tests/tiktok-frames.mjs';
const OUT = process.argv[2] ?? path.join(ROOT, 'out/etapes'); fs.mkdirSync(OUT, {recursive: true});
const photo = fs.readFileSync(process.argv[3] ?? path.join(ROOT, 'live/tests/fixtures/selfie.jpg'));
const av = http.createServer((_, res) => {res.writeHead(200, {'content-type': 'image/jpeg'}); res.end(photo);});
await new Promise((r) => av.listen(0, '127.0.0.1', r));
const srv = await startServer(['--rythme', 'normal']);
try {
  const b = await chromium.launch({args: ['--window-size=1080,1920', '--hide-scrollbars']});
  const p = await b.newPage({viewport: {width: 1080, height: 1920}});
  await p.goto(`${srv.url}/?fenetre`);
  await waitFor(() => p.evaluate(() => window.__live?.online), {timeout: 30000});
  await srv.frame(F.frame(F.chat(F.tiktokUser({id: 4242, nickname: 'Photo_test', displayId: 'pt', avatar: `http://127.0.0.1:${av.address().port}/a.jpg`}), 'moi')));
  await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'peinture', {timeout: 30000, what: 'peinture'});
  const t0 = Date.now(), vus = [];
  for (const s of [0.4, 0.8, 1.3, 2.0, 2.7, 3.3, 3.9]) {
    while (Date.now() - t0 < s * 1000) await sleep(20);
    const el = await p.$('[data-testid=peinture]');
    const f = path.join(OUT, `etape-${s.toFixed(1)}.png`); await el.screenshot({path: f}); vus.push(f);
  }
  await waitFor(async () => (await p.evaluate(() => window.__live)).phase === 'pose', {timeout: 10000, what: 'pose'});
  await sleep(1600);
  await p.screenshot({path: path.join(OUT, 'pose.png')});
  await b.close();
  console.log('ok', vus.length);
} finally {await srv.stop(); av.close();}
