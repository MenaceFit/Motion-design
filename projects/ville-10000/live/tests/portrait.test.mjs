import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';
import {makePortrait, fetchImage, lookColors, SIZE} from '../core/portrait.mjs';
import {startAvatarServer, FIX} from './helpers.mjs';

let av;
before(async () => {av = await startAvatarServer();});
after(async () => {await av.close();});

const isPng512 = async (png) => {const m = await sharp(png).metadata(); return m.format === 'png' && m.width === SIZE && m.height === SIZE;};

test('vraies photos (jpg, webp, selfie) -> portrait 512×512, 7 couleurs, < 1,5 s', async () => {
  const photos = fs.readdirSync(FIX).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)); // LICENCES.md vit dans le même dossier
  assert.ok(photos.length >= 4);
  for (const f of photos) {
    const r = await makePortrait(fs.readFileSync(path.join(FIX, f)));
    assert.equal(r.secours, null, `${f} : ${r.secours}`);
    assert.ok(await isPng512(r.png), `${f} : PNG 512`);
    assert.equal(r.palette.length, 7);
    assert.ok(r.palette.every((h) => /^#[0-9a-f]{6}$/.test(h)));
    assert.ok(r.ms < 1500, `${f} : ${r.ms} ms`);
  }
});

test('déterministe : même photo -> même portrait (octet pour octet)', async () => {
  const b = fs.readFileSync(path.join(FIX, 'selfie.jpg'));
  const [a, c] = [await makePortrait(b), await makePortrait(b)];
  assert.ok(a.png.equals(c.png));
});

test('entrées problématiques -> secours (monogramme), jamais d’exception', async () => {
  const cases = {
    vide: Buffer.alloc(0),
    texte: Buffer.from('ceci n est pas une image'),
    gzip: zlib.gzipSync(Buffer.from('xx')),
    html: Buffer.from('<html><body>login</body></html>'),
    tronque: fs.readFileSync(path.join(FIX, 'selfie.jpg')).subarray(0, 1500),
    minuscule: await sharp({create: {width: 8, height: 8, channels: 3, background: '#e0493a'}}).png().toBuffer(),
  };
  for (const [k, b] of Object.entries(cases)) {
    const r = await makePortrait(b);
    assert.equal(r.png, null, k); assert.ok(typeof r.secours === 'string' && r.secours.length > 3, `${k} : raison`);
  }
  assert.equal((await makePortrait(null)).secours, 'pas de photo');
});

test('bombe de décompression : en-tête PNG 40 000×40 000 refusé sans tout décoder', async () => {
  const chunk = (type, data) => {const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]);};
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(40000, 0); ihdr.writeUInt32BE(40000, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc(1000))), chunk('IEND', Buffer.alloc(0))]);
  const t0 = Date.now(); const r = await makePortrait(png);
  assert.equal(r.png, null); assert.equal(r.secours, 'image trop grande'); assert.ok(Date.now() - t0 < 2000);
});

test('avatar par défaut TikTok (silhouette grise) -> monogramme plutôt qu’un portrait gris', async () => {
  const {buf} = await fetchImage(av.url('/gray'));
  assert.equal((await makePortrait(buf)).secours, 'avatar par défaut');
});

test('formats : PNG transparent, GIF, très grande image (6000×6000)', async () => {
  for (const p of ['/transparent', '/gif', '/huge']) {
    const {buf, raison} = await fetchImage(av.url(p), {timeoutMs: 10000});
    assert.equal(raison, null, p);
    const r = await makePortrait(buf);
    assert.equal(r.secours, null, `${p} : ${r.secours}`); assert.ok(await isPng512(r.png));
  }
});

test('téléchargement : chaque panne réseau donne une raison claire, dans le délai', async () => {
  const cases = [
    ['/ok/selfie.jpg', null], ['/redirect', null], ['/404', 'photo introuvable (HTTP 404)'], ['/500', 'photo introuvable (HTTP 500)'],
    ['/html', 'pas une image (text/html)'], ['/hugeheader', 'photo trop lourde'], ['/stream-bomb', 'photo trop lourde'], ['/slow', 'photo trop lente'],
  ];
  for (const [p, want] of cases) {
    const t0 = Date.now();
    const r = await fetchImage(av.url(p), {timeoutMs: 1500});
    assert.equal(r.raison, want, p);
    assert.equal(!!r.buf, want === null, p);
    assert.ok(Date.now() - t0 < 4000, `${p} : ${Date.now() - t0} ms`);
  }
  assert.equal((await fetchImage(null)).raison, 'pas de photo');
  assert.equal((await fetchImage('file:///etc/passwd')).raison, 'pas de photo', 'seuls http(s) sont acceptés');
  assert.match((await fetchImage('http://127.0.0.1:1/x.jpg', {timeoutMs: 1500})).raison, /téléchargement impossible/);
});

test('couleurs du personnage tirées de la palette (2 couleurs distinctes et saturées)', async () => {
  const r = await makePortrait(fs.readFileSync(path.join(FIX, 'astronaute.jpg')));
  const [a, b] = lookColors(r.palette);
  assert.match(a, /^#[0-9a-f]{6}$/); assert.match(b, /^#[0-9a-f]{6}$/); assert.notEqual(a, b);
  assert.deepEqual(lookColors([]), []);
});

test('performance : 15 portraits d’affilée, moyenne < 500 ms', async () => {
  const b = fs.readFileSync(path.join(FIX, 'chat.webp'));
  const t0 = Date.now();
  for (let i = 0; i < 15; i++) await makePortrait(b);
  const avg = (Date.now() - t0) / 15;
  assert.ok(avg < 500, `${avg} ms`);
});
