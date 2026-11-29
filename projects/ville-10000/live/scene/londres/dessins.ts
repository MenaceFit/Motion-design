// Dessins du mini-jeu « Devine le dessin » : traits simples dans un carré 100 × 100 (y vers le bas), tracés dans
// l'ordre, comme le ferait un dessinateur. Les mots à deviner restent sur le serveur (core/devine.mjs) : la scène
// ne connaît que l'identifiant du dessin. Dessins originaux.
//   ['l', x1, y1, x2, y2]  ligne      ['p', x, y, x, y, …] ligne brisée     ['c', cx, cy, r]  cercle
//   ['a', cx, cy, r, deg0, deg1] arc (0° = droite, 90° = bas)   ['r', x, y, w, h] rectangle   ['e', cx, cy, rx, ry] ellipse
//   ['q', x0, y0, cx, cy, x1, y1] courbe     ['k', forme, cx, cy, taille] forme calculée (coeur, etoile, spirale, vague)
export type Trait = (string | number)[];
const rayons = (cx: number, cy: number, r0: number, r1: number, n: number): Trait[] =>
  Array.from({length: n}, (_, i) => {const a = (i / n) * Math.PI * 2; return ['l', cx + r0 * Math.cos(a), cy + r0 * Math.sin(a), cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)];});
const petales = (cx: number, cy: number, d: number, r: number, n: number): Trait[] =>
  Array.from({length: n}, (_, i) => {const a = (i / n) * Math.PI * 2 - Math.PI / 2; return ['c', cx + d * Math.cos(a), cy + d * Math.sin(a), r];});
const pentagone = (cx: number, cy: number, r: number): number[] =>
  Array.from({length: 6}, (_, i) => {const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)];}).flat();

