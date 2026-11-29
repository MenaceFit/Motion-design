// Le peintre de Londres : personnage original (casquette plate, lunettes rondes, barbe rousse, écharpe, ciré moutarde,
// tablier taché de peinture). Tout est calculé à chaque image :
//  - respiration, clignement des yeux, tête qui bat la mesure (96 BPM), regard qui suit le pinceau ou les spectateurs ;
//  - bras droit en cinématique inverse : le pinceau suit vraiment le point peint sur la toile, le corps s'avance ;
//  - recul pour admirer (main au menton), pouce levé, salut vers la galerie, saut de joie aux objectifs.
import React from 'react';

export type PeintreEtat = 'repos' | 'accueil' | 'peinture' | 'admire' | 'salut' | 'fete';
export type PeintreProps = {
  t: number;                 // secondes
  etat: PeintreEtat;
  k: number;                 // progression 0..1 de l'état
  cible: [number, number] | null;   // point visé par le pinceau (coordonnées du cadre 1080×1920)
  couleur: string;           // peinture au bout du pinceau
  regard?: [number, number] | null; // ce que regarde le peintre (sinon : le pinceau ou les spectateurs)
  parle?: number;            // 0..1 : volume de la voix en ce moment (bouche synchronisée sur l'audio)
  hoche?: number;            // 0..1 : petit hochement de tête (un commentaire vient d'arriver)
};

const BASE: [number, number] = [250, 1700];      // pieds
const SHOULDER: [number, number] = [95, -580];   // épaule droite (repère local, y vers le haut négatif)
const L1 = 150, L2 = 140, BR = 260;              // bras, avant-bras, pinceau
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));

/** Bras seul (épaule -> main) vers une cible proche ; le pinceau est tenu avec l'angle donné. */
function ikMain(s: [number, number], t: [number, number], brushDeg: number, br = BR) {
  let dx = t[0] - s[0], dy = t[1] - s[1];
  let d = Math.hypot(dx, dy);
  const dmax = L1 + L2 - 1, dmin = Math.abs(L1 - L2) + 20;
  if (d > dmax) {dx *= dmax / d; dy *= dmax / d; d = dmax;}
  if (d < dmin) {dx *= dmin / d; dy *= dmin / d; d = dmin;}
  const th = Math.atan2(dy, dx);
  const a1 = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const e: [number, number] = [s[0] + Math.cos(th + a1) * L1, s[1] + Math.sin(th + a1) * L1];  // coude vers l'extérieur
  const hand: [number, number] = [s[0] + dx, s[1] + dy];
  const a = (brushDeg * Math.PI) / 180;
  const tip: [number, number] = [hand[0] + Math.cos(a) * br, hand[1] + Math.sin(a) * br];
  return {e, hand, tip};
}

const rot = ([px, py]: [number, number], deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [px * c - py * s, px * s + py * c];
};

// ------------------------------------------------------------------ mouvement lissé
// Chaque image : on calcule la POSE VOULUE (corps, main, angle du pinceau) puis le squelette la rejoint avec des
// ressorts amortis. Plus aucun saut quand le peintre change d'action ou quand la cible du pinceau bouge vite ;
// pendant la peinture, la main tapote la toile (petits allers-retours) et le poignet tourne.
type Ressort = {v: number; vit: number};
const R0 = (v: number): Ressort => ({v, vit: 0});
function suivre(r: Ressort, but: number, w: number, dt: number) {
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;        // sous-pas : stable même à 15 images/s
  for (let i = 0; i < n; i++) {r.vit += (w * w * (but - r.v) - 2 * w * r.vit) * h; r.v += r.vit * h;}
}
export type PoseRig = {x: number; y: number; lean: number; e: [number, number]; hand: [number, number]; tip: [number, number]; ang: number};
const rig = {t: -1, x: R0(BASE[0]), lean: R0(0), hx: R0(168), hy: R0(-430), ang: R0(62), pose: null as PoseRig | null};
const BRP = 170;                                     // longueur du pinceau

