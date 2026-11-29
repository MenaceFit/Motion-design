// Contrat avec la bibliothèque TikTok : de VRAIES trames binaires (protobuf v3 + gzip, comme celles que TikTok envoie)
// passent par le VRAI décodeur et le VRAI routage d'événements de tiktok-live-connector, puis par notre adaptateur.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import zlib from 'node:zlib';
import {ControlEvent} from 'tiktok-live-connector';
import {replaySource, connectTikTok} from '../sources/tiktok.mjs';
import * as F from './tiktok-frames.mjs';

function recorder() {
  const ev = [];
  return {ev, h: {
    follow: (u) => ev.push(['follow', u]), chatCommand: (u, c) => ev.push(['moi', u, c]), like: (n) => ev.push(['like', n]),
    gift: (p, c) => ev.push(['gift', p, c]), status: (ok, msg) => ev.push(['status', ok, msg]), error: (m) => ev.push(['error', m]),
  }};
}
const lea = F.tiktokUser({id: 7123, nickname: 'Léa 🌸', displayId: 'lea_92', avatar: 'https://p16-sign.tiktokcdn.com/lea.webp'});

test('abonnement : pseudo, identifiant, photo de profil extraits du protocole v3', async () => {
  const {ev, h} = recorder();
  const n = await replaySource(h).feed(F.frame(F.follow(lea)));
  assert.equal(n, 1);
  assert.deepEqual(ev, [['follow', {tiktokId: '7123', uniqueId: 'lea_92', nickname: 'Léa 🌸', avatarUrl: 'https://p16-sign.tiktokcdn.com/lea.webp'}]]);
});

test('chat : seule la commande !moi fait entrer dans la file', async () => {
  const {ev, h} = recorder();
  await replaySource(h).feed(F.frame(F.chat(lea, 'salut tout le monde'), F.chat(lea, '!moi DJ violet'), F.chat(lea, 'trop bien !moi')));
  assert.equal(ev.length, 1);
  assert.equal(ev[0][0], 'moi'); assert.deepEqual(ev[0][2], {cmd: 'moi', texte: 'DJ violet'});
});

test('partage ≠ abonnement ; likes cumulés ; série de cadeaux comptée une seule fois', async () => {
  const {ev, h} = recorder();
  await replaySource(h).feed(F.frame(F.share(lea), F.like(lea, 15), F.like(lea, 3),
    F.gift(lea, {streakable: true, repeatEnd: 0, repeatCount: 1}), F.gift(lea, {streakable: true, repeatEnd: 0, repeatCount: 2}),
    F.gift(lea, {streakable: true, repeatEnd: 1, repeatCount: 3}), F.gift(lea, {streakable: false, repeatCount: 1})));
  assert.deepEqual(ev, [['like', 15], ['like', 3], ['gift', 'Léa 🌸', 3], ['gift', 'Léa 🌸', 1]]);
});

test('trame de 200 événements : tous reçus, dans l’ordre', async () => {
  const {ev, h} = recorder();
  const users = Array.from({length: 200}, (_, i) => F.tiktokUser({id: 1000 + i, nickname: `fan${i}`, displayId: `fan${i}`}));
  await replaySource(h).feed(F.frame(...users.map(F.follow)));
  assert.equal(ev.length, 200);
  assert.deepEqual(ev.map((e) => e[1].nickname), users.map((u) => u.nickname));
});

test('trames corrompues : erreur propre, aucun événement fantôme, la source continue de fonctionner', async () => {
  const {ev, h} = recorder();
  const src = replaySource(h);
  for (const bad of [Buffer.from('n importe quoi'), zlib.gzipSync(Buffer.from('xx')), Buffer.alloc(0), F.frame(F.follow(lea)).subarray(0, 20)]) {
    try {await src.feed(bad);} catch {/* attendu */}
  }
  assert.equal(ev.filter((e) => e[0] === 'follow').length, 0);
  await src.feed(F.frame(F.follow(lea)));
  assert.equal(ev.filter((e) => e[0] === 'follow').length, 1, 'toujours opérationnelle après des trames illisibles');
});

class FakeConnection extends EventEmitter {
  static plan = []; static instances = [];
  constructor(user, opts) {super(); this.user = user; this.opts = opts; FakeConnection.instances.push(this); this.calls = 0;}
  async connect() {this.calls++; const r = FakeConnection.plan.shift(); if (r instanceof Error) throw r; return {roomId: '123'};}
  disconnect() {this.disconnected = true;}
}

test('reconnexion : attente 5 s, 10 s, 20 s… plafonnée à 60 s, remise à zéro après succès', async () => {
  FakeConnection.plan = [new Error('offline'), new Error('offline'), new Error('offline'), {ok: 1}];
  const {ev, h} = recorder();
  const delays = [];
  const pending = [];
  const schedule = (fn, ms) => {delays.push(ms); pending.push(fn); return 0;};
  const c = connectTikTok('mon_compte', h, {Connection: FakeConnection, schedule, signApiKey: 'cle'});
  const flush = () => new Promise((r) => setImmediate(r));
  await flush();
  while (pending.length) {pending.shift()(); await flush();}
  assert.deepEqual(delays, [5000, 10000, 20000]);
  assert.equal(ev.filter((e) => e[0] === 'status' && e[1] === true).length, 1);
  assert.equal(c.conn.opts.signApiKey, 'cle');
  // déconnexion -> nouvel essai ; le délai est revenu à 5 s
  FakeConnection.plan = [{ok: 1}];
  c.conn.emit(ControlEvent.DISCONNECTED);
  assert.equal(delays.at(-1), 5000);
  c.conn.emit(ControlEvent.DISCONNECTED); // pas de double planification
  assert.equal(delays.length, 4);
  pending.shift()(); await flush();
  c.stop(); assert.ok(c.conn.disconnected);
  c.conn.emit(ControlEvent.DISCONNECTED);
  assert.equal(delays.length, 4, 'plus de reconnexion après stop()');
});

test('plafond de 60 s entre deux essais', async () => {
  FakeConnection.plan = Array(10).fill(new Error('offline'));
  const delays = []; const pending = [];
  connectTikTok('x', recorder().h, {Connection: FakeConnection, schedule: (fn, ms) => {delays.push(ms); pending.push(fn);}});
  const flush = () => new Promise((r) => setImmediate(r));
  await flush();
  for (let i = 0; i < 8; i++) {pending.shift()(); await flush();}
  assert.deepEqual(delays.slice(0, 7), [5000, 10000, 20000, 40000, 60000, 60000, 60000]);
});