export const DESSINS: Record<string, Trait[]> = {
  d01: [['a', 50, 50, 40, 180, 360], ['a', 23.3, 50, 13.3, 180, 360], ['a', 50, 50, 13.3, 180, 360], ['a', 76.7, 50, 13.3, 180, 360],
    ['l', 50, 10, 50, 3], ['l', 50, 50, 50, 84], ['a', 44, 84, 6, 0, 180]],                                            // parapluie
  d02: [['r', 38, 30, 24, 62], ['p', 36, 30, 50, 8, 64, 30], ['l', 50, 8, 50, 2], ['c', 50, 42, 8], ['l', 50, 42, 50, 36.5], ['l', 50, 42, 54.5, 44.5],
    ['r', 44, 58, 4, 8], ['r', 52, 58, 4, 8], ['r', 44, 72, 4, 8], ['r', 52, 72, 4, 8], ['l', 26, 92, 74, 92]],          // tour horloge
  d03: [['r', 8, 28, 84, 46], ['l', 8, 51, 92, 51], ['r', 14, 34, 14, 12], ['r', 32, 34, 14, 12], ['r', 50, 34, 14, 12], ['r', 68, 34, 18, 12],
    ['r', 14, 55, 14, 10], ['r', 32, 55, 14, 10], ['r', 50, 55, 14, 10], ['r', 70, 54, 14, 20], ['c', 26, 76, 7], ['c', 74, 76, 7]], // autobus
  d04: [['c', 50, 56, 28], ['p', 27, 42, 28, 14, 44, 30], ['p', 56, 30, 72, 14, 73, 42], ['c', 40, 51, 4], ['c', 60, 51, 4],
    ['p', 47, 60, 53, 60, 50, 64, 47, 60], ['a', 46.5, 64, 3.5, 0, 180], ['a', 53.5, 64, 3.5, 0, 180],
    ['l', 36, 61, 12, 56], ['l', 36, 66, 12, 68], ['l', 64, 61, 88, 56], ['l', 64, 66, 88, 68]],                         // chat
  d05: [['e', 44, 40, 22, 5], ['p', 22, 40, 27, 78, 61, 78, 66, 40], ['a', 67, 57, 9, -90, 90], ['e', 44, 82, 32, 5],
    ['q', 36, 32, 28, 24, 36, 14], ['q', 48, 32, 40, 24, 48, 14]],                                                       // tasse
  d06: [['p', 18, 70, 14, 30, 32, 50, 50, 22, 68, 50, 86, 30, 82, 70, 18, 70], ['l', 17, 60, 83, 60],
    ['c', 14, 27, 3], ['c', 50, 19, 3], ['c', 86, 27, 3], ['c', 34, 65, 2.5], ['c', 50, 65, 2.5], ['c', 66, 65, 2.5]],     // couronne
  d07: [['r', 22, 48, 56, 42], ['p', 16, 50, 50, 18, 84, 50], ['r', 44, 66, 12, 24], ['r', 28, 56, 10, 10], ['r', 62, 56, 10, 10],
    ['p', 64, 35, 64, 22, 72, 22, 72, 42], ['l', 10, 90, 90, 90]],                                                       // maison
  d08: [['c', 50, 50, 18], ...rayons(50, 50, 24, 38, 12), ['c', 44, 46, 2], ['c', 56, 46, 2], ['a', 50, 51, 8, 30, 150]],   // soleil
  d09: [['p', 44, 92, 46, 62, 54, 62, 56, 92], ['c', 50, 38, 18], ['c', 33, 48, 13], ['c', 67, 48, 13], ['c', 40, 25, 11], ['c', 61, 26, 11],
    ['l', 20, 92, 80, 92]],                                                                                              // arbre
  d10: [['e', 44, 50, 30, 18], ['p', 72, 50, 92, 33, 92, 67, 72, 50], ['c', 28, 46, 3], ['a', 37, 50, 10, -60, 60], ['p', 42, 33, 52, 22, 58, 34],
    ['c', 12, 30, 2], ['c', 7, 21, 3]],                                                                                  // poisson
  d11: [['k', 'etoile', 50, 52, 40], ['l', 12, 14, 18, 20], ['l', 86, 12, 80, 18], ['l', 88, 88, 82, 82]],               // étoile
  d12: [['k', 'coeur', 50, 50, 2.6], ['l', 14, 80, 30, 66], ['p', 14, 74, 14, 80, 20, 80], ['l', 70, 34, 88, 18], ['p', 80, 18, 88, 18, 88, 26]], // coeur + flèche
  d13: [['p', 12, 66, 88, 66, 76, 82, 24, 82, 12, 66], ['l', 50, 66, 50, 12], ['p', 52, 16, 52, 60, 82, 60, 52, 16], ['p', 48, 22, 48, 60, 24, 60, 48, 22],
    ['p', 50, 12, 50, 4, 60, 8, 50, 12], ['k', 'vague', 50, 90, 44]],                                                    // bateau
  d14: [['c', 32, 52, 14], ['c', 68, 52, 14], ['a', 50, 52, 4, 180, 360], ['l', 18, 48, 5, 40], ['l', 82, 48, 95, 40]],   // lunettes
  d15: [['p', 34, 50, 50, 92, 66, 50], ['l', 37, 57, 58, 74], ['l', 63, 57, 42, 74], ['c', 41, 41, 11], ['c', 59, 41, 11], ['c', 50, 27, 11],
    ['c', 50, 13, 3], ['q', 50, 10, 52, 5, 57, 3]],                                                                      // cornet
  d16: [['p', 20, 22, 80, 22, 50, 90, 20, 22], ['q', 18, 22, 50, 6, 82, 22], ['c', 40, 34, 6], ['c', 59, 37, 5], ['c', 49, 55, 5], ['c', 50, 72, 3]], // pizza
  d17: [['c', 50, 73, 16], ['c', 50, 50, 11], ['c', 50, 70, 5], ['r', 47, 9, 6, 32], ['r', 45, 2, 10, 8], ['l', 49, 10, 49, 82], ['l', 51, 10, 51, 82],
    ['l', 44, 82, 56, 82]],                                                                                              // guitare
  d18: [['c', 50, 34, 7], ...petales(50, 34, 13, 7, 6), ['q', 50, 41, 45, 68, 50, 92], ['q', 49, 74, 36, 60, 30, 70], ['q', 30, 70, 38, 80, 49, 74],
    ['l', 30, 92, 70, 92]],                                                                                              // fleur
  d19: [['c', 25, 50, 14], ['c', 25, 50, 5], ['r', 39, 47, 51, 6], ['p', 78, 53, 78, 64, 84, 64, 84, 53], ['p', 67, 53, 67, 61, 72, 61, 72, 53]], // clé
  d20: [['e', 50, 50, 40, 7], ['p', 46, 46, 32, 18, 42, 18, 60, 46], ['p', 46, 54, 32, 82, 42, 82, 60, 54], ['p', 14, 46, 8, 32, 16, 32, 23, 44],
    ['c', 70, 49, 1.6], ['c', 76, 49, 1.6], ['c', 82, 49, 1.6]],                                                         // avion
  d21: [['c', 50, 50, 36], ['p', ...pentagone(50, 50, 11)], ...rayons(50, 50, 11, 26, 5).map((t) => {const a = Math.atan2(+t[2] - 50, +t[1] - 50) - Math.PI / 2;
    return ['l', 50 + 11 * Math.cos(a), 50 + 11 * Math.sin(a), 50 + 30 * Math.cos(a), 50 + 30 * Math.sin(a)];})],      // ballon
  d22: [['p', 40, 30, 50, 8, 60, 30], ['r', 40, 30, 20, 44], ['c', 50, 43, 5], ['p', 40, 58, 28, 80, 40, 74], ['p', 60, 58, 72, 80, 60, 74],
    ['p', 44, 74, 50, 94, 56, 74], ['p', 47, 74, 50, 86, 53, 74]],                                                       // fusée
  d23: [['c', 26, 66, 16], ['c', 74, 66, 16], ['l', 26, 66, 52, 66], ['l', 26, 66, 44, 42], ['l', 44, 38, 52, 66], ['l', 44, 42, 68, 42],
    ['l', 52, 66, 68, 42], ['l', 68, 38, 74, 66], ['l', 38, 37, 50, 37], ['p', 62, 32, 68, 38, 76, 34]],                  // vélo
  d24: [['r', 34, 22, 32, 46], ['e', 50, 70, 32, 6], ['r', 34, 56, 32, 8], ['l', 56, 30, 56, 50]],                         // chapeau
  d25: [['k', 'spirale', 57, 50, 26], ['l', 10, 82, 90, 82], ['q', 22, 82, 8, 80, 12, 64], ['l', 11, 64, 7, 51], ['l', 14, 64, 20, 51],
    ['c', 7, 49, 2], ['c', 20, 49, 2]],                                                                                  // escargot
  d26: [['l', 16, 66, 84, 66], ['a', 26, 56, 10, 90, 270], ['a', 44, 46, 16, 180, 330], ['a', 66, 50, 13, 230, 360], ['a', 76, 58, 8, 270, 450],
    ['l', 30, 74, 27, 84], ['l', 50, 74, 47, 84], ['l', 70, 74, 67, 84]],                                                // nuage
  d27: [['r', 32, 8, 36, 84], ['r', 36, 17, 28, 60], ['c', 50, 84, 3], ['l', 45, 12.5, 55, 12.5]],                          // téléphone
};