/** pose voulue (repère du corps : pieds à l'origine, y vers le bas) */
function voulu({t, etat, k, cible}: PeintreProps, bx: number, by: number, lean: number) {
  const toLocal = (w: [number, number]): [number, number] => rot([w[0] - bx, w[1] - by], -lean);
  if (etat === 'peinture' && cible) {
    const ph = t * Math.PI * 2 * 4.2;                                   // tapotements (~4 par seconde)
    const tl = toLocal(cible);
    const th = Math.atan2(tl[1] - SHOULDER[1], tl[0] - SHOULDER[0]) * 180 / Math.PI;
    const ang = clamp(th * 0.75 - 8, -70, 45) + 7 * Math.sin(t * 2 * Math.PI * 1.3);   // le poignet tourne doucement
    const a = ang * Math.PI / 180, poke = -6 + 9 * Math.sin(ph);
    const tip: [number, number] = [tl[0] + Math.cos(a) * poke + 4 * Math.sin(ph * 0.5), tl[1] + Math.sin(a) * poke];
    return {hand: [tip[0] - Math.cos(a) * BRP, tip[1] - Math.sin(a) * BRP] as [number, number], ang, w: 22};
  }
  if (etat === 'salut') return {hand: [205 + 12 * Math.sin(t * 8), -770] as [number, number], ang: -45 + 22 * Math.sin(t * 8), w: 10};   // il salue / montre la galerie
  if (etat === 'admire') return k < 0.55 ? {hand: [44, -628] as [number, number], ang: -35, w: 9}                                        // main au menton
    : {hand: [150, -700 - 8 * Math.sin(t * 6)] as [number, number], ang: -75, w: 10};                                                 // pouce levé
  if (etat === 'accueil') return {hand: [180, -720] as [number, number], ang: -70 + 18 * Math.sin(t * 10), w: 10};                      // « à toi ! »
  if (etat === 'fete') return {hand: [130, -770] as [number, number], ang: -85 + 22 * Math.sin(t * 9), w: 12};
  return {hand: [168 + 6 * Math.sin(t * 1.3), -430 + 6 * Math.sin(t * 1.7)] as [number, number], ang: 62 + 4 * Math.sin(t * 0.9), w: 7}; // repos
}

/** avance le squelette jusqu'à l'instant p.t (une seule fois par image) et renvoie la pose lissée */
export function animer(p: PeintreProps): PoseRig {
  if (rig.pose && rig.t === p.t) return rig.pose;
  // pas plus de 1/30 s par image : après un gel de la page, le mouvement reprend au lieu de faire un bond
  const dt = rig.t < 0 ? 1 / 30 : clamp(p.t - rig.t, 0, 1 / 30);
  rig.t = p.t;
  const {t, etat, k, cible} = p;
  let bx = BASE[0], leanV = 0;
  if (etat === 'peinture' && cible) {bx += clamp((cible[0] - 640) * 0.55, 0, 190); leanV = 4 + 2 * Math.sin(t * 3);}
  if (etat === 'admire') bx -= 30 * ease(k * 4);
  if (etat === 'salut') leanV = -3;
  suivre(rig.x, bx, 3.2, dt); suivre(rig.lean, leanV, 5, dt);
  const y = BASE[1] - (etat === 'fete' ? 80 * Math.abs(Math.sin(t * 7)) : 0);
  const v = voulu(p, rig.x.v, y, rig.lean.v);
  suivre(rig.hx, v.hand[0], v.w, dt); suivre(rig.hy, v.hand[1], v.w, dt); suivre(rig.ang, v.ang, v.w * 0.9, dt);
  const arm = ikMain(SHOULDER, [rig.hx.v, rig.hy.v], rig.ang.v, BRP);
  rig.pose = {x: rig.x.v, y, lean: rig.lean.v, e: arm.e, hand: arm.hand, tip: arm.tip, ang: rig.ang.v};
  return rig.pose;
}
export function peintrePose(p: PeintreProps) {const r = animer(p); return {x: r.x, y: r.y, lean: r.lean};}

