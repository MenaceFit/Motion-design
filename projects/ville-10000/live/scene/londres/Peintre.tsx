// Le Gentleman de Londres : personnage original (haut-de-forme, monocle à chaînette dorée, moustache en guidon,
// redingote bleu nuit, gilet bordeaux à boutons d'or, guêtres blanches, gants blancs, pinceau laqué noir à viroles dorées).
// Tout est calculé à chaque image, avec un squelette lissé par des ressorts (aucun saut) :
//  - il MARCHE vraiment : jambes articulées (hanche, genou, cheville), pas calés sur la distance parcourue (les pieds ne
//    glissent pas), petit balancement du corps et du bras qui tient la palette ;
//  - pinceau : le bout suit le point peint sur la toile, la main tapote, le poignet tourne ; une traînée de peinture et
//    des paillettes dorées suivent le geste ; avant de peindre il fait un moulinet de pinceau ;
//  - recul pour admirer (main au menton, pouce levé), coup de chapeau pour saluer, saut de joie aux objectifs ;
//  - clignement des yeux, reflet qui passe sur le monocle, bouche synchronisée sur la voix.
import {ZONE} from './Panneaux';
import React from 'react';

export type PeintreEtat = 'repos' | 'accueil' | 'peinture' | 'admire' | 'salut' | 'fete';
export type PeintreProps = {
  t: number;                 // secondes
  etat: PeintreEtat;
  k: number;                 // progression 0..1 de l'état
  cible: [number, number] | null;   // point visé par le pinceau (coordonnées du cadre 1080×1920)
  cibleAvance?: ((s: number) => [number, number]) | null;   // le point que peindra le pinceau dans s secondes (trajet connu à l'avance)
  couleur: string;           // peinture au bout du pinceau
  regard?: [number, number] | null; // ce que regarde le gentleman (sinon : le pinceau ou les spectateurs)
  parle?: number;            // 0..1 : volume de la voix en ce moment (bouche synchronisée sur l'audio)
  hoche?: number;            // 0..1 : petit hochement de tête (un commentaire vient d'arriver)
  public?: boolean;          // il parle au public : il regarde la caméra
};

const SOL_Y = 1700;                               // les pieds
const EPAULE: [number, number] = [60, -556];      // épaule droite (bras du pinceau), repère du corps
const EPAULE_G: [number, number] = [-52, -552];   // épaule gauche (palette)
const L1 = 150, L2 = 138, BRP = 262;              // bras, avant-bras, pinceau (long pinceau d'artiste : il atteint toute la grande toile)
const HANCHE_Y = -345, CUISSE = 172, TIBIA = 158, CHEVILLE = 18;
const PAS = 72;                                   // longueur d'un demi-pas (px)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
const rot = ([px, py]: [number, number], deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [px * c - py * s, px * s + py * c];
};

/** bras : épaule -> main (2 os, coude vers le bas), pinceau tenu avec l'angle donné */
function ikBras(s: [number, number], t: [number, number], deg: number, l1 = L1, l2 = L2, br = BRP) {
  let dx = t[0] - s[0], dy = t[1] - s[1];
  let d = Math.hypot(dx, dy);
  const dmax = l1 + l2 - 1, dmin = Math.abs(l1 - l2) + 24;
  if (d > dmax) {dx *= dmax / d; dy *= dmax / d; d = dmax;}
  if (d < dmin) {dx *= dmin / d; dy *= dmin / d; d = dmin;}
  const th = Math.atan2(dy, dx), a1 = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const e: [number, number] = [s[0] + Math.cos(th + a1) * l1, s[1] + Math.sin(th + a1) * l1];
  const hand: [number, number] = [s[0] + dx, s[1] + dy];
  const a = (deg * Math.PI) / 180;
  return {e, hand, tip: [hand[0] + Math.cos(a) * br, hand[1] + Math.sin(a) * br] as [number, number]};
}
/** jambe : hanche -> cheville, genou vers l'avant (+x) */
function ikJambe(h: [number, number], f: [number, number]) {
  let dx = f[0] - h[0], dy = f[1] - h[1];
  let d = Math.hypot(dx, dy);
  const dmax = CUISSE + TIBIA - 0.5;
  if (d > dmax) {dx *= dmax / d; dy *= dmax / d; d = dmax;}
  const th = Math.atan2(dy, dx), a1 = Math.acos(clamp((CUISSE * CUISSE + d * d - TIBIA * TIBIA) / (2 * CUISSE * d), -1, 1));
  return {genou: [h[0] + Math.cos(th - a1) * CUISSE, h[1] + Math.sin(th - a1) * CUISSE] as [number, number], cheville: [h[0] + dx, h[1] + dy] as [number, number]};
}