/** points (en 0..100) d'un trait, échantillonnés finement */
export function points(t: Trait): number[][] {
  const n = (k: number) => Number(t[k]);
  const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) => {
    const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 6));
    return Array.from({length: steps + 1}, (_, i) => {const a = (a0 + (a1 - a0) * i / steps) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];});
  };
  switch (t[0]) {
    case 'l': return [[n(1), n(2)], [n(3), n(4)]];
    case 'p': {const o = []; for (let i = 1; i + 1 < t.length; i += 2) o.push([n(i), n(i + 1)]); return o;}
    case 'c': return arc(n(1), n(2), n(3), n(3), -90, 270);
    case 'e': return arc(n(1), n(2), n(3), n(4), 180, 540);
    case 'a': return arc(n(1), n(2), n(3), n(3), n(4), n(5));
    case 'r': {const [x, y, w, h] = [n(1), n(2), n(3), n(4)]; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];}
    case 'q': return Array.from({length: 21}, (_, i) => {const u = i / 20, v = 1 - u;
      return [v * v * n(1) + 2 * v * u * n(3) + u * u * n(5), v * v * n(2) + 2 * v * u * n(4) + u * u * n(6)];});
    case 'k': {
      const [cx, cy, s] = [n(2), n(3), n(4)];
      if (t[1] === 'coeur') return Array.from({length: 81}, (_, i) => {const a = (i / 80) * Math.PI * 2;
        return [cx + s * 16 * Math.sin(a) ** 3, cy - s * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))];});
      if (t[1] === 'etoile') return Array.from({length: 11}, (_, i) => {const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? s * 0.4 : s;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)];});
      if (t[1] === 'spirale') return Array.from({length: 121}, (_, i) => {const a = (i / 120) * Math.PI * 5, r = 2 + (i / 120) * s;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)];});
      if (t[1] === 'vague') return Array.from({length: 61}, (_, i) => {const x = cx - s + (i / 60) * 2 * s; return [x, cy + 2.5 * Math.sin((i / 60) * Math.PI * 8)];});
      return [];
    }
  }
  return [];
}
const len = (p: number[][]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
/** le dessin prêt à tracer : chaque trait avec ses points, sa longueur et sa part du tracé total */
export function prepare(id: string) {
  const traits = (DESSINS[id] ?? []).map((t) => {const p = points(t); return {p, l: len(p)};});
  const total = traits.reduce((a, t) => a + t.l, 0) || 1;
  let acc = 0;
  return {traits: traits.map((t) => {const o = {...t, a: acc / total, b: (acc + t.l) / total}; acc += t.l; return o;}), total};
}
/** position de la pointe du crayon pour une progression 0..1 */
export function pointe(d: ReturnType<typeof prepare>, k: number): [number, number] {
  const t = d.traits.find((x) => k <= x.b) ?? d.traits[d.traits.length - 1];
  if (!t) return [50, 50];
  const u = Math.min(1, Math.max(0, (k - t.a) / Math.max(1e-6, t.b - t.a))) * t.l;
  let acc = 0;
  for (let i = 1; i < t.p.length; i++) {
    const s = Math.hypot(t.p[i][0] - t.p[i - 1][0], t.p[i][1] - t.p[i - 1][1]);
    if (acc + s >= u) {const f = (u - acc) / (s || 1); return [t.p[i - 1][0] + (t.p[i][0] - t.p[i - 1][0]) * f, t.p[i - 1][1] + (t.p[i][1] - t.p[i - 1][1]) * f];}
    acc += s;
  }
  return t.p[t.p.length - 1] as [number, number];
}
