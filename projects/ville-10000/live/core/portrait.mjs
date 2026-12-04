// Photo de profil -> portrait peint en couches (croquis, encre, couleurs vives) dans un médaillon rond : atlas PNG
// 1024×512, EN MÉMOIRE uniquement.
// Robuste : toute entrée invalide (404, lenteur, image corrompue, énorme, HTML…) donne {png: null, secours: raison}
// et la scène dessine un monogramme à la place. Testé dans tests/portrait.test.mjs.
import sharp from 'sharp';

export const SIZE = 512;
const MAX_BYTES = 8 * 1024 * 1024;     // 8 Mo : une photo de profil TikTok fait < 200 Ko
const MAX_PIXELS = 40_000_000;         // protège des « bombes » de décompression
sharp.cache(false);                    // aucune copie gardée en cache par sharp
sharp.concurrency(2);

/** Téléchargement borné : délai, taille, type de contenu, redirections. */
/**
 * Versions grand format d'une photo de profil TikTok. Les messages du live n'apportent souvent que la MINIATURE
 * (100 × 100 px) : peinte sur une toile de ~490 px, elle serait floue. Le CDN de TikTok sert la même photo en 720 px si on
 * remplace la taille dans l'adresse (« ~c5_100x100 » -> « ~c5_720x720 », « cropcenter:100:100 » -> « :720:720 »).
 * Rien n'est garanti (adresse signée refusée, format changé) : l'appelant essaie ces versions puis revient toujours à
 * l'adresse d'origine. Hors CDN de TikTok : aucune variante.
 */
