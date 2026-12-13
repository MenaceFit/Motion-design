import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LiveQueue, RYTHMES, totalOf, rythmeFor} from '../core/queue.mjs';

function setup(opts = {}) {
  let t = 1_000_000;
  const events = [];
  const q = new LiveQueue({now: () => t, rythme: 'normal', onEvent: (type, d) => events.push({type, n: d?.item?.n, phase: d?.phase, t}), ...opts});
  const advance = (s, step = 0.05) => {const end = t + s * 1000; while (t < end) {t = Math.min(end, t + step * 1000); q.tick();}};
  return {q, events, advance, now: () => t};
}
const N = RYTHMES.normal;

test('cycle complet : approche -> peinture -> pose -> effacement -> fini, durées exactes', () => {
  const {q, events, advance} = setup();
  q.enqueue({n: 1, pseudo: 'a'}); q.markReady(1); q.tick();
  assert.equal(q.phaseOf().phase, 'approche');
  advance(N.approche + 0.01); assert.equal(q.phaseOf().phase, 'peinture');
  advance(N.peinture); assert.equal(q.phaseOf().phase, 'pose');
  advance(N.pose); assert.equal(q.phaseOf().phase, 'effacement');
  advance(N.effacement); assert.equal(q.current, null);
  const seq = events.filter((e) => ['start', 'phase', 'done'].includes(e.type)).map((e) => e.phase ?? e.type);
  assert.deepEqual(seq, ['start', 'peinture', 'pose', 'effacement', 'done']);
  assert.deepEqual(q.recent.map((r) => r.n), [1]);
});

test('ordre d’arrivée strict : la tête de file non prête bloque, puis passe en secours après le délai', () => {
  const {q, advance} = setup({readyTimeout: 3000});
  q.enqueue({n: 1, pseudo: 'a'}); q.enqueue({n: 2, pseudo: 'b'}); q.markReady(2);
  q.tick(); assert.equal(q.current, null, 'n°2 prêt ne double pas n°1');
  advance(2.9); assert.equal(q.current, null);
  advance(0.2); assert.equal(q.current.item.n, 1); assert.equal(q.current.item.secours, 'préparation trop longue');
});

test('le délai de secours court depuis l’arrivée en tête de file, pas depuis l’inscription', () => {
  const {q, advance} = setup({readyTimeout: 3000});
  q.enqueue({n: 1, pseudo: 'a'}); q.markReady(1);
  q.enqueue({n: 2, pseudo: 'b'});          // inscrit, mais pas prêt
  q.tick(); advance(RYTHMES.normal.approche + RYTHMES.normal.peinture + RYTHMES.normal.pose + RYTHMES.normal.effacement + 0.1);
  assert.equal(q.current, null, 'n°2 vient d’arriver en tête : on attend encore sa préparation');
  q.markReady(2, {hasPortrait: true}); q.tick();
  assert.equal(q.current.item.n, 2); assert.equal(q.current.item.secours, undefined);
});

test('le rythme s’accélère avec la longueur de la file', () => {
  assert.equal(rythmeFor(0), 'normal'); assert.equal(rythmeFor(4), 'soutenu'); assert.equal(rythmeFor(11), 'rush'); assert.equal(rythmeFor(50, 'test'), 'test');
  const {q} = setup({rythme: null});
  for (let n = 1; n <= 15; n++) {q.enqueue({n, pseudo: `p${n}`}); q.markReady(n);}
  q.tick(); assert.equal(q.current.rythme, 'rush');
  assert.ok(totalOf(RYTHMES.rush) < totalOf(RYTHMES.soutenu) && totalOf(RYTHMES.soutenu) < totalOf(RYTHMES.normal));
});

test('pause : le temps est gelé, la reprise continue exactement où on en était', () => {
  const {q, advance} = setup();
  q.enqueue({n: 1, pseudo: 'a'}); q.markReady(1); q.tick();
  advance(N.approche + 1);
  const before = q.phaseOf();
  q.pause(); advance(30); const during = q.phaseOf();
  assert.equal(during.phase, before.phase); assert.ok(Math.abs(during.elapsed - before.elapsed) < 0.06);
  q.resume(); advance(0.5);
  assert.ok(Math.abs(q.phaseOf().elapsed - (before.elapsed + 0.5)) < 0.06);
});

