// Photo de profil -> portrait « graffiti » (pochoir : 6 couleurs + contours sombres), 512×512 PNG, EN MÉMOIRE uniquement.
// Robuste : toute entrée invalide (404, lenteur, image corrompue, énorme, HTML…) donne {png: null, secours: raison}
// et la scène dessine un monogramme à la place. Testé dans tests/portrait.test.mjs.
import sharp from 'sharp';

export const SIZE = 512;
const MAX_BYTES = 8 * 1024 * 1024;     // 8 Mo : une photo de profil TikTok fait < 200 Ko
const MAX_PIXELS = 40_000_000;         // protège des « bombes » de décompression
sharp.cache(false);                    // aucune copie gardée en cache par sharp
sharp.concurrency(2);

/** Téléchargement borné : délai, taille, type de contenu, redirections. */
export async function fetchImage(url, {timeoutMs = 5000, maxBytes = MAX_BYTES} = {}) {
  if (!url || !/^https?:\/\//i.test(url)) return {buf: null, raison: 'pas de photo'};
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let tooBig = false;
  try {
    const res = await fetch(url, {signal: ctl.signal, redirect: 'follow', headers: {accept: 'image/*'}});
    if (!res.ok) return {buf: null, raison: `photo introuvable (HTTP ${res.status})`};
    const type = res.headers.get('content-type') ?? '';
    if (type && !/^image\//i.test(type) && !/octet-stream/i.test(type)) return {buf: null, raison: `pas une image (${type.split(';')[0]})`};
    const len = Number(res.headers.get('content-length') || 0);
    if (len > maxBytes) return {buf: null, raison: 'photo trop lourde'};
    const chunks = []; let total = 0;
    for await (const c of res.body) {
      total += c.length;
      if (total > maxBytes) {tooBig = true; ctl.abort(); break;}
      chunks.push(c);
    }
    if (tooBig) return {buf: null, raison: 'photo trop lourde'};
    return {buf: Buffer.concat(chunks), raison: null};
  } catch (e) {
    if (tooBig) return {buf: null, raison: 'photo trop lourde'};
    return {buf: null, raison: e?.name === 'AbortError' ? 'photo trop lente' : `téléchargement impossible (${e?.cause?.code ?? e?.message ?? e})`};
  } finally {
    clearTimeout(timer);
  }
}

const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const sat = (r, g, b) => {const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx;};

// sRGB -> CIE Lab (D65) : distances perceptuelles -> les tons chair restent distincts du fond
const lin = (c) => {c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;};
const fLab = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
export function toLab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = fLab(X), fy = fLab(Y), fz = fLab(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** k-means déterministe (initialisation par quantiles de luminance) sur un échantillon de pixels. */
function kmeans(px, k, iters = 12) {
  // px : [[r,g,b], ...] ; clustering en Lab, centres restitués en RGB (moyenne des membres)
  const lab = px.map((p) => toLab(...p));
  const order = lab.map((l, i) => [l[0], i]).sort((a, b) => a[0] - b[0]);
  let C = Array.from({length: k}, (_, j) => [...lab[order[Math.min(order.length - 1, Math.floor(((j + 0.5) / k) * order.length))][1]]]);
  const assign = new Uint8Array(px.length);
  for (let it = 0; it < iters; it++) {
    const sum = C.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < lab.length; i++) {
      const [l, a, b] = lab[i];
      let best = 0, bd = Infinity;
      for (let j = 0; j < k; j++) {const d = (l - C[j][0]) ** 2 + (a - C[j][1]) ** 2 + (b - C[j][2]) ** 2; if (d < bd) {bd = d; best = j;}}
      assign[i] = best; const s = sum[best]; s[0] += l; s[1] += a; s[2] += b; s[3]++;
    }
    C = C.map((c, j) => (sum[j][3] ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]] : c));
  }
  const rgb = C.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < px.length; i++) {const s = rgb[assign[i]]; s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3]++;}
  const centers = rgb.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [128, 128, 128]));
  const counts = rgb.map((s) => s[3]);
  return {centers, labCenters: C, counts};
}

/**
 * Construit le portrait graffiti.
 * @returns {Promise<{png: Buffer|null, palette: string[], secours: string|null, ms: number}>}
 */
