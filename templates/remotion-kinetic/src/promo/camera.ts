// Caméra virtuelle sur les images du live (1080×1920) : zoom, point visé, rotation, entre des clés,
// + respiration « caméra à l'épaule », pulsation sur les temps de la musique et secousses d'impact.
// Tout est calculé dans l'espace de l'image source, puis borné pour qu'aucun bord noir n'apparaisse.
import {Easing} from 'remotion';
import {noise2D} from '@remotion/noise';

export const W = 1080, H = 1920;

// [t (s, relatif au début du plan), zoom, x visé, y visé, rotation (°), courbe]
export type Cle = [number, number, number, number, number?, Courbe?];
export type Courbe = 'doux' | 'punch' | 'lin' | 'net';
export type Impact = {t: number; x?: number; y?: number; force?: number};

const COURBES: Record<Courbe, (x: number) => number> = {
  doux: Easing.bezier(0.65, 0, 0.35, 1),     // travelling lent qui démarre et s'arrête en douceur
  punch: Easing.bezier(0.08, 0.9, 0.2, 1),   // zoom « coup de poing » : très rapide puis se pose
  lin: (x) => x,
  net: () => 1,                               // saut immédiat (coupe dans le plan)
};

export type Vue = {z: number; x: number; y: number; r: number};

export function vueClees(cles: Cle[], lt: number): Vue {
  if (!cles.length) return {z: 1, x: W / 2, y: H / 2, r: 0};
  if (lt <= cles[0][0]) return {z: cles[0][1], x: cles[0][2], y: cles[0][3], r: cles[0][4] ?? 0};
  for (let i = 0; i < cles.length - 1; i++) {
    const a = cles[i], b = cles[i + 1];
    if (lt < b[0]) {
      const p = COURBES[b[5] ?? 'doux'](Math.min(1, Math.max(0, (lt - a[0]) / Math.max(1e-6, b[0] - a[0]))));
      // zoom interpolé en logarithme : vitesse perçue constante
      const z = Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * p);
      return {z, x: a[2] + (b[2] - a[2]) * p, y: a[3] + (b[3] - a[3]) * p, r: (a[4] ?? 0) + ((b[4] ?? 0) - (a[4] ?? 0)) * p};
    }
  }
  const d = cles[cles.length - 1];
  return {z: d[1], x: d[2], y: d[3], r: d[4] ?? 0};
}

export type Mouvement = {bpm: number; pulseDe: number; pulseA: number; impacts: Impact[]; epaule?: number};

// pulsation : petit zoom à chaque temps (plus fort sur le 1er temps de la mesure), retombe en ~90 ms
export function pulsation(t: number, m: Mouvement) {
  if (t < m.pulseDe || t > m.pulseA) return 0;
  const beat = 60 / m.bpm;
  const k = Math.floor(t / beat + 1e-6);
  const dt = t - k * beat;
  return (k % 4 === 0 ? 0.045 : 0.022) * Math.exp(-dt / 0.09);
}

export function secousse(t: number, impacts: Impact[]) {
  let dx = 0, dy = 0, dz = 0, dr = 0;
  for (const im of impacts) {
    const dt = t - im.t;
    if (dt < 0 || dt > 0.45) continue;
    const f = (im.force ?? 1) * Math.exp(-dt / 0.11);
    dx += 26 * f * Math.sin(dt * 2 * Math.PI * 13);
    dy += 20 * f * Math.cos(dt * 2 * Math.PI * 11 + 0.7);
    dr += 1.2 * f * Math.sin(dt * 2 * Math.PI * 9 + 1.3);
    dz += 0.07 * f * Math.exp(-dt / 0.07);
  }
  return {dx, dy, dz, dr};
}

// vue finale (bornée) pour l'instant global t et l'instant local lt du plan
export function vueFinale(cles: Cle[], lt: number, t: number, m: Mouvement): Vue {
  const v = vueClees(cles, lt);
  const s = secousse(t, m.impacts);
  const ep = m.epaule ?? 1;
  let z = v.z * (1 + pulsation(t, m) + s.dz);
  const r = v.r + s.dr + ep * 0.35 * noise2D('r', t * 0.3, 0);
  // l'écran tourné doit rester couvert par l'image : zoom minimal selon la rotation
  const c = Math.abs(Math.cos((r * Math.PI) / 180)), sn = Math.abs(Math.sin((r * Math.PI) / 180));
  const zMin = Math.max((W / 2 * c + H / 2 * sn) / (W / 2), (W / 2 * sn + H / 2 * c) / (H / 2));
  z = Math.max(z, zMin);
  // décalages exprimés en pixels d'écran -> divisés par le zoom
  let x = v.x + (ep * 9 * noise2D('x', t * 0.35, 3) - s.dx) / z;
  let y = v.y + (ep * 9 * noise2D('y', t * 0.35, 7) - s.dy) / z;
  const hw = (W / 2 * c + H / 2 * sn) / z, hh = (W / 2 * sn + H / 2 * c) / z;
  x = hw >= W / 2 ? W / 2 : Math.min(W - hw, Math.max(hw, x));
  y = hh >= H / 2 ? H / 2 : Math.min(H - hh, Math.max(hh, y));
  return {z, x, y, r};
}

export const transformDe = (v: Vue) => `translate(${W / 2}px, ${H / 2}px) rotate(${v.r}deg) scale(${v.z}) translate(${-v.x}px, ${-v.y}px)`;

// position à l'écran d'un point de l'image source (pour accrocher un effet à un objet filmé)
export function versEcran(v: Vue, px: number, py: number) {
  const a = (v.r * Math.PI) / 180;
  const dx = (px - v.x) * v.z, dy = (py - v.y) * v.z;
  return {x: W / 2 + dx * Math.cos(a) - dy * Math.sin(a), y: H / 2 + dx * Math.sin(a) + dy * Math.cos(a)};
}
