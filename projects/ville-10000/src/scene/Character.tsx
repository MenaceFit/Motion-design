// character-rig — personnage low-poly « chibi » animé en code (tête/corps/bras/jambes séparés).
import React, {useMemo} from 'react';
import * as THREE from 'three';
// @ts-ignore — module JS partagé
import {METIERS} from '../../shared/metiers.mjs';
// @ts-ignore
import {rng, hash} from '../../shared/city.mjs';
// @ts-ignore
import {CHEVEUX, lookParts, sanitizeLook} from '../../shared/looks.mjs';
import {clamp, squashStretch, popOut, range, EASE} from '../lib/anim';
import {toonGradient} from './materials';
import {Label} from './Label';

export type Pose = 'idle' | 'wave' | 'jump' | 'walk';
export type CharacterProps = {
  seedKey: string;            // pseudo (ou clé) -> peau, cheveux, rythme de clignement
  frame: number;              // frame courante (absolue)
  position: [number, number, number];
  rotY?: number;
  popAt?: number;             // frame d'apparition (squash & stretch)
  outAt?: number;             // frame de disparition
  pose?: Pose;
  poseAt?: number;            // frame de début de la pose (wave / jump)
  metier?: string | null;
  couleur?: string | null;    // tenue
  apparence?: Record<string, unknown> | null; // apparence peinte par le graffeur (live) — shared/looks.mjs
  ghost?: boolean;            // personnage « fantôme » translucide (place libre)
  label?: string;             // pseudo affiché au-dessus de la tête
  labelPx?: number;
  labelAt?: number;
  badge?: string;             // ex. « N°12 »
  jobChipAt?: number;         // pastille métier (emoji + nom) qui pop sous le pseudo
  accessoryAt?: number;       // les accessoires pop après le corps (follow-through)
  scale?: number;
  jumpH?: number;             // hauteur du saut de joie (unités monde)
};

const SKIN = ['#f5d0b0', '#eab892', '#d39a72', '#b07752', '#7f5236', '#f2c7a2'];
const HAIR = ['#2b1d16', '#5a3a22', '#8a5a2b', '#d9a441', '#1b1b1b', '#b5462f', '#3b2a4a'];

// géométries partagées
const G = (() => {
  const head = new THREE.IcosahedronGeometry(0.27, 1);
  const hair = new THREE.SphereGeometry(0.285, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const body = new THREE.CylinderGeometry(0.16, 0.21, 0.36, 8);
  const limb = new THREE.CapsuleGeometry(0.058, 0.17, 3, 6); limb.translate(0, -0.13, 0);
  const leg = new THREE.CapsuleGeometry(0.07, 0.13, 3, 6); leg.translate(0, -0.12, 0);
  const shoe = new THREE.SphereGeometry(0.085, 8, 5); shoe.scale(1, 0.6, 1.35);
  const hand = new THREE.IcosahedronGeometry(0.062, 0);
  const eye = new THREE.SphereGeometry(0.042, 10, 8); eye.scale(1, 1.3, 0.6);
  const spark = new THREE.SphereGeometry(0.014, 6, 4);
  const cheek = new THREE.CircleGeometry(0.045, 12);
  const mouth = new THREE.TorusGeometry(0.045, 0.012, 4, 10, Math.PI);
  mouth.rotateZ(Math.PI);
  const prim: Record<string, THREE.BufferGeometry> = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 12, 8),
    half: new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
    cone: new THREE.ConeGeometry(1, 1, 6),
    torus: new THREE.TorusGeometry(1, 0.22, 6, 16),
    arc: new THREE.TorusGeometry(1, 0.11, 6, 16, Math.PI),
    capsule: new THREE.CapsuleGeometry(0.5, 1, 3, 8),
  };
  prim.capsule.scale(2, 1 / 2, 2); // rayon 1 / longueur ~1 avec scale
  return {head, hair, body, limb, leg, shoe, hand, eye, spark, cheek, mouth, prim};
})();

const matCache = new Map<string, THREE.Material>();
// cache LRU borné : les couleurs venues des photos sont illimitées en nombre
let MAT_LIMIT = 2000;
export const setMaterialCacheLimit = (n: number) => {MAT_LIMIT = n;};
const touch = <V,>(m: Map<string, V>, k: string) => {const v = m.get(k); if (v !== undefined) {m.delete(k); m.set(k, v);} return v;};
const evict = (m: Map<string, THREE.Material>) => {while (m.size > MAT_LIMIT) {const [k, v] = m.entries().next().value!; m.delete(k); v.dispose();}};
const mat = (c: string, ghost = false, e = 0, o = 1) => {
  const k = `${c}|${ghost}|${e}|${o}`;
  if (touch(matCache, k)) return matCache.get(k)!;
  {
    if (ghost) matCache.set(k, new THREE.MeshToonMaterial({color: '#cfe0ff', emissive: '#4d74d6', emissiveIntensity: 0.55, gradientMap: toonGradient(), transparent: true, opacity: 0.5, depthWrite: false}));
    else matCache.set(k, new THREE.MeshToonMaterial({color: c, emissive: c, emissiveIntensity: e, gradientMap: toonGradient(), transparent: o < 1, opacity: o, depthWrite: o >= 1}));
  }
  const m = matCache.get(k)!;
  evict(matCache);
  return m;
};
const basicCache = new Map<string, THREE.Material>();
const basic = (c: string, opacity = 1) => {
  const k = `${c}|${opacity}`;
  if (!basicCache.has(k)) basicCache.set(k, new THREE.MeshBasicMaterial({color: c, transparent: opacity < 1, opacity, depthWrite: opacity >= 1}));
  return basicCache.get(k)!;
};

