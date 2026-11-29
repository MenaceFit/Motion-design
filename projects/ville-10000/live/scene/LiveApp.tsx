// La Grande Place — scène temps réel du live : le graffeur peint la photo de profil de chaque nouvel abonné sur le mur,
// la laisse admirer, l'efface, puis passe au suivant. Même moteur 3D que les vidéos de la série.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {Canvas, useFrame, useThree} from '@react-three/fiber';
// @ts-ignore
import {generateCity, ringsFor} from '../../shared/city.mjs';
import {CameraRig, NightLights, Sky, Burst} from '../../src/scene/Stage';
import {CityScene} from '../../src/scene/City';
import {Character} from '../../src/scene/Character';
import {Label} from '../../src/scene/Label';
import {PALETTE, radialTex, toon} from '../../src/scene/materials';
import {EASE, clamp, lerp} from '../../src/lib/anim';
import type {City} from '../../src/scene/types';
import {Hud} from './Hud';
import {sound} from './sound';
import {Mural, WALL, monogram, sprayPoint, tagTexture, inviteTextures, brushPoint} from './Mural';
import {setLabelCacheLimit, labelCacheSize} from '../../src/scene/Label';
import {setMaterialCacheLimit} from '../../src/scene/Character';

// live de plusieurs heures : caches bornés (étiquettes, matériaux) -> mémoire GPU stable
setLabelCacheLimit(24);
setMaterialCacheLimit(240);

export const FPS = 30;
export type Look = {tenue: string; accent: string; cheveux: string; accessoires: string[]; metier: string | null; compagnon: string};
export type Item = {n: number; pseudo: string; look: Look | null; metier?: string | null; couleur?: string | null; portrait: string | null; peinture?: string | null; secours: string | null; status?: string; retire?: boolean};
export type Timings = {approche: number; peinture: number; pose: number; effacement: number};
export type Session = {abonnes: number; objectif: number; base: number; atteints: number; peints: number; spectateurs: number | null;
  likes?: number; likesObjectif?: number; likesBase?: number; likesAtteints?: number};
export type LiveState = {mode: string; connected: boolean; paused: boolean; graffeur: string; total: number; goal: number; liveFollows: number;
  scene?: 'peintre' | 'tour'; tour?: TourSnap | null;
  session?: Session; voix?: boolean; jeu?: 'portraits' | 'alterne' | 'devine';
  devine?: {manche: {id: number; d: string; masque: string; etat: 'jeu' | 'gagne' | 'perdu'; dureeS: number; resteS: number; ecouleS: number; mot: string | null;
    gagnant: {pseudo: string; points: number; s: number} | null} | null; top: {pseudo: string; points: number}[]; manches: number}; partages?: number; ambiance?: {mot: string; couleur: string} | null;
  vote?: {options: {mot: string; couleur: string}[]; compte: Record<string, number>; resteS: number; dureeS: number} | null; album?: {total: number; items: {n: number; pseudo: string; src: string}[]}; appel?: 'commentaire' | 'abonnement'; queueTotal?: number; queue: Item[]; recent: Item[]; current: {item: Item; timings: Timings; rythme: string; phase: string; elapsed: number} | null};
export type Brique = {n: number; pseudo: string; type: 'chat' | 'abonne' | 'bonus'; c: number; live: number};
export type TourSnap = {total: number; hauteur: number; haut: Brique[]; repere: {m: number; nom: string; icone: string} | null; prochain: {m: number; nom: string; icone: string} | null;
  briquesAvantProchain: number; likes: number; palierLikes: number; posesCeLive: number; abonnesCeLive: number; lives: number; batisseurs: number};
export type Paint = {item: Item; timings: Timings; rythme: string; t0: number; frozenEl: number | null}; // frozenEl : temps écoulé figé (pause)
export type Fx = {kind: 'likes' | 'gift' | 'toast' | 'objectif' | 'likes-objectif' | 'comment' | 'album-show' | 'dire' | 'share' | 'abonne' | 'vote' | 'vote-fin' | 'record' | 'place' | 'devine' | 'devine-gagne' | 'devine-perdu' | 'devine-proche' | 'devine-stop' | 'tour-bloc' | 'tour-dore'; mot?: string; points?: number; bloc?: Brique; hauteur?: number; repere?: {m: number; nom: string; icone: string} | null; categorie?: string; rang?: number; attenteS?: number; n?: number; total?: number; gagnant?: {mot: string; couleur: string} | null; at: number; count?: number; text?: string; pseudo?: string; atteint?: number; prochain?: number};
export const PHASES = ['approche', 'peinture', 'pose', 'effacement'] as const;

