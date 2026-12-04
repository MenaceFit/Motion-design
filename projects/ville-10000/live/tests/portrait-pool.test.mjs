import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {PortraitPool} from '../core/portrait-pool.mjs';
import {makePortrait} from '../core/portrait.mjs';
import {FIX} from './helpers.mjs';

const selfie = fs.readFileSync(path.join(FIX, 'selfie.jpg'));

test('résultat identique au calcul direct, entrées invalides tolérées, en parallèle', async () => {
  const p = new PortraitPool(2);
  const rs = await Promise.all([selfie, selfie, null, Buffer.from('xx'), selfie].map((x) => p.run(x)));
  const direct = await makePortrait(selfie);
  assert.ok(rs[0].png.equals(direct.png) && rs[4].png.equals(direct.png));
  assert.equal(rs[2].secours, 'pas de photo'); assert.ok(rs[3].secours);
  await p.close();
});

test('le fil principal reste libre pendant les calculs (latence < 60 ms)', async () => {
  const p = new PortraitPool(2);
  let maxGap = 0, last = Date.now();
  const iv = setInterval(() => {const n = Date.now(); maxGap = Math.max(maxGap, n - last); last = n;}, 10);
  await Promise.all(Array.from({length: 8}, () => p.run(selfie)));
  clearInterval(iv);
  assert.ok(maxGap < 60, `le fil principal a été bloqué ${maxGap} ms`);
  await p.close();
});

test('thread qui ne peut pas démarrer : pas de boucle infinie, repli sur le calcul direct', async () => {
  const bad = new URL('data:text/javascript,throw new Error("panne au démarrage")');
  const p = new PortraitPool(2, {workerUrl: bad, maxRespawns: 3});
  const r = await p.run(selfie);
  assert.ok(r.png, 'portrait quand même calculé');
  assert.ok(p.respawns <= 3); assert.equal(p.broken, true);
});