// ------------------------------------------------------------------ mouvement lissé (ressorts amortis)
type Ressort = {v: number; vit: number};
const R0 = (v: number): Ressort => ({v, vit: 0});
function suivre(r: Ressort, but: number, w: number, dt: number) {
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;        // sous-pas : stable même à 15 images/s
  for (let i = 0; i < n; i++) {r.vit += (w * w * (but - r.v) - 2 * w * r.vit) * h; r.v += r.vit * h;}
}
export type PoseRig = {x: number; y: number; lean: number; e: [number, number]; hand: [number, number]; tip: [number, number]; ang: number;
  pas: number; marche: number; chapeau: number; mainG: [number, number]; eG: [number, number]; jambes: {genou: [number, number]; cheville: [number, number]; leve: number}[]};
const rig = {vc: [0, 0] as [number, number], pc: null as [number, number] | null, t: -1, x: R0(270), lean: R0(0), hx: R0(150), hy: R0(-420), ang: R0(70), pas: 0, marche: R0(0), chapeau: R0(0),
  pose: null as PoseRig | null, trace: [] as {x: number; y: number; t: number}[], dernierPas: 0, pasJoues: 0, wm: 30};
/** pas posés (pour le son des pas) : compteur qui augmente à chaque pied qui touche le sol */
export const pasPoses = () => rig.pasJoues;

/** où se tient le gentleman (x des pieds), selon ce qu'il fait */
// (coordonnées « atelier » : la toile commence à ZONE.toile.x = 551 et fait 574 de côté)
function station({t, etat, k, cible}: PeintreProps) {
  const TX = ZONE.toile.x;
  // il reste planté devant le chevalet pendant les 2 s de peinture (comme la référence) : le long pinceau et le buste
  // qui se penche atteignent toute la toile. (Se décaler d'un bord à l'autre à chaque passage : le corps, plus lent que
  // le pinceau, était toujours en retard et le bout du pinceau restait loin de la peinture.)
  if (etat === 'peinture' && cible) return TX - 128;
  if (etat === 'accueil') return TX - 190;
  // rythme rapide (un portrait toutes les ~4 s) : il reste devant la toile, il ne fait plus d'allers-retours
  if (etat === 'admire') return TX - 190 - 14 * ease(k * 3);      // se redresse à peine pour admirer
  if (etat === 'salut') return TX - 190;
  if (etat === 'fete') return TX - 250;
  const g = geste(t);
  return g.n === 0 ? [245, 320, 270, 305][Math.floor(t / GESTE) % 4] : 290 + 12 * g.n;   // au repos : cent pas, puis un geste sur place
}

// Au repos (personne dans la file), un geste toutes les 6 s : il fait les cent pas, salue le public, montre la toile,
// soulève son chapeau, lisse sa moustache. Les transitions passent par les ressorts : aucun geste ne « saute ».
const GESTE = 6;
export const GESTES = ['cent pas', 'salue', 'montre la toile', 'coup de chapeau', 'moustache'] as const;
export function geste(t: number) {const n = Math.floor(t / GESTE) % GESTES.length; return {n, u: (t % GESTE) / GESTE, nom: GESTES[n]};}

