// Endurance : 1 000 abonnés en rafales + flot de likes + 3 écrans (dont un qui se reconnecte sans cesse).
// Vérifie : aucune perte, aucun doublon, ordre strict, latence de la boucle d'événements, mémoire, nettoyage final.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startServer, startAvatarServer, wsClient, waitFor, sleep} from './helpers.mjs';
import * as F from './tiktok-frames.mjs';

const TOTAL = Number(process.env.SOAK_TOTAL ?? 1000);

test(`endurance : ${TOTAL} abonnés`, {timeout: 400_000}, async () => {
  const av = await startAvatarServer();
  const srv = await startServer(['--rythme', 'eclair']);
  const stable = await wsClient(srv.url);
  const second = await wsClient(srv.url);
  let flappy = await wsClient(srv.url), reconnects = 0;
  const samples = [];
  const sampler = setInterval(async () => {try {samples.push(await srv.health());} catch {}}, 1000);
  const flapper = setInterval(async () => {flappy.close(); flappy = await wsClient(srv.url); reconnects++;}, 2500);
  const t0 = Date.now();
  try {
    const paths = ['/ok/selfie.jpg', '/ok/chat.webp', '/404', '/404', '/404'];
    for (let b = 0; b < TOTAL / 100; b++) {
      const msgs = [];
      for (let i = 0; i < 100; i++) {
        const k = b * 100 + i + 1;
        msgs.push(F.follow(F.tiktokUser({id: 900000 + k, nickname: `soak_${k}`, displayId: `soak${k}`, avatar: av.url(paths[k % paths.length])})));
        if (i % 10 === 0) msgs.push(F.like(F.tiktokUser({id: 1, nickname: 'x', displayId: 'x'}), 25));
      }
      await srv.frame(F.frame(...msgs));
      await sleep(300);
    }
    await waitFor(async () => {const h = await srv.health(); return h.enFile === 0 && h.enCours === null && stable.of('paint').length >= TOTAL;},
      {timeout: 300_000, every: 500, what: 'tous peints'});
    const elapsed = (Date.now() - t0) / 1000;
    await srv.flush();
    const reg = srv.readRegistry().residents;
    assert.equal(reg.length, TOTAL, 'aucune perte');
    assert.deepEqual(reg.map((r) => r.n), Array.from({length: TOTAL}, (_, i) => i + 1), 'numéros continus');
    assert.ok(reg.every((r) => r.peint && r.look), 'tous peints, tous avec une apparence');
    const order = stable.of('paint').map((m) => m.item.n);
    assert.equal(new Set(order).size, order.length, 'personne n’est peint deux fois');
    assert.deepEqual(order, Array.from({length: TOTAL}, (_, i) => i + 1), 'ordre d’arrivée strict');
    assert.deepEqual(second.of('paint').map((m) => m.item.n), order, 'deux écrans voient exactement la même chose');
    const withPhoto = stable.of('paint').filter((m) => m.item.portrait).length;
    assert.ok(withPhoto >= TOTAL * 0.4 * 0.95, `photos peintes : ${withPhoto}`);
    const lag = Math.max(...samples.map((s) => s.lagP99ms)), rss = Math.max(...samples.map((s) => s.rssMo));
    const last = samples.at(-1);
    console.log(`  ${TOTAL} abonnés en ${elapsed.toFixed(0)} s · latence boucle p99 max ${lag} ms · mémoire max ${rss} Mo · ${reconnects} reconnexions d’écran · likes ${last.liveFollows ? '' : ''}`);
    assert.ok(lag < 300, `latence ${lag} ms`);
    assert.ok(rss < 700, `mémoire ${rss} Mo`);
    const h = await srv.health();
    assert.equal(h.portraitsEnMemoire, 0, 'mémoire des portraits vidée');
    assert.equal(h.clients, 3, 'pas de connexion fantôme');
  } finally {
    clearInterval(sampler); clearInterval(flapper);
    stable.close(); second.close(); flappy.close();
    await srv.stop(); await av.close();
  }
});
