// Vote du chat (couleur de l'atelier) : machine pure, horloge injectée.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vote, COULEURS} from '../core/vote.mjs';

test('vote : mots entiers, accents/majuscules indifférents, une voix par compte (la dernière), ambigu ignoré', () => {
  let t = 0; const v = new Vote({now: () => t, random: () => 0});
  const s = v.start(45000);
  const [a, b] = s.options.map((o) => o.mot);
  assert.notEqual(a, b);
  assert.equal(v.vote('u1', a.toLowerCase()), a);
  assert.equal(v.vote('u2', `je vote ${b} !!`), b);
  assert.equal(v.vote('u3', `${a} ou ${b}`), null, 'ambigu');
  assert.equal(v.vote('u4', `${a}XYZ`), null, 'pas un mot entier');
  assert.equal(v.vote('u2', a), a, 'change d’avis : la dernière voix compte');
  assert.deepEqual(v.compte(), {[a]: 2, [b]: 0});
  assert.equal(v.tick(), null, 'pas encore fini');
  t = 45000;
  assert.equal(v.vote('u5', b), null, 'trop tard');
  const r = v.tick();
  assert.equal(r.gagnant.mot, a); assert.equal(r.total, 2);
  assert.equal(v.tick(), null, 'résultat donné une seule fois');
  assert.equal(v.snapshot(), null);
});

test('vote sans participant : pas de gagnant ; la couleur actuelle est exclue du vote suivant', () => {
  let t = 0; const v = new Vote({now: () => t});
  for (let i = 0; i < 30; i++) {const s = v.start(1000, 'ROUGE'); assert.ok(s.options.every((o) => o.mot !== 'ROUGE')); t += 2000; v.tick();}
  v.start(1000); t += 5000;
  assert.equal(v.tick().gagnant, null);
  assert.equal(COULEURS.length, 6);
  assert.equal(new Vote().vote('x', 'ROUGE'), null, 'aucun vote en cours');
});