/** pose voulue du bras du pinceau (repère du corps) */
function voulu({t, etat, k, cible}: PeintreProps, bx: number, by: number, lean: number) {
  const toLocal = (w: [number, number]): [number, number] => rot([w[0] - bx, w[1] - by], -lean);
  if (etat === 'peinture' && cible) {
    const ph = t * Math.PI * 2 * 3.4;                                   // tapotements (~3 par seconde, doux)
    const tl = toLocal(cible);
    const th = Math.atan2(tl[1] - EPAULE[1], tl[0] - EPAULE[0]) * 180 / Math.PI;
    const ang = clamp(th * 0.75 - 6, -70, 45) + 7 * Math.sin(t * 2 * Math.PI * 1.3);   // le poignet tourne doucement
    const a = ang * Math.PI / 180, poke = -4 + 6 * Math.sin(ph);
    const tip: [number, number] = [tl[0] + Math.cos(a) * poke + 4 * Math.sin(ph * 0.5), tl[1] + Math.sin(a) * poke];
    return {hand: [tip[0] - Math.cos(a) * BRP, tip[1] - Math.sin(a) * BRP] as [number, number], ang, w: 22};
  }
  if (etat === 'accueil') {                                             // moulinet de pinceau avant de peindre
    const a = t * Math.PI * 2 * 1.6;
    return {hand: [150 + 22 * Math.cos(a), -690 + 22 * Math.sin(a)] as [number, number], ang: -60 + 30 * Math.sin(a), w: 14};
  }
  if (etat === 'salut') return {hand: [38, -748] as [number, number], ang: -100, w: 12};                         // coup de chapeau
  if (etat === 'admire') return k < 0.5 ? {hand: [58, -612] as [number, number], ang: -40, w: 9}                 // main au menton
    : {hand: [150, -700 - 8 * Math.sin(t * 6)] as [number, number], ang: -78, w: 10};                           // pouce levé
  if (etat === 'fete') return {hand: [120, -790] as [number, number], ang: -85 + 22 * Math.sin(t * 9), w: 12};
  const g = geste(t), dedans = g.u > 0.12 && g.u < 0.82;                // le geste occupe le milieu de sa fenêtre
  if (dedans && g.n === 1) return {hand: [122 + 10 * Math.sin(t * 7), -808] as [number, number], ang: -100 + 24 * Math.sin(t * 7), w: 9};       // salue
  if (dedans && g.n === 2) return {hand: [196, -650 + 6 * Math.sin(t * 2.4)] as [number, number], ang: -14 + 5 * Math.sin(t * 2.4), w: 8};   // montre la toile
  if (dedans && g.n === 3) return {hand: [38, -748] as [number, number], ang: -100, w: 8};                                                   // coup de chapeau
  if (dedans && g.n === 4) return {hand: [62 + 8 * Math.sin(t * 5), -626] as [number, number], ang: -32, w: 9};                              // lisse sa moustache
  return {hand: [130 + 6 * Math.sin(t * 1.3), -420 + 5 * Math.sin(t * 1.7)] as [number, number], ang: 72 + 4 * Math.sin(t * 0.9), w: 6}; // repos
}

