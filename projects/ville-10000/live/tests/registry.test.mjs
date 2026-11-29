import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {Registry} from '../core/registry.mjs';

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'reg-')), 'residents.json');

test('ajouts et modifications visibles après rechargement, même sans instantané (plantage avant écriture)', () => {
  const f = tmp();
  const a = new Registry(f, {debounceMs: 60_000});   // l'instantané ne sera jamais écrit avant le « plantage »
  a.add({n: 1, pseudo: 'a'}); a.add({n: 2, pseudo: 'b', _avatarUrl: 'https://x'});
  a.set(2, {peint: true, look: {tenue: '#ffffff'}}, ['_avatarUrl']);
  clearTimeout(a.timer);                              // le processus « meurt » ici
  assert.equal(fs.existsSync(f), false);
  const b = new Registry(f);
  assert.deepEqual(b.residents.map((r) => r.n), [1, 2]);
  assert.equal(b.find((r) => r.n === 2).peint, true);
  assert.equal('_avatarUrl' in b.find((r) => r.n === 2), false);
  assert.equal(fs.existsSync(`${f}.journal`), false, 'journal intégré dans l’instantané puis vidé');
  assert.equal(b.nextN(), 3);
});

test('dernière ligne du journal coupée par le plantage : ignorée, le reste est récupéré', () => {
  const f = tmp();
  fs.writeFileSync(`${f}.journal`, JSON.stringify({op: 'add', r: {n: 1, pseudo: 'a'}}) + '\n' + '{"op":"add","r":{"n":2,"pse');
  const r = new Registry(f);
  assert.deepEqual(r.residents.map((x) => x.n), [1]);
});

test('rejeu idempotent (plantage entre l’écriture de l’instantané et la purge du journal)', () => {
  const f = tmp();
  const a = new Registry(f); a.add({n: 1, pseudo: 'a'}); a.set(1, {peint: true}); a.flush();
  fs.writeFileSync(`${f}.journal`, [JSON.stringify({op: 'add', r: {n: 1, pseudo: 'a'}}), JSON.stringify({op: 'set', n: 1, patch: {peint: true}})].join('\n') + '\n');
  const b = new Registry(f);
  assert.equal(b.residents.length, 1); assert.equal(b.residents[0].peint, true);
});

test('instantané illisible : mis de côté (jamais écrasé), le journal reste rejoué', () => {
  const f = tmp();
  fs.writeFileSync(f, '{"goal":10000,"residents":[{"n":1');
  fs.writeFileSync(`${f}.journal`, JSON.stringify({op: 'add', r: {n: 7, pseudo: 'z'}}) + '\n');
  const r = new Registry(f);
  const bak = fs.readdirSync(path.dirname(f)).filter((x) => x.includes('illisible'));
  assert.equal(bak.length, 1);
  assert.equal(fs.readFileSync(path.join(path.dirname(f), bak[0]), 'utf8'), '{"goal":10000,"residents":[{"n":1');
  assert.deepEqual(r.residents.map((x) => x.n), [7]);
});

test('écriture atomique : l’instantané est toujours un JSON valide', () => {
  const f = tmp();
  const r = new Registry(f, {debounceMs: 0});
  for (let i = 1; i <= 300; i++) {r.add({n: i, pseudo: `p${i}`}); if (i % 7 === 0) r.flush(); if (fs.existsSync(f)) JSON.parse(fs.readFileSync(f, 'utf8'));}
  r.flush();
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).residents.length, 300);
});