export async function makePortrait(buf, {colors = 7} = {}) {
  const t0 = Date.now();
  const fail = (secours) => ({png: null, palette: [], secours, ms: Date.now() - t0});
  if (!buf?.length) return fail('pas de photo');
  let raw;
  try {
    const img = sharp(buf, {limitInputPixels: MAX_PIXELS, failOn: 'error', animated: false});
    const meta = await img.metadata();
    if (!meta.width || !meta.height) return fail('image illisible');
    if (meta.width < 16 || meta.height < 16) return fail('image trop petite');
    raw = await img
      .rotate()                                                   // orientation EXIF
      .resize(SIZE, SIZE, {fit: 'cover', position: 'attention'})  // cadre sur la zone d'intérêt (visage)
      .flatten({background: '#d9d4c7'})                           // transparence -> enduit du mur
      .normalise({lower: 2, upper: 98})
      .modulate({saturation: 1.35})
      .median(5)                                                  // aplats nets, bruit supprimé
      .blur(0.8)
      .removeAlpha()
      .raw()
      .toBuffer();
  } catch (e) {
    return fail(/pixel limit/i.test(String(e)) ? 'image trop grande' : 'image corrompue ou format inconnu');
  }
  if (raw.length !== SIZE * SIZE * 3) return fail('image illisible');

  // --- palette (échantillon 64×64)
  const sample = [];
  for (let y = 0; y < SIZE; y += 8) for (let x = 0; x < SIZE; x += 8) {const i = (y * SIZE + x) * 3; sample.push([raw[i], raw[i + 1], raw[i + 2]]);}
  // le centre (où est le visage sur une photo de profil) compte 3 fois plus
  const center = [];
  for (let y = SIZE / 4; y < (3 * SIZE) / 4; y += 4) for (let x = SIZE / 4; x < (3 * SIZE) / 4; x += 4) {const i = (y * SIZE + x) * 3; center.push([raw[i], raw[i + 1], raw[i + 2]]);}
  const {centers, labCenters, counts} = kmeans([...sample, ...center], colors);
  // avatar par défaut TikTok (silhouette grise) : quasi sans couleur et 2 teintes dominantes -> monogramme, plus joli
  const meanSat = sample.reduce((a, p) => a + sat(...p), 0) / sample.length;
  const top2 = [...counts].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) / counts.reduce((a, b) => a + b, 0);
  if (meanSat < 0.06 && top2 > 0.9) return fail('avatar par défaut');

  // --- postérisation + contours (Sobel sur la luminance des aplats)
  const N = SIZE * SIZE;
  const idx = new Uint8Array(N);
  const L = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    const [l, a, b2] = toLab(raw[p * 3], raw[p * 3 + 1], raw[p * 3 + 2]);
    let best = 0, bd = Infinity;
    for (let j = 0; j < colors; j++) {const c = labCenters[j]; const d = (l - c[0]) ** 2 + (a - c[1]) ** 2 + (b2 - c[2]) ** 2; if (d < bd) {bd = d; best = j;}}
    idx[p] = best;
    L[p] = lum(...centers[best]);
  }
  // lissage des zones : filtre majoritaire 5×5 (2 passes) -> supprime les confettis de couleur (pelage, grain, JPEG)
  for (let pass = 0; pass < 1; pass++) {
    const src = idx.slice();
    const cnt = new Uint16Array(colors);
    for (let y = 2; y < SIZE - 2; y++) for (let x = 2; x < SIZE - 2; x++) {
      cnt.fill(0);
      for (let dy = -2; dy <= 2; dy++) {const row = (y + dy) * SIZE + x; for (let dx = -2; dx <= 2; dx++) cnt[src[row + dx]]++;}
      let best = src[y * SIZE + x], bc = 0;
      for (let j = 0; j < colors; j++) if (cnt[j] > bc) {bc = cnt[j]; best = j;}
      idx[y * SIZE + x] = best;
    }
  }
  for (let p = 0; p < N; p++) L[p] = lum(...centers[idx[p]]);
  // contours : magnitude de Sobel, puis épaississement (dilatation 1 px) pour un trait de marqueur
  const E = new Uint8Array(N);
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    const p = y * SIZE + x;
    const gx = L[p - SIZE + 1] + 2 * L[p + 1] + L[p + SIZE + 1] - L[p - SIZE - 1] - 2 * L[p - 1] - L[p + SIZE - 1];
    const gy = L[p + SIZE - 1] + 2 * L[p + SIZE] + L[p + SIZE + 1] - L[p - SIZE - 1] - 2 * L[p - SIZE] - L[p - SIZE + 1];
    if (gx * gx + gy * gy > 150 * 150) E[p] = 1;
  }
  const out = Buffer.alloc(N * 4);
  const INK = [22, 18, 42];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const p = y * SIZE + x;
    const edge = E[p] || (x > 0 && E[p - 1]) || (y > 0 && E[p - SIZE]) || (x < SIZE - 1 && E[p + 1]) || (y < SIZE - 1 && E[p + SIZE]);
    const c = edge ? INK : centers[idx[p]];
    out[p * 4] = c[0]; out[p * 4 + 1] = c[1]; out[p * 4 + 2] = c[2]; out[p * 4 + 3] = 255;
  }
  const png = await sharp(out, {raw: {width: SIZE, height: SIZE, channels: 4}}).png({compressionLevel: 6, palette: true, colors: colors + 2, dither: 0}).toBuffer();
  const order = centers.map((c, j) => [c, counts[j]]).sort((a, b) => b[1] - a[1]).map(([c]) => hex(c));
  return {png, palette: order, secours: null, ms: Date.now() - t0};
}

/** Couleurs dominantes pour le personnage (les 2 plus saturées et distinctes de la palette). */
export function lookColors(palette) {
  const rgb = palette.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const bySat = rgb.map((c, i) => [c, sat(...c), i]).sort((a, b) => b[1] - a[1]);
  if (!bySat.length) return [];
  const first = bySat[0][0];
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const second = bySat.slice(1).sort((a, b) => dist(b[0], first) - dist(a[0], first))[0]?.[0] ?? first;
  return [hex(first), hex(second)];
}