/** avance le squelette jusqu'à l'instant p.t (une seule fois par image) et renvoie la pose lissée */
export function animer(p: PeintreProps): PoseRig {
  if (rig.pose && rig.t === p.t) return rig.pose;
  // pas plus de 1/30 s par image : après un gel de la page, le mouvement reprend au lieu de faire un bond
  const dt = rig.t < 0 ? 1 / 30 : clamp(p.t - rig.t, 0, 1 / 30);
  rig.t = p.t;
  const {t, etat} = p;
  const x0 = rig.x.v;
  suivre(rig.x, station(p), 3.0, dt);
  const vx = dt > 0 ? (rig.x.v - x0) / dt : 0;
  suivre(rig.marche, clamp(Math.abs(vx) / 55), 8, dt);
  const m = clamp(rig.marche.v);
  const avant = rig.pas;
  rig.pas += Math.PI * Math.abs(rig.x.v - x0) / PAS;                   // la phase avance avec la distance : pieds sans glisser
  if (Math.floor(rig.pas / Math.PI) !== Math.floor(avant / Math.PI) && m > 0.25) rig.pasJoues++;
  // il se penche vers la toile quand le point à peindre est loin (haut et à droite de la grande toile)
  const loin = etat === 'peinture' && p.cible ? clamp((Math.hypot(p.cible[0] - (rig.x.v + 60), p.cible[1] - (SOL_Y - 556)) - 400) / 14, 0, 10) : 0;
  suivre(rig.lean, etat === 'peinture' ? 3 + loin + 1.5 * Math.sin(t * 3) : etat === 'salut' ? 6 : m * 3 * Math.sign(vx || 1), 5, dt);
  const saut = etat === 'fete' ? 70 * Math.abs(Math.sin(t * 7)) : 0;
  const y = SOL_Y - saut - m * 7 * Math.abs(Math.sin(rig.pas));
  // anticipation : la main vise là où sera le point peint (un ressort amorti traîne de 2·v/w derrière une cible qui avance)
  let pa = p;
  if (etat === 'peinture' && p.cible && p.cibleAvance) {
    // trajet connu : la main vise le point du trajet où sera le pinceau dans 2/w s (le retard du ressort). La cible
    // reste SUR le trajet, même aux demi-tours : ni saut ni à-coup, et le bout du pinceau retombe sur le point peint
    // quelle que soit la vitesse (peinture de 1 s à 5 s)
    pa = {...p, cible: p.cibleAvance(2 / rig.wm)};
    rig.pc = null; rig.vc = [0, 0];
  } else if (etat === 'peinture' && p.cible) {
    if (rig.pc && dt > 0) {const k = 0.22; rig.vc = [rig.vc[0] * (1 - k) + (p.cible[0] - rig.pc[0]) / dt * k, rig.vc[1] * (1 - k) + (p.cible[1] - rig.pc[1]) / dt * k];}
    rig.pc = p.cible;
    const sp = Math.hypot(rig.vc[0], rig.vc[1]), cap = sp > 2500 ? 2500 / sp : 1;   // un saut (nouvelle couche) n'est pas une vitesse
    const av = 2 / rig.wm * cap;                                        // retard d'un ressort amorti à vitesse constante : 2·v/w
    // avance plafonnée : au demi-tour, la vitesse s'inverse et une avance non bornée ferait bondir la main
    let ax = rig.vc[0] * av, ay = rig.vc[1] * av; const la = Math.hypot(ax, ay); if (la > 100) {ax *= 100 / la; ay *= 100 / la;}   // (100 : grande toile)
    pa = {...p, cible: [p.cible[0] + ax, p.cible[1] + ay]};
  } else {rig.pc = null; rig.vc = [0, 0];}
  const v = voulu(pa, rig.x.v, y, rig.lean.v);
  // réactif quand la main suit le trait, plus doux quand elle doit aller loin (nouvelle couche, changement d'action)
  const loinMain = Math.hypot(v.hand[0] - rig.hx.v, v.hand[1] - rig.hy.v);
  const wm = etat === 'peinture' && p.cible ? 15 + 23 * clamp(1 - (loinMain - 70) / 90) : v.w;   // continu : jamais d'à-coup (plus raide : grande toile, pinceau plus rapide)
  rig.wm = wm;
  suivre(rig.hx, v.hand[0], wm, dt); suivre(rig.hy, v.hand[1], wm, dt); suivre(rig.ang, v.ang, v.w * 0.9, dt);
  const gc = geste(t), chapeauGeste = etat === 'repos' && gc.n === 3 && gc.u > 0.22 && gc.u < 0.7 ? 1 : 0;
  suivre(rig.chapeau, etat === 'salut' ? 1 : etat === 'fete' ? 0.6 : chapeauGeste, 7, dt);
  const arm = ikBras(EPAULE, [rig.hx.v, rig.hy.v], rig.ang.v);
  // bras gauche (palette) : balancé par la marche
  const mainG: [number, number] = [-66 - 26 * m * Math.sin(rig.pas), -418 + 6 * Math.sin(t * 1.4)];
  const bg = ikBras(EPAULE_G, mainG, 0, 120, 112, 0);
  // jambes : un pied en l'air pendant que l'autre pousse
  const jambes = [0, 1].map((i) => {
    const ph = rig.pas + i * Math.PI, dir = Math.sign(vx) || 1;
    const baseX = i === 0 ? 26 : -24;
    const fx = baseX - m * (PAS / 2) * Math.cos(ph) * dir;
    const leve = m * 30 * Math.max(0, Math.sin(ph));
    // le corps monte et descend à chaque pas : les pieds, eux, restent au sol (repère du corps : sol = SOL_Y - y - saut)
    const sol = SOL_Y - y - saut;
    return {...ikJambe([i === 0 ? 14 : -14, HANCHE_Y], [fx, sol - CHEVILLE - leve]), leve};
  });
  rig.pose = {x: rig.x.v, y, lean: rig.lean.v, e: arm.e, hand: arm.hand, tip: arm.tip, ang: rig.ang.v, pas: rig.pas, marche: m,
    chapeau: rig.chapeau.v, mainG: bg.hand, eG: bg.e, jambes};
  // traînée du pinceau (repère de l'écran) pendant qu'il peint ou fait son moulinet
  const w = rot(arm.tip, rig.lean.v);
  if (etat === 'peinture' || etat === 'accueil') {rig.trace.push({x: w[0] + rig.x.v, y: w[1] + y, t}); if (rig.trace.length > 22) rig.trace.shift();}
  else if (rig.trace.length) rig.trace.splice(0, 2);
  return rig.pose;
}
export function peintrePose(p: PeintreProps) {const r = animer(p); return {x: r.x, y: r.y, lean: r.lean};}

/** Bouche et coin haut-droit du chapeau dans le cadre 1080×1920 : la bulle de BD s'y accroche (même calcul que le dessin). */
export function teteMonde(p: PeintreProps): {bouche: [number, number]; chapeau: [number, number]} {
  const r = animer(p), breath = 1 + 0.012 * Math.sin(p.t * 2.2);
  const tete = ([lx, ly]: [number, number]): [number, number] => {
    const hx = 10 + (lx - 10) * 1.32, hy = -598 + (ly + 598) * 1.32;          // la tête est dessinée à 1,32
    const w = rot([hx, -330 + (hy + 330) * breath], r.lean);
    return [w[0] + r.x, w[1] + r.y];
  };
  return {bouche: tete([40, -628]), chapeau: tete([56 + r.chapeau * 26, -870 - r.chapeau * 56])};
}

