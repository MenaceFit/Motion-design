// Tests de comments-ingest (aucune écriture disque). Usage : node scripts/test-ingest.mjs
import assert from 'node:assert/strict';
import {ingest, cleanPseudo, moderate, detect} from '../shared/ingest.mjs';
import {generateCity} from '../shared/city.mjs';

const C = (pseudo, texte, min) => ({pseudo, texte, date: `2026-11-29T10:${String(min).padStart(2, '0')}:00Z`});
const comments = [
  C('lucas_92', 'lucas_92 boulanger', 12), C('@Mïa.Rose🌸', 'Mïa.Rose DJ en violet', 13), C('LUCAS.92', 'moi aussi', 14),
  C('c0nnard_du_93', 'lol', 15), C('député_jean', 'député_jean pompier rouge', 16), C('unpseudovraimenttroplongpourlaville', 'x', 17),
  C('🔥🔥', '🔥🔥', 18), C('www.spam.com', 'promo', 19), C('nina', 'nina, infirmière, bleu ciel stp', 11), C('violette', 'violette', 20),
];
const {registry, added, rejected} = ingest(comments, null, {episode: 2});
const by = Object.fromEntries(added.map((r) => [r.pseudo, r]));
assert.equal(by['nina'].n, 1); assert.equal(by['nina'].metier, 'infirmier'); assert.equal(by['nina'].couleurNom, 'bleu ciel');
assert.equal(by['lucas_92'].metier, 'boulanger');
assert.equal(by['Mïa.Rose'].metier, 'dj'); assert.equal(by['Mïa.Rose'].couleurNom, 'violet');
assert.equal(by['député_jean'].metier, 'pompier');
assert.ok(by['unpseudovraimen…']);
assert.equal(by['violette'].couleur, null);
assert.equal(added.length, 6); assert.equal(rejected.length, 4);
assert.ok(rejected.find((r) => r.pseudo === 'LUCAS.92').reason.startsWith('doublon'));
assert.ok(rejected.find((r) => r.pseudo === 'c0nnard_du_93').reason.includes('insultant'));
// idempotence + numéros stables
const again = ingest(comments, registry, {episode: 3});
assert.equal(again.added.length, 0);
const more = ingest([C('zoé', 'zoé jardinière', 59)], registry, {episode: 3});
assert.equal(more.added[0].n, 7); assert.equal(more.added[0].episode, 3); assert.equal(more.added[0].metier, 'jardinier');
// modération sans faux positif classique
for (const ok of ['Constance', 'député', 'Scunthorpe', 'Violette', 'Pascal']) assert.equal(moderate(ok), null, ok);
for (const ko of ['p.u.t.e', 'S4L0PE', 'fdp_du_75', 'ENCULÉ']) assert.notEqual(moderate(ko), null, ko);
assert.equal(cleanPseudo('  @@léa​_  ').display, 'léa');
assert.equal(detect('je veux être policier en bleu marine', 'x').couleurNom, 'bleu marine');
// ville : déterminisme et croissance sans déplacement
const a = generateCity(0), b = generateCity(500);
assert.deepEqual(a.lots.slice(0, 36).map((l) => [l.x, l.z]), b.lots.slice(0, 36).map((l) => [l.x, l.z]));
assert.ok(b.capacity >= 508);
console.log('✓ comments-ingest + city-engine : tous les tests passent');
