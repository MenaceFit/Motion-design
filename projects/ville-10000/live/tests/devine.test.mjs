// Mini-jeu « Devine le dessin » : réponses reconnues, points, masque, manches, et chaque mot a bien son dessin.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {Devine, MOTS, verifier, normaliser} from '../core/devine.mjs';
import {ROOT} from './helpers.mjs';

const P = MOTS.find((m) => m.mot === 'PARAPLUIE'), BB = MOTS.find((m) => m.mot === 'BIG BEN'), BUS = MOTS.find((m) => m.mot === 'BUS');

test('réponses : accents, majuscules, phrase, pluriel, petite faute, variantes ; « chauffe » ; faux amis refusés', () => {
  for (const ok of ['parapluie', 'PARAPLUIE !!', "c'est un parapluie", 'Parapluies', 'paraplui', 'parapluje', 'umbrella']) assert.equal(verifier(ok, P), 'gagne', ok);
  for (const ok of ['big ben', 'bigben', 'Big-Ben', 'une horloge']) assert.equal(verifier(ok, BB), 'gagne', ok);
  for (const ok of ['bus', 'un autobus', 'BUS ROUGE']) assert.equal(verifier(ok, BUS), 'gagne', ok);
  assert.equal(verifier('parapl', P), 'proche');
  for (const no of ['salut', 'moi', 'parasol', 'abus', 'bonus', 'busy', '']) assert.notEqual(verifier(no, no === 'parasol' ? P : BUS), 'gagne', no);
  assert.equal(normaliser('Crème glacée'), 'CREME GLACEE');
  assert.equal(verifier('une crème glacée', MOTS.find((m) => m.mot === 'GLACE')), 'gagne');
});

test('manche : premier qui trouve gagne (3/2/1 points selon la rapidité), une seule fois ; masque sans le mot ; fin, pause, manche suivante', () => {
  let t = 0; const g = new Devine({now: () => t, random: () => 0, dureeMs: 30000, pauseMs: 5000, mots: [P, BUS]});
  const s = g.start();
  assert.equal(s.manche.d, 'd01'); assert.equal(s.manche.mot, null, 'le mot n’est jamais envoyé pendant la manche');
  assert.equal(s.manche.masque, '_________');
  assert.equal(JSON.stringify(s).includes('PARAPLUIE'), false);
  t = 15000; assert.equal(g.masque().replace(/_/g, '').length, 1, '1 lettre dévoilée à 50 %');
  assert.equal(g.propose('lea', 'parasol'), null);
  assert.deepEqual(g.propose('lea', 'parapl'), {proche: true});
  t = 16000;
  const r = g.propose('max', 'Parapluie !');
  assert.deepEqual(r, {gagne: true, pseudo: 'max', points: 2, mot: 'PARAPLUIE', total: 2});
  assert.equal(g.propose('lea', 'parapluie'), null, 'déjà trouvé');
  assert.equal(g.snapshot().manche.mot, 'PARAPLUIE'); assert.equal(g.snapshot().manche.gagnant.pseudo, 'max');
  t = 21000; assert.deepEqual(g.tick(), {type: 'termine'}); assert.equal(g.snapshot().manche, null);
  const s2 = g.start(); assert.equal(s2.manche.d, 'd03', 'jamais le même mot deux fois de suite');
  t = 21500; assert.equal(g.propose('lea', 'bus').points, 3, 'trouvé tout de suite : 3 points');
  assert.deepEqual(g.top(), [{pseudo: 'lea', points: 3}, {pseudo: 'max', points: 2}]);
  t = 30000; g.tick(); g.start(); t = 61000;
  assert.deepEqual(g.tick(), {type: 'perdu', mot: g.manche.e.mot});
  t = 66500; assert.deepEqual(g.tick(), {type: 'termine'});
  assert.equal(g.snapshot().manches, 3);
});

test('chaque mot a son dessin dans la scène, et chaque dessin a son mot', () => {
  const src = fs.readFileSync(path.join(ROOT, 'live/scene/londres/dessins.ts'), 'utf8');
  const ids = [...src.matchAll(/^\s*(d\d\d):\s*\[/gm)].map((m) => m[1]);
  assert.deepEqual([...ids].sort(), MOTS.map((m) => m.d).sort());
  assert.equal(new Set(MOTS.map((m) => m.d)).size, MOTS.length);
  assert.ok(!/PARAPLUIE|COURONNE|ESCARGOT/i.test(src.replace(/\/\/.*$/gm, '')), 'les mots ne sont pas dans le code de la scène (hors commentaires)');
});