test('effacement immédiat (bouton panique) depuis la peinture, y compris en pause', () => {
  const {q, events, advance} = setup();
  q.enqueue({n: 1, pseudo: 'a'}); q.markReady(1); q.tick(); advance(N.approche + 1);
  q.eraseNow(); assert.equal(q.phaseOf().phase, 'effacement'); assert.ok(q.phaseOf().progress < 0.01);
  assert.equal(q.current.item.retire, true, 'effacé par la régie : ne va pas sur la corde');
  assert.ok(events.some((e) => e.type === 'phase' && e.phase === 'effacement'));
  advance(N.effacement + 0.05); assert.equal(q.current, null);
  q.enqueue({n: 2, pseudo: 'b'}); q.markReady(2); q.tick(); advance(N.approche + 0.5);
  q.pause(); q.eraseNow(); assert.equal(q.phaseOf().phase, 'effacement');
  advance(10); assert.equal(q.phaseOf().phase, 'effacement', 'gelé pendant la pause');
  q.resume(); advance(N.effacement + 0.05); assert.equal(q.current, null);
});

test('passer, retirer, doublons, historique borné', () => {
  const {q} = setup({recentMax: 3});
  assert.equal(q.enqueue({n: 1, pseudo: 'a'}), true);
  assert.equal(q.enqueue({n: 1, pseudo: 'a'}), false, 'doublon refusé');
  for (let n = 2; n <= 6; n++) q.enqueue({n, pseudo: `p${n}`});
  for (let n = 1; n <= 6; n++) q.markReady(n);
  q.tick(); assert.equal(q.current.item.n, 1);
  assert.equal(q.enqueue({n: 1, pseudo: 'a'}), false, 'déjà en cours');
  q.remove(3); assert.deepEqual(q.waiting.map((w) => w.n), [2, 4, 5, 6]);
  for (let i = 0; i < 4; i++) {q.skip(); q.tick();}
  assert.equal(q.current.item.n, 6);
  assert.deepEqual(q.recent.map((r) => r.n), [2, 4, 5], 'historique limité aux 3 derniers');
  q.remove(6); assert.equal(q.phaseOf().phase, 'effacement', 'retirer la personne en cours efface le mur');
});

test('propriété : 40 graines × 2000 opérations aléatoires — invariants toujours vrais', () => {
  for (let seed = 1; seed <= 40; seed++) {
    let s = seed;
    const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    const done = [];
    let t = 0;
    const q = new LiveQueue({now: () => t, rythme: null, readyTimeout: 4000, onEvent: (type, d) => type === 'done' && done.push(d.item.n)});
    const enq = [], removed = new Set();
    let nextN = 1;
    for (let step = 0; step < 2000; step++) {
      const r = rnd();
      if (r < 0.25) {const n = nextN++; q.enqueue({n, pseudo: `p${n}`}); enq.push(n);}
      else if (r < 0.45) {const w = q.waiting[Math.floor(rnd() * q.waiting.length)]; if (w) q.markReady(w.n, {hasPortrait: rnd() < 0.5});}
      else if (r < 0.48) q.pause();
      else if (r < 0.53) q.resume();
      else if (r < 0.55) q.skip();
      else if (r < 0.57) q.eraseNow();
      else if (r < 0.59 && enq.length) {const n = enq[Math.floor(rnd() * enq.length)]; if (!done.includes(n)) {q.remove(n); removed.add(n);}}
      t += Math.floor(rnd() * 900);
      q.tick();
      const ph = q.phaseOf();
      if (ph) assert.ok(ph.progress >= 0 && ph.progress <= 1, `progression hors bornes (graine ${seed})`);
      assert.ok(!q.current || !q.waiting.some((w) => w.n === q.current.item.n), 'jamais en cours ET en file');
    }
    q.resume();
    for (let i = 0; i < 20000 && (q.current || q.waiting.length); i++) {t += 500; q.tick();}
    assert.equal(new Set(done).size, done.length, `personne n’est peint deux fois (graine ${seed})`);
    const expected = enq.filter((n) => !removed.has(n) || done.includes(n));
    assert.deepEqual(done.filter((n) => !removed.has(n)), expected.filter((n) => !removed.has(n)), `ordre d’arrivée respecté (graine ${seed})`);
    assert.equal(q.waiting.length, 0); assert.equal(q.current, null);
  }
});
