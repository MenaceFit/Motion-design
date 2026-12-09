// « La Tour des 10 000 » : briques, une par personne et par live, dorée pour un abonné, grue des likes, repères,
// sauvegarde d'un live à l'autre.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Tour, ETAGE_M, REPERES} from '../core/tour.mjs';

test('briques : une par personne et par live ; un abonnement rend sa brique dorée ; un nouvel abonné pose une brique dorée', () => {
  const t = new Tour();
  assert.equal(t.ajouter({pseudo: 'Maya', id: 'u1'}).bloc.n, 1);
  assert.equal(t.ajouter({pseudo: 'Maya', id: 'u1'}).deja, true, 'pas de spam : une brique par live');
  const d = t.ajouter({pseudo: 'Maya', id: 'u1', type: 'abonne'});
  assert.equal(d.dore, true); assert.equal(t.blocs[0].type, 'abonne'); assert.equal(t.blocs.length, 1);
  const f = t.ajouter({pseudo: 'Flexx', id: 'u2', type: 'abonne'});
  assert.equal(f.bloc.type, 'abonne'); assert.equal(t.hauteur, 2 * ETAGE_M);
  const s = t.snapshot();
  assert.deepEqual([s.total, s.posesCeLive, s.abonnesCeLive, s.batisseurs], [2, 2, 2, 2]);
});

test('grue des likes : un étage bonus tous les 300 likes, rafales comprises ; repères de hauteur franchis une fois', () => {
  const t = new Tour({palierLikes: 300});
  assert.deepEqual(t.like(299), []);
  assert.equal(t.like(1).length, 1);
  assert.equal(t.like(650).length, 2, '950 likes : 3 étages en tout');
  assert.equal(t.blocs.filter((b) => b.type === 'bonus').length, 3);
  assert.equal(t.snapshot().likes, 50);
  assert.ok(t.like(1e9).length <= 5, 'rafale énorme bornée');
  const u = new Tour(); const vus = [];
  for (let i = 0; i < 40; i++) {const r = u.ajouter({pseudo: `p${i}`, id: i}); if (r.repere) vus.push([r.bloc.n, r.repere.nom]);}
  assert.deepEqual(vus, [[22, 'Tower Bridge'], [32, 'Big Ben']]);
  assert.equal(u.snapshot().prochain.nom, 'le London Eye');
  assert.equal(REPERES.at(-1).m / ETAGE_M, 10000, '10 000 briques = la stratosphère');
});

test('sauvegarde : la tour continue au live suivant (on peut reposer sa brique), fichier abîmé mis de côté', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'tour é ')), f = path.join(d, 'tour.json');
  const a = new Tour({fichier: f});
  a.ajouter({pseudo: 'Maya', id: 'u1'}); a.ajouter({pseudo: 'Luna', id: 'u2', type: 'abonne'});
  assert.equal(a.save(), true); assert.equal(a.save(), false, 'rien à écrire');
  const b = new Tour({fichier: f});
  assert.equal(b.snapshot().total, 2); assert.equal(b.lives, 2);
  assert.equal(b.ajouter({pseudo: 'Maya', id: 'u1'}).bloc.n, 3, 'nouveau live : nouvelle brique');
  assert.equal(b.retirer(1), true); assert.deepEqual(b.blocs.map((x) => [x.n, x.pseudo]), [[1, 'Luna'], [2, 'Maya']]);
  fs.writeFileSync(f, '{abîmé');
  const c = new Tour({fichier: f});
  assert.equal(c.snapshot().total, 0);
  assert.ok(fs.readdirSync(d).some((x) => x.includes('illisible')), 'copie de sécurité');
});