// ------------------------------------------------------------------ horloge
const T0 = performance.now();
export const nowFrame = () => Math.floor(((performance.now() - T0) / 1000) * FPS);
export function useClock() {
  const [f, setF] = useState(nowFrame());
  useEffect(() => {
    let id = 0;
    const loop = () => {const nf = nowFrame(); setF((p) => (p === nf ? p : nf)); id = requestAnimationFrame(loop);};
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
  return f;
}

/** Images par seconde réellement affichées (mesurées sur 1 s glissante). */
const fpsSamples: number[] = [];
(function loop(t: number) {fpsSamples.push(t); while (fpsSamples.length && t - fpsSamples[0] > 1000) fpsSamples.shift(); requestAnimationFrame(loop);})(performance.now());
export const currentFps = () => fpsSamples.length;

// ------------------------------------------------------------------ qualité d'affichage
// ?qualite=haute|moyenne|basse, ou auto (défaut) : démarre en haute et baisse d'un cran si l'écran reste sous 20 img/s
// pendant 4 s (OBS réglé en 25 img/s ne déclenche rien ; jamais de remontée : pas d'oscillation pendant le live).
// La scène indique sa fluidité réelle à la régie.
export const QUALITES = {
  haute: {dpr: 1, aa: true, shadow: 2048},
  moyenne: {dpr: 0.8, aa: true, shadow: 1024},
  basse: {dpr: 0.6, aa: false, shadow: 0},
} as const;
export type Qualite = keyof typeof QUALITES;
const qParam = new URLSearchParams(location.search).get('qualite');
export const QUALITE_AUTO = !qParam || qParam === 'auto' || !(qParam in QUALITES);
function useQualite(): Qualite {
  const [q, setQ] = useState<Qualite>(QUALITE_AUTO ? 'haute' : (qParam as Qualite));
  useEffect(() => {
    if (!QUALITE_AUTO) return;
    let low = 0, since = performance.now();
    const id = setInterval(() => {
      // onglet caché : le navigateur suspend l'affichage, la mesure ne veut rien dire
      if (document.visibilityState !== 'visible' || performance.now() - since < 6000) {low = 0; return;}
      low = currentFps() < 20 ? low + 1 : 0;
      if (low >= 4) {
        low = 0; since = performance.now(); // laisse le temps au nouveau rendu de démarrer
        setQ((p) => (p === 'haute' ? 'moyenne' : 'basse'));
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return q;
}

/** Phase locale d'une peinture : le serveur donne le rythme, l'écran anime ; re-synchronisé à chaque état. */
export function phaseOf(p: Paint | null, nowMs = performance.now()) {
  if (!p) return null;
  let el = p.frozenEl ?? (nowMs - p.t0) / 1000;
  const elapsed = el;
  for (const ph of PHASES) {
    if (el < p.timings[ph]) return {phase: ph as string, k: clamp(el / p.timings[ph]), elapsed};
    el -= p.timings[ph];
  }
  return {phase: 'fini', k: 1, elapsed};
}

// ------------------------------------------------------------------ connexion
export function useLive() {
  const [state, setState] = useState<LiveState | null>(null);
  const [paint, setPaint] = useState<Paint | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  const [online, setOnline] = useState(false);
  const paintRef = useRef<Paint | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  useEffect(() => {
    let ws: WebSocket; let closed = false;
    const setP = (p: Paint | null) => {paintRef.current = p; setPaint(p);};
    const connect = () => {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      wsRef.current = ws;
      ws.onopen = () => setOnline(true);
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        const now = performance.now();
        if (m.type === 'paint') {
          setP({item: m.item, timings: m.timings, rythme: m.rythme, t0: now - (m.elapsed ?? 0) * 1000, frozenEl: null});
        }
        if (m.type === 'state') {
          setState(m);
          const p = paintRef.current;
          if (m.current && (!p || p.item.n !== m.current.item.n)) {
            setP({item: m.current.item, timings: m.current.timings, rythme: m.current.rythme, t0: now - m.current.elapsed * 1000, frozenEl: m.paused ? m.current.elapsed : null});
          } else if (m.current && p) {
            // Synchronisation sans retour en arrière : un message n'arrive jamais en avance, seulement en retard.
            // Donc le vrai départ est le PLUS ANCIEN des départs estimés (min), sauf à la sortie d'une pause.
            const candidate = now - m.current.elapsed * 1000;
            const frozenEl = m.paused ? m.current.elapsed : null;
            const resumed = p.frozenEl !== null && frozenEl === null;
            const t0 = m.paused ? p.t0 : resumed ? candidate : Math.min(p.t0, candidate);
            const changed = frozenEl !== p.frozenEl || Math.abs(t0 - p.t0) > 1 || m.current.item.portrait !== p.item.portrait || !!m.current.item.retire !== !!p.item.retire
              || JSON.stringify(m.current.timings) !== JSON.stringify(p.timings);
            if (changed) setP({...p, item: m.current.item, timings: m.current.timings, t0, frozenEl});
          }
        }
        if (['likes', 'gift', 'toast', 'objectif', 'likes-objectif', 'comment', 'album-show', 'dire', 'share', 'abonne', 'vote', 'vote-fin', 'record', 'place', 'devine', 'devine-gagne', 'devine-perdu', 'devine-proche', 'devine-stop', 'tour-bloc', 'tour-dore'].includes(m.type)) {
          setFx((l) => [...l.filter((x) => nowFrame() - x.at < 200).slice(-40), {kind: m.type, at: nowFrame(), ...m}]);
          if (m.type === 'gift') sound.play('shimmer', 0.7);
          if (m.type === 'objectif') {sound.play('chime', 1); setTimeout(() => sound.play('shimmer', 0.9), 180); setTimeout(() => sound.play('boing', 0.7), 420);}
          if (m.type === 'likes-objectif') {sound.bell?.(); setTimeout(() => sound.play('shimmer', 0.9), 400);}
        }
      };
      ws.onclose = () => {setOnline(false); if (!closed) setTimeout(connect, 1200);};
    };
    connect();
    return () => {closed = true; ws?.close();};
  }, []);
  const send = (o: unknown) => {const w = wsRef.current; if (w && w.readyState === 1) w.send(JSON.stringify(o));};
  return {state, paint, fx, online, send};
}

// ------------------------------------------------------------------ textures de portrait (préchargées, libérées après effacement)
function usePortraits(paint: Paint | null, state: LiveState | null) {
  type Entry = {mode: 'photo' | 'mono'; tex: THREE.Texture | null; tag: THREE.Texture; loaded: boolean; failed: boolean; atlas: boolean};
  const cache = useRef(new Map<number, Entry>());
  const [, bump] = useState(0);
  const ensure = (it: Item | undefined | null) => {
    if (!it) return;
    const mode = it.portrait ? 'photo' : 'mono';
    const old = cache.current.get(it.n);
    if (old && (old.mode === mode || old.failed)) return;
    if (old) setTimeout(() => {old.tex?.dispose(); old.tag.dispose();}, 1500); // le portrait est arrivé après un monogramme provisoire
    const entry: Entry = {mode, tex: null, tag: tagTexture(it.pseudo, it.n), loaded: false, failed: false, atlas: false};
    cache.current.set(it.n, entry);
    const colors = it.look ? [it.look.tenue, it.look.accent] : undefined;
    if (it.portrait) {
      new THREE.TextureLoader().load(`${it.portrait}?v=${it.n}`, (t) => {
        if (cache.current.get(it.n) !== entry) {t.dispose(); return;}
        // atlas du serveur (couleurs + couches) : valeurs brutes, le shader décode lui-même la moitié couleur (sRGB)
        t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; entry.tex = t; entry.atlas = true; entry.loaded = true; bump((x) => x + 1);
      }, undefined, () => {entry.tex = monogram(it.pseudo, colors); entry.loaded = true; entry.failed = true; bump((x) => x + 1);});
    } else {entry.tex = monogram(it.pseudo, colors); entry.loaded = true;}
  };
  ensure(paint?.item);
  const next = state?.queue?.[0];
  if (next && next.status === 'pret' && next.n !== paint?.item.n) ensure(next); // préchargement du suivant
  useEffect(() => {
    const keep = new Set([paint?.item.n, next?.n].filter((x) => x !== undefined));
    // libération DIFFÉRÉE : la scène 3D (second moteur React) peut encore référencer la texture pendant un rendu ;
    // une libération immédiate la ferait renvoyer au GPU puis l'oublier (fuite mesurée en test : +2 textures/personne)
    for (const [n, e] of cache.current) if (!keep.has(n)) {cache.current.delete(n); setTimeout(() => {e.tex?.dispose(); e.tag.dispose();}, 1500);}
  });
  portraitCacheSize = cache.current.size;
  return paint ? cache.current.get(paint.item.n) ?? null : null;
}
let portraitCacheSize = 0;

// ------------------------------------------------------------------ invitation quand la file est vide
// Le robot peint « TON PORTRAIT ICI ? » puis l'efface, en boucle, tant que personne n'attend : les nouveaux spectateurs
// comprennent tout de suite le principe. Ce n'est pas un habitant (aucun pseudo, rien d'enregistré). ?demo=0 : désactivé.
export const DEMO = new URLSearchParams(location.search).get('demo') !== '0';
const DEMO_ITEM: Item = {n: 0, pseudo: '', look: null, portrait: null, secours: null};
const DEMO_T: Timings = {approche: 0.001, peinture: 7, pose: 5, effacement: 2.2};
const DEMO_GAP = 2.5; // secondes de mur vide avant chaque boucle
export function useDemo(enabled: boolean, nowMs: number): Paint | null {
  const since = useRef<number | null>(null);
  if (!DEMO || !enabled) {since.current = null; return null;}
  since.current ??= nowMs;
  const period = (DEMO_T.approche + DEMO_T.peinture + DEMO_T.pose + DEMO_T.effacement + DEMO_GAP) * 1000;
  const loop = Math.floor((nowMs - since.current) / period);
  const t0 = since.current + loop * period + DEMO_GAP * 1000; // constant pendant toute une boucle (sons déclenchés une fois)
  if (nowMs < t0) return null;
  return {item: DEMO_ITEM, timings: DEMO_T, rythme: 'demo', t0, frozenEl: null};
}

// ------------------------------------------------------------------ position du médaillon à l'écran (pour l'habillage 2D)
/** Centre et rayon du médaillon peint, en pixels du cadre 1080×1920 (mis à jour à chaque image par la scène 3D). */
export const panelScreen = {x: 542, y: 924, r: 214};
const PanelProbe: React.FC = () => {
  const {camera, size} = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  const ref = useRef<THREE.Object3D>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.getWorldPosition(v); v.project(camera);
    const x = ((v.x + 1) / 2) * size.width * (1080 / size.width), y = ((1 - v.y) / 2) * 1920;
    ref.current.localToWorld(v.set(0.44 * WALL.panel, 0, 0)); v.project(camera);
    panelScreen.x = x; panelScreen.y = y; panelScreen.r = Math.abs(((v.x + 1) / 2) * 1080 - x);
  });
  return <object3D ref={ref} position={[0, WALL.panelY, WALL.z + WALL.d / 2]} />;
};

// ------------------------------------------------------------------ disposition (coordonnées locales à la place)
const QUEUE_SLOTS = 6;
const queuePos = (i: number): [number, number, number] => [-2.35 - (i % 2) * 0.3, 0.12, -0.1 - i * 1.15];
const STAGE: [number, number, number] = [-1.25, 0.12, 1.25]; // devant-gauche : ne masque ni le portrait ni le tag
const EXIT: [number, number, number] = [3.4, 0.12, -6];
const LIFT_X = 2.3, LIFT_Z = -0.95;
const recentPos = (i: number): [number, number, number] => [(i % 2 ? 1 : -1) * (2.05 + Math.floor(i / 2) * 0.45), 0.12, 2.5 + Math.floor(i / 2) * 0.6];

// ------------------------------------------------------------------ décor de la place
const Plaza: React.FC<{frame: number}> = ({frame}) => {
  const stone = toon('#5a5f86'), stone2 = toon('#6b7099');
  return (
    <group>
      <mesh position={[0, 0.02, -2]} material={stone} receiveShadow><cylinderGeometry args={[9, 9, 0.06, 64]} /></mesh>
      {[8.6, 6, 3.4].map((r) => <mesh key={r} position={[0, 0.055, -2]} rotation={[-Math.PI / 2, 0, 0]} material={stone2} receiveShadow><ringGeometry args={[r - 0.2, r, 64]} /></mesh>)}
      {/* lampadaires de la place, toujours allumés */}
      {[[-3.6, 1.8], [3.6, 1.8], [-3.4, -5.5], [3.4, -5.5]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.3, 0]} material={toon('#2b3147')} castShadow><cylinderGeometry args={[0.05, 0.07, 2.6, 6]} /></mesh>
          <mesh position={[0, 2.62, 0]}><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color="#ffe2a0" toneMapped={false} /></mesh>
          <sprite position={[0, 2.62, 0]} scale={[2.4, 2.4, 1]}><spriteMaterial map={radialTex('soft')} color={PALETTE.warmHot} transparent opacity={0.65 + 0.05 * Math.sin(frame / 7 + i)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[4.5, 4.5, 1]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={radialTex('pool')} color={PALETTE.warm} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
          {i < 2 && <pointLight position={[0, 2.4, 0]} color="#ffb655" intensity={3} distance={7} decay={1.5} />}
        </group>
      ))}
      <WallSpot />
    </group>
  );
};

/** Projecteur du mur (la cible doit être dans la scène pour que l'orientation soit prise en compte). */
const WallSpot: React.FC = () => {
  const {light, target} = useMemo(() => {
    const l = new THREE.SpotLight('#fff1d6', 26, 16, 0.55, 0.6, 1.6);
    l.position.set(0, 6.5, 4.5);
    const t = new THREE.Object3D(); t.position.set(0, 2.2, WALL.z); l.target = t;
    return {light: l, target: t};
  }, []);
  return <><primitive object={light} /><primitive object={target} /></>;
};

/** Le graffeur : robot à béret sur une nacelle ciseaux ; le bras vise le point peint (ou effacé). */
const Graffeur: React.FC<{frame: number; target: [number, number] | null; spraying: boolean; color: string; buffing: boolean}> = ({frame, target, spraying, color, buffing}) => {
  const body = toon('#e8e6f0'), dark = toon('#2a2f55'), visor = toon('#5fd3ff', {emissive: '#5fd3ff', ei: 0.8}), lift = toon('#f2c230');
  // hauteur de la nacelle : le bras (≈ 1,1 m au-dessus de la plateforme) se met à la hauteur du point visé
  const ty = target ? target[1] : 2.0;
  const h = clamp(ty - 1.15, 0.15, 2.6);
  const bob = 0.03 * Math.sin(frame / 8);
  // angle du bras vers le point visé (dans le plan du mur)
  const armBase: [number, number] = [LIFT_X - 0.36, h + 0.35 + 1.05];
  const dx = (target ? target[0] : 0) - armBase[0], dy = (target ? target[1] : 2) - armBase[1];
  const ang = Math.atan2(dy, dx);
  const shake = spraying || buffing ? 0.05 * Math.sin(frame * 1.7) : 0;
  const n = 4;
  return (
    <group position={[LIFT_X, 0.12, LIFT_Z]}>
      {/* nacelle ciseaux */}
      <mesh position={[0, 0.08, 0]} material={dark} castShadow><boxGeometry args={[0.9, 0.16, 0.7]} /></mesh>
      {Array.from({length: n}, (_, i) => {
        const seg = h / n, y = 0.16 + seg * (i + 0.5), a = Math.atan2(seg, 0.8);
        return <group key={i}>
          <mesh position={[0, y, 0.3]} rotation={[0, 0, a]} material={lift}><boxGeometry args={[Math.hypot(0.8, seg), 0.05, 0.05]} /></mesh>
          <mesh position={[0, y, 0.3]} rotation={[0, 0, -a]} material={lift}><boxGeometry args={[Math.hypot(0.8, seg), 0.05, 0.05]} /></mesh>
        </group>;
      })}
      <group position={[0, h + 0.2, 0]}>
        <mesh material={dark} castShadow><boxGeometry args={[0.95, 0.08, 0.75]} /></mesh>
        <group position={[0, 0.04 + bob, 0]}>
          <mesh position={[0, 0.5, 0]} material={body} castShadow><boxGeometry args={[0.6, 0.66, 0.42]} /></mesh>
          <mesh position={[0, 1.04, 0]} material={body} castShadow><boxGeometry args={[0.48, 0.4, 0.4]} /></mesh>
          <mesh position={[-0.05, 1.06, 0.205]} material={visor}><boxGeometry args={[0.36, 0.13, 0.02]} /></mesh>
          <mesh position={[0.04, 1.27, 0]} rotation={[0, 0, -0.25]} material={toon('#c0392b')} castShadow><cylinderGeometry args={[0.26, 0.26, 0.07, 16]} /></mesh>
          {/* bras + bombe (ou rouleau en effacement) orienté vers le point visé */}
          <group position={[-0.36, 0.72, 0.05]} rotation={[0, 0, ang + Math.PI / 2 + shake]}>
            <mesh position={[0, -0.28, 0]} material={body} castShadow><capsuleGeometry args={[0.065, 0.45, 3, 6]} /></mesh>
            {buffing
              ? <mesh position={[0, -0.62, 0]} rotation={[0, 0, Math.PI / 2]} material={toon('#d9d4c7')}><cylinderGeometry args={[0.08, 0.08, 0.42, 12]} /></mesh>
              : <mesh position={[0, -0.6, 0]} material={toon(color)}><cylinderGeometry args={[0.07, 0.07, 0.26, 10]} /></mesh>}
          </group>
        </group>
      </group>
      <Label text="LE GRAFFEUR" position={[0, h + 1.9, 0]} pxH={30} style="job" />
    </group>
  );
};

/** Jet de peinture : de la bombe jusqu'au point peint sur le mur. */
const Spray: React.FC<{frame: number; from: THREE.Vector3; to: THREE.Vector3; colors: string[]; k: number}> = ({frame, from, to, colors, k}) => {
  if (k <= 0.01) return null;
  return (
    <group>
      {Array.from({length: 22}, (_, i) => {
        const u = (frame * 0.09 + i * 0.137) % 1;
        const p = from.clone().lerp(to, u);
        const s = Math.sin(i * 12.9898) * u * 0.35, s2 = Math.cos(i * 78.233) * u * 0.35;
        return (
          <sprite key={i} position={[p.x + s * 0.4, p.y + s2, p.z + Math.abs(s) * 0.2]} scale={[0.12 + 0.22 * u, 0.12 + 0.22 * u, 1]}>
            <spriteMaterial map={radialTex('soft')} color={colors[i % colors.length]} transparent opacity={k * (1 - u * 0.5)} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

const CrowdFx: React.FC<{frame: number; fx: Fx[]}> = ({frame, fx}) => (
  <group>
    {fx.filter((x) => x.kind === 'likes').flatMap((x) => {
      const t = (frame - x.at) / 60;
      if (t < 0 || t > 1) return [];
      return Array.from({length: Math.min(6, Math.ceil((x.count ?? 1) / 5))}, (_, i) => (
        <sprite key={`${x.at}-${i}`} position={[-1.8 + i * 0.6 + 0.2 * Math.sin(t * 6 + i), 0.6 + t * 3.5, 1.4]} scale={[0.3, 0.3, 1]}>
          <spriteMaterial map={radialTex('soft')} color="#ff4f8b" transparent opacity={1 - t} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      ));
    })}
    {fx.filter((x) => x.kind === 'objectif').flatMap((x) => Array.from({length: 9}, (_, b) => (
      <Burst key={`o${x.at}-${b}`} x={((b * 37) % 9) - 4} y={5.5 + (b % 3) * 1.1} z={-5 - (b % 4) * 1.5} at={x.at + b * 9} frame={frame} n={22} radius={2.6}
        color={['#ffc24a', '#ff4f8b', '#5fd3ff', '#7dff8a'][b % 4]} />
    )))}
    {fx.filter((x) => x.kind === 'gift').flatMap((x, j) => [0, 1, 2].map((b) => (
      <Burst key={`${x.at}-${b}`} x={(b - 1) * 3 + (j % 2)} y={6.2 + b * 0.8} z={-6 - b * 2} at={x.at + b * 8} frame={frame} n={18} radius={2.2}
        color={['#ffc24a', '#ff4f8b', '#5fd3ff'][b]} />
    )))}
  </group>
);

// cadrage ajustable sans reconstruire : ?cam=dist,hauteur,profondeur,elevation
const CAM = (() => {
  const q = new URLSearchParams(location.search).get('cam')?.split(',').map(Number);
  const [dist, ty, tz, el] = q && q.length === 4 && q.every((v) => !Number.isNaN(v)) ? q : [20, 2.7, -1.2, 8];
  return {dist, ty, tz, el};
})();

declare global {interface Window {__live?: Record<string, unknown>}}

// ------------------------------------------------------------------ application
export const LiveApp: React.FC = () => {
  const f = useClock();
  const {state, paint, fx, online, send} = useLive();
  const qualite = useQualite();
  const Q = QUALITES[qualite];
  // fluidité réelle -> régie (toutes les 2 s)
  const sendRef = useRef(send); sendRef.current = send;
  const qualiteRef = useRef(qualite); qualiteRef.current = qualite;
  useEffect(() => {
    // cadre : taille RÉELLE du 9:16 à l'écran, en pixels physiques (ce qu'une capture de fenêtre récupère)
    const cadre = () => {const k = (window as unknown as {__stage?: () => {k: number}}).__stage?.().k ?? 1; const d = devicePixelRatio || 1;
      return [Math.round(1080 * k * d), Math.round(1920 * k * d)];};
    const id = setInterval(() => sendRef.current({cmd: 'ecran', fps: currentFps(), qualite: qualiteRef.current, auto: QUALITE_AUTO, cadre: cadre()}), 2000);
    return () => clearInterval(id);
  }, []);
  const total = state?.total ?? 0;
  const rings = ringsFor(total);
  const city = useMemo(() => generateCity(Math.max(0, (2 * rings + 1) ** 2 * 4 - 8)) as City, [rings]);
  const P = useMemo(() => new THREE.Vector3(0, 0, city.bounds.maxZ + 11), [city]);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  useEffect(() => sound.init(), []);

  const realPh = phaseOf(paint);
  const realActive = !!paint && !!realPh && realPh.phase !== 'fini';
  const nowMs = performance.now();
  const demoPaint = useDemo(!realActive && online && !!state && !state.paused && (state.queue?.length ?? 0) === 0, nowMs);
  const isDemo = !realActive && !!demoPaint;
  const shown = realActive ? paint : demoPaint;
  const ph = realActive ? realPh : phaseOf(demoPaint, nowMs);
  const active = !!shown && !!ph && ph.phase !== 'fini';
  const it = shown?.item;
  const portrait = usePortraits(realActive ? paint : null, state);
  const wallArt = isDemo ? inviteTextures() : portrait;
  const atlas = !isDemo && !!portrait?.atlas && !portrait.failed;
  const baseColors = isDemo ? ['#ffc24a', '#ff4f8b', '#ffffff'] : it?.look ? [it.look.tenue, it.look.accent, '#ffffff'] : ['#ffc24a', '#ff4f8b'];

  // progression du mur
  let reveal = 0, tagReveal = 0, erase = 0, glow = 0;
  if (active && ph) {
    if (ph.phase === 'peinture') reveal = atlas ? ph.k : EASE.sine(ph.k);
    if (ph.phase === 'pose') {reveal = 1; tagReveal = EASE.cubicOut(clamp(ph.k * 2.5)); glow = EASE.cubicOut(clamp(ph.k * 3));}
    if (ph.phase === 'effacement') {reveal = 1; tagReveal = 1; erase = EASE.sine(ph.k); glow = 1 - clamp(ph.k * 2);}
  }
  // croquis et encre : bombe noire ; couleurs : teintes du portrait
  const colors = atlas && ph?.phase === 'peinture' && reveal < 0.55 ? ['#16122a', '#2a2440', '#3a3456'] : baseColors;
  // sons calés sur les phases
  const lastPhase = useRef('');
  useEffect(() => {
    if (!active || !ph || !shown) {lastPhase.current = ''; return;}
    const key = `${shown.item.n}:${Math.round(shown.t0)}:${ph.phase}`;
    if (key === lastPhase.current) return;
    lastPhase.current = key;
    if (isDemo) { // invitation : plus discrète
      if (ph.phase === 'peinture') sound.spray(shown.timings.peinture * 1000 * (1 - ph.k), 0.05);
      if (ph.phase === 'pose') sound.play('chime', 0.45);
      if (ph.phase === 'effacement') sound.spray(shown.timings.effacement * 1000 * (1 - ph.k), 0.03);
      return;
    }
    if (ph.phase === 'approche') sound.play('whoosh_long', 0.45);
    if (ph.phase === 'peinture') sound.spray(shown.timings.peinture * 1000 * (1 - ph.k));
    if (ph.phase === 'pose') {sound.play('pop', 1); setTimeout(() => sound.play('boing', 0.6), 120); setTimeout(() => sound.play('tick', 0.8), 260);}
    if (ph.phase === 'effacement') sound.spray(shown.timings.effacement * 1000 * (1 - ph.k), 0.06);
  });

  // cible du bras : front de peinture (peinture), ligne d'effacement (effacement), repos sinon
  let target: [number, number] | null = null;
  if (active && ph?.phase === 'peinture') target = atlas ? brushPoint(reveal) : sprayPoint(reveal);
  if (active && ph?.phase === 'effacement') target = [Math.sin(f / 4) * WALL.panel * 0.4, WALL.panelY + WALL.panel / 2 - erase * 1.2 * WALL.panel];
  const nozzle = new THREE.Vector3(LIFT_X - 0.36 + (target ? -0.5 : 0), 0, LIFT_Z + 0.3);
  if (target) nozzle.y = clamp(target[1] - 1.15, 0.15, 2.6) + 0.35 + 1.0;
  const toPoint = target ? new THREE.Vector3(target[0], target[1], WALL.z + WALL.d / 2 + 0.02) : null;

  // personnage de la personne peinte : arrive (fantôme), regarde, devient son personnage à la révélation, repart à l'effacement
  let pos: [number, number, number] = STAGE, pose: 'idle' | 'wave' | 'jump' | 'walk' = 'idle', ghost = true;
  if (active && ph && !isDemo) {
    const q0 = queuePos(0);
    if (ph.phase === 'approche') {const k = EASE.cubicOut(ph.k); pos = [lerp(q0[0], STAGE[0], k), 0.12 + 0.25 * Math.sin(k * Math.PI), lerp(q0[2], STAGE[2], k)]; pose = 'walk';}
    if (ph.phase === 'pose') {ghost = false; pose = it!.n % 2 ? 'jump' : 'wave';}
    if (ph.phase === 'effacement') {ghost = false; const k = EASE.sine(ph.k); pos = [lerp(STAGE[0], EXIT[0], k), 0.12, lerp(STAGE[2], EXIT[2], k)]; pose = 'walk';}
  }
  const popF = useMemo(() => (active && ph?.phase === 'pose' ? nowFrame() : 0), [active, ph?.phase === 'pose', it?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const cam = {target: P.clone().add(new THREE.Vector3(0, CAM.ty, CAM.tz)), dist: CAM.dist, az: 3 * Math.sin(f / 300), el: CAM.el, fov: 30};
  const queue = (state?.queue ?? []).filter((q) => q.n !== it?.n || !active).slice(0, QUEUE_SLOTS);
  const recent = (state?.recent ?? []).filter((r) => !active || r.n !== it?.n).slice(-4);

  // point d'observation pour les tests automatiques (lecture seule)
  window.__live = {online, phase: realActive ? ph?.phase : 'attente', k: realActive ? ph?.k ?? 0 : 0, n: realActive ? it?.n : null,
    reveal: realActive ? reveal : 0, erase: realActive ? erase : 0, tagReveal: realActive ? tagReveal : 0,
    demo: isDemo && ph ? {phase: ph.phase, k: ph.k, reveal, erase} : null, atlas, glow, panel: {...panelScreen},
    portraitLoaded: !!portrait?.loaded, portraitIsPhoto: !!portrait && !!it?.portrait && !portrait.failed, queue: state?.queue?.length ?? 0, total,
    qualite, qualiteAuto: QUALITE_AUTO, textures: glRef.current?.info.memory.textures ?? null, geometries: glRef.current?.info.memory.geometries ?? null, sounds: sound.loaded(), fps: currentFps(), labels: labelCacheSize(), portraitCache: portraitCacheSize,
    heap: (performance as unknown as {memory?: {usedJSHeapSize: number}}).memory?.usedJSHeapSize ?? null};

  return (
    <>
      {/* changer de qualité recrée le rendu 3D (l'anticrénelage se choisit à la création du contexte WebGL) */}
      {/* resize.offsetSize : mesurer la taille de MISE EN PAGE (1080×1920) et non la taille affichée après le scale CSS de
          main.tsx, sinon le rendu 3D était réduit deux fois et tombait dans un coin (fenêtre plus petite que 1080×1920) */}
      <Canvas key={qualite} resize={{offsetSize: true, scroll: false}} style={{position: 'absolute', inset: 0, width: 1080, height: 1920}} dpr={Q.dpr} shadows={Q.shadow > 0}
        gl={{antialias: Q.aa, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}
        camera={{fov: 30, near: 0.1, far: 900, position: [0, 10, 20]}}
        onCreated={({scene, gl}) => {scene.fog = new THREE.FogExp2(PALETTE.fog, 0.011); glRef.current = gl; if (location.search.includes('debug')) (window as unknown as {__three: unknown}).__three = {gl, scene, THREE};}}>
        <CameraRig state={cam} frame={f} />
        <Sky frame={f} />
        <NightLights focus={cam.target} span={14} mapSize={Q.shadow} />
        <CityScene city={city} heroLampId={-1} levels={{
          windowLevel: (n: number) => (n <= total ? 1 : 0),
          lampLevel: (id: number) => (city.lamps[id]?.nearLots.some((n: number) => n <= total) ? 1 : 0),
        }} />
        <group position={P}>
          <Plaza frame={f} />
          <Mural tex={active ? wallArt?.tex ?? null : null} tag={active ? wallArt?.tag ?? null : null} reveal={reveal} tagReveal={tagReveal} erase={erase} time={f / FPS}
            atlas={atlas} glow={glow} />
          <PanelProbe />
          <Graffeur frame={f} target={target} spraying={!!active && ph?.phase === 'peinture'} buffing={!!active && ph?.phase === 'effacement'} color={colors[0]} />
          {toPoint && <Spray frame={f} from={nozzle} to={toPoint} colors={ph?.phase === 'effacement' ? ['#d9d4c7', '#bdb6a6'] : colors} k={1} />}
          {/* file d'attente : fantômes ; seul le premier porte son pseudo (les autres sont listés dans le bandeau) */}
          {queue.map((q, i) => (
            <Character key={q.n} seedKey={q.pseudo} frame={f} position={queuePos(i)} ghost label={i === 0 ? q.pseudo : undefined} labelPx={32} rotY={0.5} pose="idle" />
          ))}
          {/* la personne en cours */}
          {active && it && !isDemo && (ghost
            ? <Character key={`g${it.n}`} seedKey={it.pseudo} frame={f} position={pos} ghost pose={pose} poseAt={0} rotY={0} />
            : <Character key={`c${it.n}`} seedKey={it.pseudo} frame={f} position={pos} apparence={it.look} metier={it.metier} couleur={it.couleur}
                popAt={popF} accessoryAt={popF + 5} pose={pose} poseAt={popF + 8} jumpH={0.4} rotY={ph?.phase === 'effacement' ? Math.PI * 0.8 : 0}
                label={ph?.phase === 'pose' ? it.pseudo : undefined} labelPx={40} labelAt={popF + 3} />)}
          {active && !isDemo && ph?.phase === 'pose' && <Burst x={STAGE[0]} y={1} z={STAGE[2]} at={popF} frame={f} n={16} color={colors[0]} radius={1.1} />}
          {/* les derniers peints flânent sur la place */}
          {recent.map((r, i) => (
            <Character key={r.n} seedKey={r.pseudo} frame={f} position={recentPos(i)} apparence={r.look} metier={r.metier} couleur={r.couleur}
              rotY={recentPos(i)[0] > 0 ? -0.4 : 0.4} pose="idle" />
          ))}
          <CrowdFx frame={f} fx={fx} />
        </group>
      </Canvas>
      <Hud frame={f} state={state} paint={realActive ? paint : null} phase={realActive ? ph?.phase ?? null : null} k={realActive ? ph?.k ?? 0 : 0} online={online} fx={fx}
        demoVisible={isDemo && (ph?.phase !== 'peinture' || reveal > 0.15)} />
    </>
  );
};