export function versionsHD(url) {
  if (typeof url !== 'string' || !/^https?:\/\/[^/]*(tiktokcdn|ibyteimg|byteimg|muscdn|tiktokv)[^/]*\//i.test(url)) return [];
  const [chemin, ...reste] = url.split('?'), q = reste.length ? `?${reste.join('?')}` : '';
  const out = new Set();
  for (const taille of [720, 1080]) {
    const v = chemin
      .replace(/([~_])(c5_)?(\d{2,3})x(\d{2,3})(?=[._~])/g, (m, a, c5 = '', w, h) => Number(w) < 400 && w === h ? `${a}${c5}${taille}x${taille}` : m)
      .replace(/(cropcenter|resize|crop)(:)(\d{2,3}):(\d{2,3})/g, (m, k, c, w, h) => Number(w) < 400 && w === h ? `${k}${c}${taille}:${taille}` : m);
    if (v !== chemin) out.add(v + q);
  }
  return [...out];
}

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
 * Construit le portrait peint, en COUCHES, pour une peinture en étapes à l'écran (croquis -> encre -> couleurs) :
 * un ATLAS PNG 1024×512 en mémoire :
 *   - moitié gauche : portrait en couleurs vives (12 teintes, traits d'encre), alpha = médaillon rond au bord irrégulier ;
 *   - moitié droite : R = traits d'encre (croquis), G = zones sombres (étape noir et blanc), B = forme du médaillon
 *     (distance au bord : 0,5 sur le bord, plus clair à l'intérieur) pour le liseré blanc et le halo lumineux.
 * @returns {Promise<{png: Buffer|null, palette: string[], secours: string|null, ms: number}>}
 */
export const ATLAS = {w: SIZE * 2, h: SIZE};
export const BLOB_R = 0.44; // rayon du médaillon (fraction du côté)
/** Rayon du médaillon dans la direction a (bord « dessiné à la main », légèrement ondulé, identique pour tous). */
export const blobRadius = (a) => BLOB_R * SIZE * (1 + 0.014 * Math.sin(3 * a + 1.3) + 0.008 * Math.sin(7 * a + 0.4) + 0.005 * Math.sin(12 * a + 2.1));

export async function makePortrait(buf, {colors = 12} = {}) {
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
      .resize(SIZE, SIZE, {fit: 'cover', position: 'attention', kernel: 'lanczos3'}) // cadre sur la zone d'intérêt (visage)
      .flatten({background: '#ece7dc'})                           // transparence -> papier
      .normalise({lower: 1, upper: 99})
      .modulate({saturation: 1.45, brightness: 1.03})             // couleurs franches, lisibles sur un téléphone
      .median(3)                                                  // aplats nets, détails du visage gardés
      .removeAlpha()
      .raw()
      .toBuffer();
  } catch (e) {
    return fail(/pixel limit/i.test(String(e)) ? 'image trop grande' : 'image corrompue ou format inconnu');
  }
  if (raw.length !== SIZE * SIZE * 3) return fail('image illisible');

  // --- palette : échantillon 128×128 ; le centre (visage d'une photo de profil) compte double
  const sample = [];
  for (let y = 0; y < SIZE; y += 4) for (let x = 0; x < SIZE; x += 4) {const i = (y * SIZE + x) * 3; sample.push([raw[i], raw[i + 1], raw[i + 2]]);}
  const center = [];
  for (let y = SIZE / 4; y < (3 * SIZE) / 4; y += 4) for (let x = SIZE / 4; x < (3 * SIZE) / 4; x += 4) {const i = (y * SIZE + x) * 3; center.push([raw[i], raw[i + 1], raw[i + 2]]);}
  const {centers: rawCenters, labCenters, counts} = kmeans([...sample, ...center], colors);
  // avatar par défaut TikTok (silhouette grise) : quasi sans couleur et 2 teintes dominantes -> monogramme, plus joli
  const meanSat = sample.reduce((a, p) => a + sat(...p), 0) / sample.length;
  const top2 = [...counts].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) / counts.reduce((a, b) => a + b, 0);
  if (meanSat < 0.06 && top2 > 0.9) return fail('avatar par défaut');
  // couleurs un peu plus vives (comme un feutre) sans toucher à la luminosité
  const centers = rawCenters.map(([r, g, b]) => {const l = lum(r, g, b); return [r, g, b].map((v) => Math.max(0, Math.min(255, l + (v - l) * 1.18)));});

  // --- postérisation (Lab) + filtre majoritaire 3×3, 2 passes (supprime les confettis, garde les yeux et la bouche)
  const N = SIZE * SIZE;
  let idx = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    const [l, a, b2] = toLab(raw[p * 3], raw[p * 3 + 1], raw[p * 3 + 2]);
    let best = 0, bd = Infinity;
    for (let j = 0; j < colors; j++) {const c = labCenters[j]; const d = (l - c[0]) ** 2 + (a - c[1]) ** 2 + (b2 - c[2]) ** 2; if (d < bd) {bd = d; best = j;}}
    idx[p] = best;
  }
  for (let pass = 0; pass < 2; pass++) {
    const src = idx; idx = src.slice();
    const cnt = new Uint16Array(colors);
    for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
      cnt.fill(0);
      for (let dy = -1; dy <= 1; dy++) {const row = (y + dy) * SIZE + x; for (let dx = -1; dx <= 1; dx++) cnt[src[row + dx]]++;}
      let best = src[y * SIZE + x], bc = 0;
      for (let j = 0; j < colors; j++) if (cnt[j] > bc) {bc = cnt[j]; best = j;}
      idx[y * SIZE + x] = best;
    }
  }

  // --- traits d'encre : frontières entre zones de couleurs vraiment différentes (pas les dégradés doux)
  const distLab = labCenters.map((a) => labCenters.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])));
  const E = new Uint8Array(N);
  for (let y = 0; y < SIZE - 1; y++) for (let x = 0; x < SIZE - 1; x++) {
    const p = y * SIZE + x;
    if (distLab[idx[p]][idx[p + 1]] > 18 || distLab[idx[p]][idx[p + SIZE]] > 18) E[p] = 1;
  }
  // zones sombres (étape noir et blanc) : seuil adaptatif sur la clarté L* des teintes
  const Ls = labCenters.map((c) => c[0]);
  const sortedL = [...idx].map((j) => Ls[j]).sort((a, b) => a - b);
  const darkT = Math.max(22, Math.min(52, sortedL[Math.floor(N * 0.32)]));

  // --- médaillon : distance au bord ondulé (positive à l'intérieur)
  const out = Buffer.alloc(ATLAS.w * ATLAS.h * 4);
  const INK = [20, 16, 36];
  const c0 = SIZE / 2;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const p = y * SIZE + x;
    const dx = x + 0.5 - c0, dy = y + 0.5 - c0;
    const d = blobRadius(Math.atan2(dy, dx)) - Math.hypot(dx, dy);           // px, > 0 dedans
    const alpha = Math.max(0, Math.min(255, Math.round(128 + d * 128)));      // bord anticrénelé (~1 px)
    const edge = E[p] || (x > 0 && E[p - 1]) || (y > 0 && E[p - SIZE]);      // trait de ~2 px
    const col = edge ? INK : centers[idx[p]];
    const L = (y * ATLAS.w + x) * 4, R = (y * ATLAS.w + SIZE + x) * 4;
    out[L] = col[0]; out[L + 1] = col[1]; out[L + 2] = col[2]; out[L + 3] = alpha;
    out[R] = alpha > 0 && edge ? 255 : 0;                                      // R : croquis
    out[R + 1] = alpha > 0 && Ls[idx[p]] <= darkT ? 255 : 0;                   // G : encre (noir et blanc)
    out[R + 2] = Math.max(0, Math.min(255, Math.round(128 + d * 2)));          // B : forme (0,5 = bord, ±64 px)
    out[R + 3] = 255;
  }
  const png = await sharp(out, {raw: {width: ATLAS.w, height: ATLAS.h, channels: 4}}).png({compressionLevel: 7}).toBuffer();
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
