// Objectif du live : abonnés uniques, une célébration par palier, objectif réglable depuis la régie.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LiveSession} from '../core/session.mjs';

test('un compte qui se désabonne puis se réabonne ne compte qu’une fois', () => {
  const s = new LiveSession({objectif: 3});
  assert.equal(s.follow('a'), null); assert.equal(s.follow('a'), null); assert.equal(s.follow('b'), null);
  assert.equal(s.abonnes, 2);
  s.follow(null); s.follow(null); // sans identifiant (ajout manuel) : toujours compté
  assert.equal(s.abonnes, 4);
});

test('objectif atteint : une seule célébration, puis palier suivant (20 -> 40 -> 60)', () => {
  const s = new LiveSession({objectif: 20});
  const fetes = [];
  for (let i = 1; i <= 61; i++) {const g = s.follow(`u${i}`); if (g) fetes.push([i, g.atteint, g.prochain]);}
  assert.deepEqual(fetes, [[20, 20, 40], [40, 40, 60], [60, 60, 80]]);
  assert.deepEqual(s.snapshot().base, 60);
  assert.equal(s.snapshot().atteints, 3);
});

test('palier personnalisé ; objectif jamais déjà dépassé', () => {
  const s = new LiveSession({objectif: 2, palier: 5});
  s.follow('a');
  assert.deepEqual(s.follow('b'), {atteint: 2, prochain: 7, abonnes: 2});
  assert.equal(s.setObjectif(1), true);
  assert.equal(s.objectif, 3, 'baissé sous le nombre actuel : remonté juste au-dessus (pas de fausse fête)');
  assert.equal(s.setObjectif('abc'), false); assert.equal(s.setObjectif(0), false); assert.equal(s.setObjectif(20000), false);
  assert.equal(s.setObjectif(30), true); assert.equal(s.objectif, 30);
});

test('spectateurs et bilan chiffré sans données personnelles', () => {
  let t = 1_000_000;
  const s = new LiveSession({objectif: 5, now: () => t});
  s.viewers(12); s.viewers(40); s.viewers(-1); s.viewers('x'); s.viewers(25);
  for (let i = 0; i < 6; i++) s.follow(`id${i}`);
  s.peints = 4;
  t += 45 * 60000;
  const b = s.bilan();
  assert.deepEqual({...b, debut: 0, fin: 0}, {debut: 0, fin: 0, dureeMin: 45, abonnesPendantLeLive: 6, peints: 4, objectifDeDepart: 5, objectifsAtteints: [5], spectateursMax: 40, likes: 0, objectifsLikesAtteints: []});
  assert.equal(s.snapshot().spectateurs, 25);
  assert.ok(!JSON.stringify(b).includes('id0'), 'aucun identifiant dans le bilan');
});

test('objectif de likes : la barre se remplit, une fête par palier (500 -> 1000 -> 1500), réglable, valeurs folles ignorées', () => {
  const s = new LiveSession({objectifLikes: 500});
  assert.equal(s.like(200), null); assert.equal(s.like(-5), null); assert.equal(s.like('x'), null);
  assert.deepEqual(s.like(300), {atteint: 500, prochain: 1000, likes: 500});
  assert.deepEqual(s.like(1200), {atteint: 1000, prochain: 2000, likes: 1700}, 'grosse rafale : un seul palier fêté, objectif jamais déjà dépassé');
  assert.deepEqual(s.snapshot().likesBase, 1000);
  assert.equal(s.setObjectifLikes(5), false);
  assert.equal(s.setObjectifLikes(100), true); assert.equal(s.likesObjectif, 1701, 'jamais en dessous du nombre atteint');
  assert.equal(s.setObjectifLikes(5000), true); assert.equal(s.likesObjectif, 5000);
  assert.deepEqual(s.bilan().objectifsLikesAtteints, [500, 1000]);
});

test('régie : changer l’objectif garde des paliers réguliers (pas de saut 500 -> 1500 -> 3000)', () => {
  const s = new LiveSession({objectifLikes: 500, objectif: 20});
  s.like(600);                       // feu à 500, prochain 1000
  assert.ok(s.setObjectifLikes(1500)); // écart depuis 500 : 1000
  assert.equal(s.like(900).atteint, 1500);
  assert.equal(s.likesObjectif, 2500);
  for (let i = 0; i < 20; i++) s.follow(`id${i}`);   // objectif 20 atteint -> 40
  assert.ok(s.setObjectif(45));      // écart depuis 20 : 25
  for (let i = 20; i < 45; i++) s.follow(`id${i}`);
  assert.equal(s.objectif, 70);
});