/** Position du bout du pinceau dans le cadre 1080×1920 (pour les tests et les effets). */
export function pinceauMonde(p: PeintreProps): [number, number] {
  const r = animer(p), w = rot(r.tip, r.lean);
  return [w[0] + r.x, w[1] + r.y];
}

// ------------------------------------------------------------------ dessin
const NUIT = '#1e2752', NUIT_F = '#141a3a', BORDEAUX = '#7c1d2c', OR = '#e2b13c', PEAU = '#f4cfae', GRIS = '#3a3d55';
const Pinceau: React.FC<{hand: [number, number]; ang: number; couleur: string}> = ({hand, ang, couleur}) => (
  <g transform={`translate(${hand[0]} ${hand[1]}) rotate(${ang})`}>
    {/* manche laqué noir, embout doré */}
    <path d={`M-34 -5 L${BRP - 62} -4 L${BRP - 62} 4 L-34 5 Q-44 0 -34 -5 Z`} fill="#141018" />
    <path d={`M-30 -2.5 L${BRP - 70} -2 `} stroke="#5b5470" strokeWidth={1.5} opacity={0.8} />
    <circle cx={-40} cy={0} r={6} fill={OR} stroke="#9b6f14" strokeWidth={1.5} />
    {[8, 40, 72].map((x) => <rect key={x} x={x} y={-6} width={5} height={12} rx={1.5} fill={OR} />)}
    {/* virole dorée ciselée */}
    <path d={`M${BRP - 64} -6.5 L${BRP - 34} -5 L${BRP - 34} 5 L${BRP - 64} 6.5 Z`} fill="url(#gentleman-or)" stroke="#9b6f14" strokeWidth={1} />
    <path d={`M${BRP - 58} -5 L${BRP - 58} 5 M${BRP - 48} -5 L${BRP - 48} 5`} stroke="#fff3c4" strokeWidth={1.2} opacity={0.8} />
    {/* poils effilés chargés de peinture */}
    <path d={`M${BRP - 34} -5.5 Q${BRP - 12} -7 ${BRP + 2} 0 Q${BRP - 12} 7 ${BRP - 34} 5.5 Z`} fill="#d7b98a" />
    <path d={`M${BRP - 20} -5 Q${BRP - 6} -5 ${BRP + 3} 0 Q${BRP - 6} 5 ${BRP - 20} 5 Z`} fill={couleur} />
  </g>
);

/** traînée de peinture + paillettes dorées derrière le bout du pinceau (repère de l'écran) */
export const TraineePinceau: React.FC<{couleur: string; t: number}> = ({couleur, t}) => {
  const tr = rig.trace;
  if (tr.length < 3) return null;
  const n = tr.length;
  return (
    <g data-testid="trainee" style={{pointerEvents: 'none'}}>
      {tr.slice(1).map((p, i) => {const q = tr[i], f = (i + 1) / n;
        return <line key={i} x1={q.x} y1={q.y} x2={p.x} y2={p.y} stroke={couleur} strokeWidth={2 + 9 * f} strokeLinecap="round" opacity={0.08 + 0.5 * f * f} />;})}
      {tr.filter((_, i) => i % 4 === 2).map((p, i) => {const s = 2 + 2.5 * Math.abs(Math.sin(t * 9 + i * 1.7));
        return <path key={`e${i}`} d={`M${p.x} ${p.y - s * 2} L${p.x + s * 0.6} ${p.y} L${p.x} ${p.y + s * 2} L${p.x - s * 0.6} ${p.y} Z`} fill="#ffe38a" opacity={0.5 + 0.4 * Math.sin(t * 7 + i)} />;})}
    </g>
  );
};

