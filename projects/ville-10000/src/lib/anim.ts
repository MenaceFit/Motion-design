// motion-design — presets d'easing, springs et interpolations par clés (déterministes, frame-based).
import {Easing, interpolate, spring} from 'remotion';

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const range = (f: number, a: number, b: number) => clamp((f - a) / (b - a));

export const EASE = {
  linear: (t: number) => t,
  sine: Easing.inOut(Easing.sin),
  cubicOut: Easing.out(Easing.cubic),
  decel: Easing.bezier(0.05, 0.7, 0.1, 1),       // arrivée très douce (« la caméra ralentit »)
  expoInOut: Easing.bezier(0.87, 0, 0.13, 1),    // transition caméra nerveuse
  reveal: Easing.bezier(0.6, 0, 0.12, 1),        // dolly arrière : démarre franc, longue décélération
  push: Easing.bezier(0.33, 0, 0.15, 1),         // push-in progressif
  backOut: Easing.bezier(0.34, 1.56, 0.64, 1),   // overshoot ~10 %
  snap: Easing.bezier(0.2, 0, 0, 1),
} as const;
export type EaseName = keyof typeof EASE;

/** Interpolation par paliers [[frame, valeur], ...] — linéaire entre paliers, clampée. */
export const keys = (f: number, k: number[][]) =>
  interpolate(f, k.map((p) => p[0]), k.map((p) => p[1]), {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

/** Spring « pop » : 0 -> 1 avec overshoot. Valeurs testées : damping 9, stiffness 170, mass 0.6. */
export const popSpring = (f: number, start: number, fps = 30, cfg: Partial<{damping: number; stiffness: number; mass: number}> = {}) =>
  f < start ? 0 : spring({frame: f - start, fps, config: {damping: 9, stiffness: 170, mass: 0.6, ...cfg}});

/** Squash & stretch d'une apparition : renvoie [sx, sy] (conserve à peu près le volume). */
export const squashStretch = (f: number, start: number, fps = 30) => {
  if (f < start) return [0, 0];
  const s = popSpring(f, start, fps, {damping: 7, stiffness: 190, mass: 0.55});
  // vitesse approx. -> étirement vertical à la montée, écrasement au rebond
  const v = popSpring(f + 1, start, fps, {damping: 7, stiffness: 190, mass: 0.55}) - s;
  const st = clamp(v * 3.2, -0.28, 0.35);
  const sy = s * (1 + st);
  const sx = s * (1 - st * 0.6);
  return [sx, sy];
};

/** Pop de sortie rapide (1 -> 0) avec petite anticipation (gonfle de 8 % avant de disparaître). */
export const popOut = (f: number, start: number, dur = 8) => {
  if (f < start) return 1;
  const t = range(f, start, start + dur);
  return t < 0.3 ? 1 + 0.08 * Math.sin((t / 0.3) * Math.PI * 0.5) : 1.08 * (1 - EASE.snap((t - 0.3) / 0.7));
};

/** Bruit déterministe lisse 1D (somme de sinus incommensurables). */
export const wobble = (t: number, seed = 0) =>
  Math.sin(t * 1.31 + seed * 3.1) * 0.5 + Math.sin(t * 2.17 + seed * 1.7) * 0.3 + Math.sin(t * 3.73 + seed * 5.3) * 0.2;
