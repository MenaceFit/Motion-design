import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';
import {makePortrait, fetchImage, versionsHD, lookColors, SIZE, ATLAS, blobRadius} from '../core/portrait.mjs';
import {startAvatarServer, FIX} from './helpers.mjs';

let av;
before(async () => {av = await startAvatarServer();});
after(async () => {await av.close();});

// atlas : moitié gauche = portrait en couleurs (alpha = médaillon), moitié droite = couches (croquis, encre, forme)
const isPng512 = async (png) => {const m = await sharp(png).metadata(); return m.format === 'png' && m.width === ATLAS.w && m.height === ATLAS.h && ATLAS.h === SIZE && m.channels === 4;};

test('vraies photos (jpg, webp, selfie) -> atlas 1024×512 (couleurs + couches), 12 couleurs, < 1,5 s', async () => {
  const photos = fs.readdirSync(FIX).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)); // LICENCES.md vit dans le même dossier
  assert.ok(photos.length >= 4);
  for (const f of photos) {
    const r = await makePortrait(fs.readFileSync(path.join(FIX, f)));
    assert.equal(r.secours, null, `${f} : ${r.secours}`);
    assert.ok(await isPng512(r.png), `${f} : PNG 512`);
    assert.equal(r.palette.length, 12);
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

test('couches du portrait : médaillon rond, croquis, encre, couleurs vives (pas un portrait terne)', async () => {
  const r = await makePortrait(fs.readFileSync(path.join(FIX, 'cafe.jpg')));
  const {data, info} = await sharp(r.png).raw().toBuffer({resolveWithObject: true});
  const px = (x, y) => {const i = (y * info.width + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]];};
  assert.equal(px(256, 256)[3], 255, 'centre du médaillon opaque');
  assert.equal(px(3, 3)[3], 0, 'coin transparent (médaillon rond)');
  assert.equal(px(256, Math.round(256 - blobRadius(-Math.PI / 2) - 20))[3], 0, 'au-delà du bord : transparent');
  let lines = 0, ink = 0, sat = 0, opaque = 0;
  for (let y = 0; y < SIZE; y += 2) for (let x = 0; x < SIZE; x += 2) {
    const [cr, cg, cb, ca] = px(x, y); const [lr, lg, lb] = px(SIZE + x, y);
    if (ca < 255) continue;
    opaque++; if (lr === 255) lines++; if (lg === 255) ink++;
    const mx = Math.max(cr, cg, cb), mn = Math.min(cr, cg, cb); if (mx > 60 && (mx - mn) / mx > 0.45) sat++;
  }
  assert.ok(lines / opaque > 0.02 && lines / opaque < 0.35, `croquis : ${(100 * lines / opaque).toFixed(1)} % de traits`);
  assert.ok(ink / opaque > 0.1 && ink / opaque < 0.7, `encre : ${(100 * ink / opaque).toFixed(1)} % de zones sombres`);
  assert.ok(sat / opaque > 0.25, `couleurs vives : ${(100 * sat / opaque).toFixed(1)} % de pixels saturés`);
  const b = px(SIZE + 256, 256)[2], edge = px(SIZE + 256, Math.round(256 - blobRadius(-Math.PI / 2)))[2];
  assert.ok(b > 200 && Math.abs(edge - 128) < 6, `forme : centre ${b}, bord ${edge} (≈128)`);
});

test('photo TikTok : la miniature 100 px est demandée en 720 px (adresse de repli conservée), rien hors du CDN de TikTok', async () => {
  const sig = '?x-expires=1&x-signature=abc%3D';
  assert.deepEqual(versionsHD(`https://p16-sign-va.tiktokcdn.com/tos-maliva-avt-0068/7310~c5_100x100.webp${sig}`)[0], `https://p16-sign-va.tiktokcdn.com/tos-maliva-avt-0068/7310~c5_720x720.webp${sig}`);
  assert.deepEqual(versionsHD(`https://p77-sign-va.tiktokcdn.com/tos-maliva-avt-0068/ab~tplv-tiktokx-cropcenter:100:100.jpeg${sig}`)[0], `https://p77-sign-va.tiktokcdn.com/tos-maliva-avt-0068/ab~tplv-tiktokx-cropcenter:720:720.jpeg${sig}`);
  assert.deepEqual(versionsHD('https://p16-sign.tiktokcdn-us.com/tos-useast5-avt-0068-tx/ab~c5_168x168.jpeg')[0], 'https://p16-sign.tiktokcdn-us.com/tos-useast5-avt-0068-tx/ab~c5_720x720.jpeg');
  for (const u of ['https://p16.tiktokcdn.com/img/ab~c5_720x720.jpeg', 'http://127.0.0.1:8000/face/100x100.png', 'https://exemple.fr/ab~c5_100x100.jpg', '', null]) assert.deepEqual(versionsHD(u), [], String(u));
  // grand format introuvable (hôte injoignable) : l'artiste ne lève pas, il peint un monogramme sans attendre des heures
  const {prepare} = await import('../core/artist.mjs');
  const t0 = Date.now();
  const r = await prepare({pseudo: 'Hd', avatarUrl: 'https://p16-sign.tiktokcdn.invalid/avt/ab~c5_100x100.jpeg'}, {inline: true, fetchTimeoutMs: 1500});
  assert.equal(r.peinture, null); assert.ok(r.secours); assert.ok(Date.now() - t0 < 6000, `${Date.now() - t0} ms`);
});

test('petite photo (100 px) : tableau 640 px lissé « peinture » (pas de pixels agrandis), grande photo : nette', async () => {
  const {prepare} = await import('../core/artist.mjs');
  const grand = fs.readFileSync(path.join(FIX, 'selfie.jpg'));
  const petit = await sharp(grand).resize(100, 100).jpeg().toBuffer();
  const [a, b] = await Promise.all([prepare({pseudo: 'P', avatarBuffer: petit}, {inline: true}), prepare({pseudo: 'G', avatarBuffer: grand}, {inline: true})]);
  for (const r of [a, b]) assert.deepEqual([(await sharp(r.peinture).metadata()).width, (await sharp(r.peinture).metadata()).height], [640, 640]);
  // marches d'escalier : différences entre pixels voisins (une miniature agrandie au plus proche en est pleine)
  const marches = async (buf) => {const {data, info} = await sharp(buf).greyscale().raw().toBuffer({resolveWithObject: true}); let n = 0;
    for (let y = 0; y < info.height; y++) for (let x = 1; x < info.width; x++) if (Math.abs(data[y * info.width + x] - data[y * info.width + x - 1]) > 24) n++; return n / (info.width * info.height);};
  const brut = await sharp(petit).resize(640, 640, {kernel: 'nearest'}).jpeg().toBuffer();
  assert.ok(await marches(a.peinture) < (await marches(brut)) / 3, `${await marches(a.peinture)} vs ${await marches(brut)}`);
});