export const Peintre: React.FC<PeintreProps> = (p) => {
  const {t, etat, cible, couleur} = p;
  const pose = animer(p);
  const {x, y, lean} = pose;
  const breath = 1 + 0.012 * Math.sin(t * 2.2);
  const nod = 7 * (p.hoche ?? 0) * Math.sin((p.hoche ?? 0) * Math.PI * 4);
  const bob = (etat === 'peinture' ? 1.2 * Math.sin(t * 9) : 2 * Math.sin(t * Math.PI * 1.6)) + nod;
  const blink = (t % 3.9) < 0.12 || (t % 10.7) < 0.1 ? 0.12 : 1;
  const toLocal = (w: [number, number]): [number, number] => rot([w[0] - x, w[1] - y], -lean);
  const tete: [number, number] = [10, -664];
  const look = p.regard ? toLocal(p.regard) : etat === 'peinture' && cible ? toLocal(cible) : etat === 'salut' ? toLocal([760, 700]) : [tete[0] + 300, tete[1] + 260];
  const lv = [look[0] - tete[0], look[1] - tete[1]], ln = Math.hypot(lv[0], lv[1]) || 1;
  const ex = p.public ? 0.8 : (lv[0] / ln) * 3.5, ey = p.public ? 1.2 : (lv[1] / ln) * 3.5;
  const joie = etat === 'admire' || etat === 'fete' || etat === 'accueil' || etat === 'salut';
  const concentre = etat === 'peinture';
  const sourcil = joie ? -6 : concentre ? 3 : 0;
  const parle = Math.min(1, p.parle ?? 0);
  const reflet = ((t * 0.35) % 1);                                         // reflet qui passe sur le monocle
  const ch = pose.chapeau;                                                 // 0 : sur la tête ; 1 : soulevé (coup de chapeau)
  const [jA, jB] = pose.jambes;
  const Jambe = ({j, avant}: {j: typeof jA; avant: boolean}) => {
    const hx = avant ? 14 : -14, hy = HANCHE_Y;
    const sp = Math.atan2(j.cheville[1] - j.genou[1], j.cheville[0] - j.genou[0]) * 180 / Math.PI - 90;   // inclinaison du tibia
    return (
      <g>
        <line x1={hx} y1={hy} x2={j.genou[0]} y2={j.genou[1]} stroke={avant ? GRIS : '#2d3046'} strokeWidth={50} strokeLinecap="round" />
        <line x1={j.genou[0]} y1={j.genou[1]} x2={j.cheville[0]} y2={j.cheville[1]} stroke={avant ? GRIS : '#2d3046'} strokeWidth={44} strokeLinecap="round" />
        {/* rayures du pantalon */}
        <line x1={hx + 8} y1={hy + 8} x2={j.genou[0] + 8} y2={j.genou[1]} stroke="#55597a" strokeWidth={2} opacity={0.7} />
        <line x1={j.genou[0] + 7} y1={j.genou[1]} x2={j.cheville[0] + 7} y2={j.cheville[1] - 20} stroke="#55597a" strokeWidth={2} opacity={0.7} />
        <g transform={`translate(${j.cheville[0]} ${j.cheville[1]}) rotate(${sp * 0.35 - j.leve * 0.4})`}>
          <rect x={-22} y={-26} width={44} height={26} rx={6} fill="#f3efe6" />                  {/* guêtre */}
          <circle cx={14} cy={-14} r={2.6} fill="#b9b2a3" />
          <path d="M-26 -2 Q-26 -12 -10 -12 L30 -10 Q52 -8 54 6 Q54 14 40 14 L-22 14 Q-30 12 -26 -2 Z" fill="#0f0d14" />   {/* richelieu */}
          <path d="M6 -6 Q34 -8 46 2" stroke="#4a4560" strokeWidth={3} fill="none" opacity={0.8} />
        </g>
      </g>
    );
  };
  return (
    <g data-testid="peintre" transform={`translate(${x} ${y}) rotate(${lean} 0 0)`}>
      <defs>
        <linearGradient id="gentleman-or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1b0" /><stop offset="0.45" stopColor="#e9b843" /><stop offset="1" stopColor="#a8761a" /></linearGradient>
        <linearGradient id="gentleman-soie" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0d0b12" /><stop offset="0.3" stopColor="#3a3550" /><stop offset="0.45" stopColor="#141119" /><stop offset="1" stopColor="#0d0b12" /></linearGradient>
        <radialGradient id="gentleman-verre" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#ffffff" stopOpacity="0.55" /><stop offset="1" stopColor="#bfe3ff" stopOpacity="0.12" /></radialGradient>
      </defs>
      {/* ombre au sol (suit les pieds, pas le saut) */}
      <ellipse cx={0} cy={SOL_Y - y + 6} rx={110 - (SOL_Y - y) * 0.4} ry={16} fill="#000" opacity={0.28} />
      <g transform={`translate(0 -330) scale(1 ${breath}) translate(0 330)`}>
        {/* bras gauche + palette (derrière) */}
        <line x1={EPAULE_G[0]} y1={EPAULE_G[1]} x2={pose.eG[0]} y2={pose.eG[1]} stroke={NUIT_F} strokeWidth={38} strokeLinecap="round" />
        <line x1={pose.eG[0]} y1={pose.eG[1]} x2={pose.mainG[0]} y2={pose.mainG[1]} stroke={NUIT_F} strokeWidth={34} strokeLinecap="round" />
        <g transform={`translate(${pose.mainG[0] - 4} ${pose.mainG[1] + 4}) rotate(${-14 + 4 * Math.sin(t * 1.4)})`}>
          <path d="M-66 0 Q-64 -42 0 -44 Q66 -42 68 0 Q64 38 0 36 Q-22 36 -20 18 Q-16 4 -36 9 Q-64 17 -66 0 Z" fill="#c9905a" stroke="#7d5127" strokeWidth={3} />
          {['#e23d5a', '#3b8ff0', '#f5c542', '#3fbf6f', '#9b6bff', '#f7f2e8'].map((c, i) => <circle key={c} cx={-38 + i * 16} cy={-20 + (i % 2) * 15} r={8} fill={c} />)}
          <circle cx={4} cy={4} r={12} fill="#ffffff" stroke="#e8dcc8" strokeWidth={2} />
        </g>
        <circle cx={pose.mainG[0]} cy={pose.mainG[1]} r={17} fill="#f7f4ee" stroke="#d9d2c4" strokeWidth={2} />
        {/* pans de la queue-de-pie (derrière les jambes) */}
        <path d="M-50 -420 Q-86 -320 -80 -226 L-46 -232 Q-40 -320 -18 -408 Z" fill={NUIT_F} />
      </g>
      {/* jambes hors de la respiration : les pieds restent posés */}
      <Jambe j={jB} avant={false} />
      <Jambe j={jA} avant />
      <g transform={`translate(0 -330) scale(1 ${breath}) translate(0 330)`}>
        {/* bassin */}
        <path d="M-44 -414 L42 -414 L40 -334 L-42 -334 Z" fill={GRIS} />
        {/* redingote */}
        <path d="M-70 -562 Q-80 -480 -64 -398 L-30 -392 L-8 -456 L-2 -560 Z" fill={NUIT} />
        <path d="M70 -562 Q78 -480 62 -398 L36 -394 L30 -460 L22 -560 Z" fill={NUIT} />
        {/* chemise, gilet bordeaux, boutons d'or, chaîne de montre */}
        <path d="M-6 -566 L26 -566 L22 -520 L4 -520 Z" fill="#fbf7ef" />
        <path d="M-10 -540 L32 -540 L38 -404 L12 -390 L-14 -404 Z" fill={BORDEAUX} />
        <path d="M-10 -540 L10 -470 L32 -540" stroke="#5a1220" strokeWidth={3} fill="none" opacity={0.6} />
        {[-506, -476, -446, -418].map((by, i) => <circle key={by} cx={12 + i * 1.2} cy={by} r={4} fill={OR} stroke="#8f6512" strokeWidth={1} />)}
        <path d="M13 -476 Q30 -458 48 -470" stroke={OR} strokeWidth={2.5} fill="none" />
        <circle cx={48} cy={-470} r={4} fill={OR} />
        {/* revers de la redingote */}
        <path d="M-4 -562 L-12 -512 L-30 -470 L-24 -520 Z" fill={NUIT_F} />
        <path d="M24 -562 L30 -512 L42 -474 L40 -524 Z" fill={NUIT_F} />
        <path d="M44 -528 L58 -532 L56 -520 Z" fill="#fbf7ef" />               {/* pochette */}
        {/* lavallière bordeaux + épingle d'or */}
        <path d="M-4 -572 Q10 -560 26 -572 L22 -546 Q10 -538 0 -546 Z" fill="#9c2638" />
        <circle cx={11} cy={-556} r={3.6} fill={OR} />
        {/* cou + tête */}
        <rect x={-4} y={-600} width={30} height={34} rx={8} fill="#e8b994" />
        {/* tête un peu plus grande que nature (style illustré, lisible sur téléphone) */}
        <g transform={`rotate(${bob} 10 -600) translate(10 -598) scale(1.32) translate(-10 598)`}>
          <circle cx={-30} cy={-662} r={13} fill="#e8b994" />                    {/* oreille */}
          <ellipse cx={tete[0]} cy={tete[1]} rx={52} ry={62} fill={PEAU} />
          {/* cheveux gominés (visibles quand il soulève son chapeau) */}
          <path d="M-42 -690 Q-40 -732 8 -734 Q56 -732 60 -700 Q44 -716 10 -718 Q-22 -716 -42 -690 Z" fill="#8a7a6b" />
          <path d="M-20 -722 Q10 -730 40 -720" stroke="#a8998a" strokeWidth={2} fill="none" />
          {/* favoris poivre et sel */}
          <path d="M-40 -700 Q-48 -650 -30 -612 Q-22 -630 -24 -680 Z" fill="#6b5a4a" />
          <path d="M-34 -712 Q0 -735 52 -712 Q30 -722 -34 -712 Z" fill="#6b5a4a" />
          {/* joues */}
          <circle cx={42} cy={-640} r={11} fill="#f2a5a0" opacity={0.55} />
          {/* yeux (le regard suit le pinceau), sourcils */}
          <ellipse cx={4 + ex} cy={-680 + ey} rx={5} ry={7 * blink} fill="#1d1832" />
          <ellipse cx={34 + ex} cy={-679 + ey} rx={5.5} ry={7.5 * blink} fill="#1d1832" />
          <path d={`M-6 ${-697 + sourcil} Q4 ${-704 + sourcil} 14 ${-698 + sourcil}`} stroke="#4d3f33" strokeWidth={4.5} strokeLinecap="round" fill="none" />
          <path d={`M24 ${-699 + sourcil - (concentre ? -3 : 0)} Q35 ${-707 + sourcil} 46 ${-700 + sourcil}`} stroke="#4d3f33" strokeWidth={4.5} strokeLinecap="round" fill="none" />
          {/* nez */}
          <path d="M44 -674 Q62 -660 50 -652 Q44 -650 40 -654" fill="#eab896" stroke="#d99f7c" strokeWidth={2} />
          {/* bouche (synchronisée sur la voix) */}
          {parle > 0.04
            ? <ellipse cx={38} cy={-626} rx={8 + 4 * parle} ry={2 + 9 * parle} fill="#5a1f2a" />
            : <path d={joie ? 'M28 -630 Q38 -618 48 -630' : 'M30 -628 Q38 -624 46 -628'} stroke="#5a1f2a" strokeWidth={4} strokeLinecap="round" fill="none" />}
          {/* moustache en guidon (frémit quand il parle) */}
          <g transform={`translate(40 -642) rotate(${parle * 4 * Math.sin(t * 30)}) scale(1.35)`}>
            <path d="M0 0 Q-14 -10 -30 -2 Q-40 4 -36 -8 Q-34 -14 -28 -10 Q-16 -4 0 -6 Q16 -4 28 -10 Q34 -14 36 -8 Q40 4 30 -2 Q14 -10 0 0 Z" fill="#3b2416" />
          </g>
          {/* monocle sur l'œil avant, chaînette dorée jusqu'au gilet */}
          <path d={`M49 -670 Q${66 + 5 * Math.sin(t * 1.3)} -615 28 -560`} stroke={OR} strokeWidth={1.6} fill="none" />
          <circle cx={34} cy={-679} r={16} fill="url(#gentleman-verre)" stroke={OR} strokeWidth={4.5} />
          <path d={`M${24 + reflet * 18} -690 l6 -4`} stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={reflet < 0.6 ? 0.9 : 0} />
          {/* haut-de-forme (se soulève pour le coup de chapeau) */}
          <g transform={`translate(${ch * 26} ${-ch * 56}) rotate(${-ch * 18} 8 -716)`}>
            <ellipse cx={8} cy={-716} rx={74} ry={13} fill="#0d0b12" />
            <path d="M-38 -718 L-32 -868 Q8 -878 50 -868 L56 -718 Z" fill="url(#gentleman-soie)" />
            <rect x={-37} y={-752} width={92} height={18} fill={BORDEAUX} />
            <rect x={36} y={-753} width={12} height={20} rx={2} fill="none" stroke={OR} strokeWidth={3} />
            <ellipse cx={9} cy={-870} rx={41} ry={7} fill="#1d1a26" />
          </g>
        </g>
        {/* bras droit (manche, manchette, gant) + pinceau doré */}
        <line x1={EPAULE[0]} y1={EPAULE[1]} x2={pose.e[0]} y2={pose.e[1]} stroke={NUIT} strokeWidth={40} strokeLinecap="round" />
        <line x1={pose.e[0]} y1={pose.e[1]} x2={pose.hand[0]} y2={pose.hand[1]} stroke={NUIT} strokeWidth={34} strokeLinecap="round" />
        {(() => {const u = [pose.hand[0] - pose.e[0], pose.hand[1] - pose.e[1]], l = Math.hypot(u[0], u[1]) || 1;
          const c: [number, number] = [pose.hand[0] - u[0] / l * 16, pose.hand[1] - u[1] / l * 16];
          return <line x1={c[0] - u[0] / l * 6} y1={c[1] - u[1] / l * 6} x2={c[0] + u[0] / l * 4} y2={c[1] + u[1] / l * 4} stroke="#fbf7ef" strokeWidth={30} />;})()}
        <Pinceau hand={pose.hand} ang={pose.ang} couleur={couleur} />
        <circle cx={pose.hand[0]} cy={pose.hand[1]} r={18} fill="#f7f4ee" stroke="#d9d2c4" strokeWidth={2} />
        <circle cx={pose.hand[0] + Math.cos((pose.ang - 70) * Math.PI / 180) * 14} cy={pose.hand[1] + Math.sin((pose.ang - 70) * Math.PI / 180) * 14} r={8} fill="#f1ede4" stroke="#d9d2c4" strokeWidth={1.5} />
      </g>
    </g>
  );
};