type Part = {g: string; at: string; p: number[]; r?: number[]; s: number[]; c: string; e?: number; o?: number};

export const Character: React.FC<CharacterProps> = (props) => {
  const {seedKey, frame: f, position, rotY = 0, popAt = -999, outAt, pose = 'idle', poseAt = 0, metier: metierProp, couleur, apparence, ghost = false,
    label, labelPx = 64, labelAt, badge, jobChipAt, accessoryAt, scale = 1, jumpH = 0.55} = props;
  const look = useMemo(() => {
    const r = rng(hash(...[...seedKey].map((ch) => ch.charCodeAt(0)), 31));
    return {
      skin: SKIN[Math.floor(r() * SKIN.length)], hair: HAIR[Math.floor(r() * HAIR.length)],
      blinkEvery: 70 + Math.floor(r() * 50), blinkPhase: Math.floor(r() * 60), breathe: 44 + r() * 12, phase: r() * 10,
    };
  }, [seedKey]);
  const metier = metierProp ?? (apparence ? sanitizeLook(apparence).metier : null);
  const job = metier ? (METIERS as Record<string, {label: string; emoji: string; shirt: string; pants: string; parts: Part[]}>)[metier] : undefined;
  const ap = useMemo(() => (apparence ? sanitizeLook(apparence) : null), [apparence]);
  const parts = useMemo(() => [...((job?.parts ?? []) as Part[]), ...(ap ? (lookParts(ap) as Part[]) : [])], [job, ap]);
  const shirt = couleur ?? (job ? job.shirt : ap?.tenue) ?? '#ff8a5c';
  const pants = job?.pants ?? '#34406b';

  // --- apparition / disparition ---
  const [sx, sy] = popAt > -999 ? squashStretch(f, popAt) : [1, 1];
  const outK = outAt !== undefined ? popOut(f, outAt) : 1;
  if (sx <= 0.001 || outK <= 0.001) return null;

  // --- cycles ---
  const t = f + look.phase;
  const breath = Math.sin((t / look.breathe) * Math.PI * 2);
  let bodyY = 0, bodySy = 1 + 0.025 * breath, headTilt = 0.04 * Math.sin(t / 37), lean = 0;
  let armL = -0.12 - 0.04 * breath, armR = 0.12 + 0.04 * breath, foreR = 0, legL = 0, legR = 0, rootY = 0, rootSy = 1, rootSx = 1;
  const pf = f - poseAt;
  if (pose === 'wave' && pf >= 0) {
    const up = EASE.backOut(range(pf, 0, 7));
    armR = 0.12 + up * 2.45;                         // bras levé (overshoot léger)
    foreR = up * 0.42 * Math.sin(pf * 0.62);         // va-et-vient du salut ~3 Hz
    headTilt = up * 0.12; lean = up * -0.05;
  } else if (pose === 'jump' && pf >= 0) {
    // anticipation (écrasement) -> détente (étirement) -> vol -> réception (écrasement) -> retour
    const T = pf;
    if (T < 5) {const k = Math.sin((T / 5) * Math.PI * 0.5); rootSy = 1 - 0.18 * k; rootSx = 1 + 0.12 * k; armL = -0.12 + 0.3 * k; armR = 0.12 - 0.3 * k;}
    else if (T < 19) {
      const k = (T - 5) / 14; rootY = jumpH * 4 * k * (1 - k);
      const st = clamp(1 - k * 2.2, -0.3, 1) * 0.16; rootSy = 1 + st; rootSx = 1 - st * 0.6;
      armL = -2.5; armR = 2.5; legL = 0.35; legR = -0.35;
    } else if (T < 25) {const k = Math.sin(((T - 19) / 6) * Math.PI); rootSy = 1 - 0.16 * k; rootSx = 1 + 0.1 * k; armL = -0.5 * (1 - (T - 19) / 6); armR = -armL;}
  } else if (pose === 'walk') {
    const w = Math.sin(pf * 0.4);
    legL = 0.55 * w; legR = -0.55 * w; armL = -0.1 - 0.45 * w * -1; armR = 0.1 + 0.45 * w * -1; bodyY = 0.03 * Math.abs(Math.cos(pf * 0.4));
  }
  const blink = ((f + look.blinkPhase) % look.blinkEvery) < 3 ? 0.12 : 1;

  // accessoires : pop décalé (follow-through)
  const accK = accessoryAt !== undefined ? squashStretch(f, accessoryAt)[1] : 1;
  const hairHex = ap ? (CHEVEUX as Record<string, string | null>)[ap.cheveux] : look.hair;
  const at = (where: string) => parts.filter((p) => p.at === where).map((p, i) => (
    <mesh key={`${where}${i}`} geometry={G.prim[p.g]} position={p.p as [number, number, number]} rotation={(p.r ?? [0, 0, 0]) as [number, number, number]}
      scale={p.s.map((v) => v * Math.max(0, accK)) as [number, number, number]} material={mat(p.c, ghost, p.e ?? 0, p.o ?? 1)} castShadow={!ghost && (p.o ?? 1) >= 1} />
  ));
  const hasHat = parts.some((p) => p.at === 'head' && p.p[1] > 0.15);

  const M = {
    skin: mat(look.skin, ghost), hair: mat(hairHex ?? look.hair, ghost), shirt: mat(shirt, ghost), pants: mat(pants, ghost), shoe: mat('#2a2230', ghost),
    eye: ghost ? basic('#2b3a78', 0.8) : basic('#15121c'), spark: basic('#ffffff'),
    cheek: basic('#ff8fa3', ghost ? 0.25 : 0.55),
  };
  const cast = !ghost;
  const labelK = labelAt !== undefined ? squashStretch(f, labelAt)[1] : 1;
  const chipK = jobChipAt !== undefined ? squashStretch(f, jobChipAt)[1] : 0;
  if (ghost) rootY += 0.05 + 0.05 * Math.sin(f / 9); // le fantôme lévite
  const labelLift = ghost ? rootY : rootY * 0.35; // l'étiquette suit le saut avec retard (follow-through)
  const topY = (1.22 + (hasHat ? 0.22 : 0)) * scale + labelLift * scale;

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <group scale={[sx * outK * rootSx * scale, sy * outK * rootSy * scale, sx * outK * rootSx * scale]} position={[0, rootY * scale, 0]}>
        {/* jambes (pivot hanche) */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.09, 0.3, 0]} rotation={[side < 0 ? legL : legR, 0, 0]}>
            <mesh geometry={G.leg} material={M.pants} castShadow={cast} />
            <mesh geometry={G.shoe} material={M.shoe} position={[0, -0.27, 0.03]} castShadow={cast} />
          </group>
        ))}
        <group position={[0, bodyY, 0]} rotation={[lean, 0, 0]}>
          {/* buste */}
          <mesh geometry={G.body} material={M.shirt} position={[0, 0.47, 0]} scale={[1, bodySy, 1]} castShadow={cast} />
          <group position={[0, 0.47, 0]}>{at('body')}</group>
          {/* bras (pivot épaule) */}
          <group position={[-0.2, 0.6, 0]} rotation={[0, 0, armL]}>
            <mesh geometry={G.limb} material={M.shirt} castShadow={cast} />
            <group position={[0, -0.27, 0]}><mesh geometry={G.hand} material={M.skin} />{at('handL')}</group>
          </group>
          <group position={[0.2, 0.6, 0]} rotation={[0, 0, armR]}>
            <group rotation={[0, 0, foreR]}>
              <mesh geometry={G.limb} material={M.shirt} castShadow={cast} />
              <group position={[0, -0.27, 0]} rotation={[0, 0, -armR * 0.9]}><mesh geometry={G.hand} material={M.skin} />{at('handR')}</group>
            </group>
          </group>
          {/* tête */}
          <group position={[0, 0.9 + 0.006 * breath, 0]} rotation={[0, 0, headTilt]}>
            <mesh geometry={G.head} material={M.skin} castShadow={cast} />
            {hairHex !== null && !hasHat && <mesh geometry={G.hair} material={M.hair} position={[0, 0.03, -0.03]} rotation={[-0.35, 0, 0]} castShadow={cast} />}
            {hairHex !== null && hasHat && <mesh geometry={G.hair} material={M.hair} position={[0, -0.01, -0.05]} rotation={[-0.7, 0, 0]} scale={[1, 0.8, 1]} />}
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh geometry={G.eye} material={M.eye} position={[s * 0.095, 0.02, 0.238]} scale={[1, blink, 1]} />
                {blink > 0.5 && <mesh geometry={G.spark} material={M.spark} position={[s * 0.095 + 0.014, 0.045, 0.262]} />}
                <mesh geometry={G.cheek} material={M.cheek} position={[s * 0.165, -0.06, 0.215]} rotation={[0, s * 0.55, 0]} />
              </group>
            ))}
            <mesh geometry={G.mouth} material={M.eye} position={[0, -0.075, 0.25]} />
            {at('head')}
          </group>
        </group>
        {at('root')}
      </group>
      {label && (
        <Label text={label} position={[0, topY, 0]} pxH={labelPx} scale={labelK * outK} style={ghost ? 'ghost' : 'solid'} badge={badge} />
      )}
      {job && chipK > 0.001 && (
        <Label text={`${job.emoji} ${job.label}`} position={[0, -0.04, 0.3]} pxH={labelPx * 0.8} scale={chipK * outK} style="job" anchor="top" />
      )}
    </group>
  );
};