export const Peintre: React.FC<PeintreProps> = (p) => {
  const {t, etat, k, cible, couleur} = p;
  const pose = animer(p);
  const {x, y, lean} = pose;
  const breath = 1 + 0.012 * Math.sin(t * 2.2);
  const bob = (etat === 'peinture' ? 1.2 * Math.sin(t * 9) : 2.5 * Math.sin(t * Math.PI * 1.6)) + 7 * (p.hoche ?? 0) * Math.sin((p.hoche ?? 0) * Math.PI * 4);
  const blink = (t % 3.7) < 0.12 || (t % 11.3) < 0.1 ? 0.12 : 1;
  const toLocal = (w: [number, number]): [number, number] => rot([w[0] - x, w[1] - y], -lean); // repère du corps (penché)
  const arm = {e: pose.e, hand: pose.hand, tip: pose.tip};
  void k;
  // regard
  const head: [number, number] = [0, -690];
  const look = p.regard ? toLocal(p.regard) : etat === 'peinture' && cible ? toLocal(cible) : etat === 'salut' ? toLocal([760, 700]) : [head[0] + 30, head[1] + 400];
  const lv = [look[0] - head[0], look[1] - head[1]]; const ln = Math.hypot(lv[0], lv[1]) || 1;
  const px = (lv[0] / ln) * 5, py = (lv[1] / ln) * 4;
  const joie = etat === 'admire' || etat === 'fete' || etat === 'accueil';
  const concentre = etat === 'peinture';
  const brow = joie ? -7 : concentre ? 3 : 0;
  const splat = ['#ff4f8b', '#5fd3ff', '#ffc24a', '#7dff8a', '#b388ff'];
  return (
    <g data-testid="peintre" transform={`translate(${x} ${y}) rotate(${lean} 0 0)`}>
      {/* ombre */}
      <ellipse cx={0} cy={6} rx={120} ry={18} fill="#000" opacity={0.25} />
      {/* jambes et chaussures */}
      <rect x={-62} y={-340} width={50} height={330} rx={18} fill="#2b2f55" />
      <rect x={12} y={-340} width={50} height={330} rx={18} fill="#2b2f55" />
      <ellipse cx={-40} cy={-8} rx={42} ry={15} fill="#1b1730" /><ellipse cx={46} cy={-8} rx={44} ry={15} fill="#1b1730" />
      <g transform={`translate(0 -330) scale(1 ${breath}) translate(0 330)`}>
        {/* bras gauche (palette) derrière */}
        <path d="M-95 -575 Q-150 -500 -118 -455 L-70 -430" stroke="#d99a1e" strokeWidth={42} strokeLinecap="round" fill="none" />
        {/* ciré */}
        <path d="M-118 -592 Q0 -628 118 -592 L108 -320 Q0 -300 -108 -320 Z" fill="#e3a92b" />
        <path d="M0 -600 V-320" stroke="#c48d1b" strokeWidth={4} />
        {/* tablier taché */}
        <path d="M-72 -560 H72 L80 -300 H-80 Z" fill="#f4efe6" />
        {[[-40, -500, 9], [24, -470, 7], [-10, -410, 11], [44, -360, 8], [-52, -350, 6], [30, -530, 5]].map(([sx, sy, r], i) => (
          <circle key={i} cx={sx} cy={sy} r={r} fill={splat[i % splat.length]} />
        ))}
        {/* palette */}
        <g transform={`translate(-78 -432) rotate(${-12 + 3 * Math.sin(t * 1.4)})`}>
          <path d="M-62 0 Q-60 -40 0 -42 Q62 -40 64 0 Q60 36 0 34 Q-20 34 -18 16 Q-14 4 -34 8 Q-60 16 -62 0 Z" fill="#c9905a" stroke="#8a5a2b" strokeWidth={3} />
          {splat.map((c, i) => <circle key={c} cx={-34 + i * 17} cy={-18 + (i % 2) * 14} r={8} fill={c} />)}
        </g>
        <ellipse cx={-70} cy={-430} rx={22} ry={18} fill="#f1c7a1" />
        {/* écharpe */}
        <path d="M-60 -612 Q0 -584 60 -612 L64 -588 Q0 -560 -64 -588 Z" fill="#c8323a" />
        {[-40, -14, 12, 38].map((sx) => <rect key={sx} x={sx} y={-606} width={8} height={22} fill="#f4efe6" opacity={0.85} />)}
        <path d={`M34 -592 Q${44 + 6 * Math.sin(t * 2)} -530 ${30 + 8 * Math.sin(t * 2.3)} -480 L60 -484 Q${66 + 6 * Math.sin(t * 2)} -540 58 -596 Z`} fill="#c8323a" />
        {/* tête */}
        <g transform={`rotate(${bob} 0 -610)`}>
          <rect x={-22} y={-640} width={44} height={40} fill="#e8b48f" />
          <circle cx={-80} cy={-690} r={16} fill="#e8b48f" /><circle cx={80} cy={-690} r={16} fill="#e8b48f" />
          <circle cx={0} cy={-690} r={82} fill="#f1c7a1" />
          {/* barbe */}
          <path d="M-74 -684 Q-70 -612 0 -600 Q70 -612 74 -684 Q60 -640 0 -636 Q-60 -640 -74 -684 Z" fill="#c4632d" />
          {/* bouche : synchronisée sur le volume de la voix quand il parle */}
          {(p.parle ?? 0) > 0.04
            ? <ellipse cx={0} cy={-650} rx={14 + 6 * Math.min(1, p.parle!)} ry={3 + 15 * Math.min(1, p.parle!)} fill="#5a1f2a" />
            : joie
            ? <path d="M-26 -660 Q0 -618 26 -660 Z" fill="#5a1f2a" stroke="#5a1f2a" strokeWidth={3} strokeLinejoin="round" />
            : concentre
              ? <g><ellipse cx={4} cy={-648} rx={8} ry={6} fill="#5a1f2a" /><ellipse cx={14} cy={-644} rx={6} ry={4} fill="#ff8aa0" /></g>
              : <path d="M-20 -652 Q0 -638 20 -652" stroke="#5a1f2a" strokeWidth={5} strokeLinecap="round" fill="none" />}
          <ellipse cx={8} cy={-680} rx={11} ry={9} fill="#e49b78" />
          {/* yeux + lunettes */}
          {[-28, 28].map((ex) => <g key={ex}>
            <ellipse cx={ex + px} cy={-702 + py} rx={6} ry={8 * blink} fill="#1b1730" />
            <circle cx={ex} cy={-702} r={21} fill="rgba(255,255,255,0.14)" stroke="#2a2440" strokeWidth={5} />
            <path d={`M${ex - 16} ${-738 + brow} Q${ex} ${-746 + brow - (concentre && ex > 0 ? -4 : 0)} ${ex + 16} ${-738 + brow}`} stroke="#a9501f" strokeWidth={6} strokeLinecap="round" fill="none" />
          </g>)}
          <line x1={-7} y1={-702} x2={7} y2={-702} stroke="#2a2440" strokeWidth={5} />
          {/* casquette plate (tweed) */}
          <g transform={etat === 'fete' ? `translate(0 ${-40 * Math.abs(Math.sin(t * 7))}) rotate(${10 * Math.sin(t * 7)} 0 -760)` : undefined}>
            <path d="M-86 -738 Q-80 -800 0 -804 Q84 -800 92 -740 Q0 -760 -86 -738 Z" fill="#4d5b7c" />
            {[[-40, -778], [-6, -786], [30, -780], [58, -764], [-64, -758]].map(([cx2, cy2], i) => <circle key={i} cx={cx2} cy={cy2} r={3} fill="#6b7aa0" />)}
            <path d="M40 -742 Q110 -746 128 -732 Q100 -724 40 -730 Z" fill="#38425e" />
            <circle cx={0} cy={-800} r={6} fill="#38425e" />
          </g>
        </g>
        {/* bras droit + pinceau (cinématique inverse) */}
        <g>
          <line x1={SHOULDER[0]} y1={SHOULDER[1]} x2={arm.e[0]} y2={arm.e[1]} stroke="#e3a92b" strokeWidth={42} strokeLinecap="round" />
          <line x1={arm.e[0]} y1={arm.e[1]} x2={arm.hand[0]} y2={arm.hand[1]} stroke="#d99a1e" strokeWidth={36} strokeLinecap="round" />
          <line x1={arm.hand[0]} y1={arm.hand[1]} x2={arm.tip[0]} y2={arm.tip[1]} stroke="#8b5a2b" strokeWidth={9} strokeLinecap="round" />
          <circle cx={arm.tip[0]} cy={arm.tip[1]} r={10} fill={couleur} stroke="#2a2440" strokeWidth={2} data-testid="pinceau" />
          {/* main : paume + pouce qui suit l'angle du pinceau (on voit le poignet tourner) */}
          <circle cx={arm.hand[0]} cy={arm.hand[1]} r={20} fill="#f1c7a1" />
          <circle cx={arm.hand[0] + Math.cos((pose.ang - 70) * Math.PI / 180) * 16} cy={arm.hand[1] + Math.sin((pose.ang - 70) * Math.PI / 180) * 16} r={9} fill="#e8b48f" />
          <path d={`M${arm.hand[0] - 14} ${arm.hand[1] + 6} q 14 10 28 0`} stroke="#d49a76" strokeWidth={3} fill="none" />
        </g>
      </g>
    </g>
  );
};

/** Position du bout du pinceau dans le cadre 1080×1920 (pour les tests et les effets). */
export function pinceauMonde(p: PeintreProps): [number, number] {
  const r = animer(p), w = rot(r.tip, r.lean);
  return [w[0] + r.x, w[1] + r.y];
}
