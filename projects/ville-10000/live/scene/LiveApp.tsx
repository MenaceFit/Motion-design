// La Grande Place — scène temps réel du live (react-three-fiber, même moteur que les vidéos).
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {Canvas} from '@react-three/fiber';
// @ts-ignore
import {generateCity, ringsFor} from '../../shared/city.mjs';
import {CameraRig, NightLights, Sky, Burst, SlotMarker} from '../../src/scene/Stage';
import {CityScene} from '../../src/scene/City';
import {Character} from '../../src/scene/Character';
import {Label} from '../../src/scene/Label';
import {PALETTE, radialTex, toon} from '../../src/scene/materials';
import {EASE, clamp, lerp, range} from '../../src/lib/anim';
import type {City} from '../../src/scene/types';
import {Hud} from './Hud';
import {sound} from './sound';

export const FPS = 30;
export type Look = {tenue: string; accent: string; cheveux: string; accessoires: string[]; metier: string | null; compagnon: string};
export type Item = {id: number; n: number; pseudo: string; status: string; look: Look | null; metier?: string | null; couleur?: string | null};
export type LiveState = {mode: string; connected: boolean; paused: boolean; graffeur: string; total: number; goal: number; liveFollows: number;
  queue: Item[]; recent: Item[]; current: {item: Item; dur: number; startedAt: number} | null};
export type Paint = {item: Item; dur: number; startFrame: number};
export type Fx = {kind: 'likes' | 'gift' | 'toast'; at: number; count?: number; text?: string; pseudo?: string};

// ------------------------------------------------------------------ horloge (frames à 30 fps, comme les vidéos)
const T0 = performance.now();
export const nowFrame = () => Math.floor(((performance.now() - T0) / 1000) * FPS);
function useClock() {
  const [f, setF] = useState(nowFrame());
  useEffect(() => {
    let id = 0;
    const loop = () => {const nf = nowFrame(); setF((p) => (p === nf ? p : nf)); id = requestAnimationFrame(loop);};
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
  return f;
}

// ------------------------------------------------------------------ connexion au bridge
function useLive() {
  const [state, setState] = useState<LiveState | null>(null);
  const [paint, setPaint] = useState<Paint | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  useEffect(() => {
    let ws: WebSocket; let closed = false;
    const connect = () => {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === 'state') setState(m);
        if (m.type === 'paint') {setPaint({item: m.item, dur: m.dur, startFrame: nowFrame() - Math.round((m.elapsed ?? 0) * FPS)}); sound.play('whoosh_long', 0.5);}
        if (m.type === 'likes' || m.type === 'gift' || m.type === 'toast') setFx((l) => [...l.filter((x) => nowFrame() - x.at < 150), {kind: m.type, at: nowFrame(), ...m}]);
        if (m.type === 'gift') sound.play('shimmer', 0.7);
      };
      ws.onclose = () => {if (!closed) setTimeout(connect, 1500);};
    };
    connect();
    return () => {closed = true; ws?.close();};
  }, []);
  return {state, paint, fx};
}

// ------------------------------------------------------------------ disposition de la place (coordonnées locales, podium en 0,0,0)
const QUEUE_SLOTS = 7;
const queuePos = (i: number): [number, number, number] => [0.35 * Math.sin(i * 0.9), 0.12, -2.0 - i * 1.25];
const wallPos = (slot: number): [number, number, number] => {
  const side = slot % 2 ? 1 : -1, row = Math.floor(slot / 2);
  return [side * (1.6 + 0.3 * row), 0.12, -4.0 - row * 1.6];
};
const ROBOT: [number, number, number] = [1.2, 0.12, -0.7];

// ------------------------------------------------------------------ éléments 3D de la place
const Plaza: React.FC<{frame: number}> = ({frame}) => {
  const stone = toon('#5a5f86'), stone2 = toon('#6b7099'), gold = toon('#ffc24a', {emissive: '#ffb347', ei: 0.35});
  const ring = (r: number, w: number, c: THREE.Material, y = 0.05) => (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={c} receiveShadow><ringGeometry args={[r - w, r, 64]} /></mesh>
  );
  return (
    <group>
      <mesh position={[0, 0.02, -5]} material={stone} receiveShadow><cylinderGeometry args={[11, 11, 0.06, 64]} /></mesh>
      <group position={[0, 0, -5]}>{ring(10.6, 0.25, stone2)}{ring(7, 0.2, stone2)}{ring(3.5, 0.15, stone2)}</group>
      {/* allée de la file d'attente vers la ville */}
      <mesh position={[0, 0.06, -9]} material={toon('#4e5378')} receiveShadow><boxGeometry args={[2.2, 0.04, 14]} /></mesh>
      {/* podium du graffeur */}
      <mesh position={[0, 0.17, 0]} material={toon('#2b3157')} castShadow receiveShadow><cylinderGeometry args={[1.05, 1.15, 0.3, 32]} /></mesh>
      <mesh position={[0, 0.33, 0]} rotation={[-Math.PI / 2, 0, 0]} material={gold}><ringGeometry args={[0.92, 1.05, 48]} /></mesh>
      <mesh position={[0, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[2.8 + 0.15 * Math.sin(frame / 12), 2.8 + 0.15 * Math.sin(frame / 12), 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={radialTex('pool')} color={PALETTE.warm} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* lampadaires de la place (toujours allumés : la place est le cœur vivant de la ville) */}
      {[[-3.2, 1.6], [3.2, 1.6], [-3.6, -7], [3.6, -7]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.3, 0]} material={toon('#2b3147')} castShadow><cylinderGeometry args={[0.05, 0.07, 2.6, 6]} /></mesh>
          <mesh position={[0, 2.62, 0]}><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color="#ffe2a0" toneMapped={false} /></mesh>
          <sprite position={[0, 2.62, 0]} scale={[2.4, 2.4, 1]}><spriteMaterial map={radialTex('soft')} color={PALETTE.warmHot} transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[4.5, 4.5, 1]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={radialTex('pool')} color={PALETTE.warm} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
          <pointLight position={[0, 2.4, 0]} color="#ffb655" intensity={i < 2 ? 3 : 2} distance={7} decay={1.5} />
        </group>
      ))}
    </group>
  );
};

/** Le graffeur : robot peintre, bras + bombe orientés vers le podium. spray ∈ [0,1] = intensité de peinture. */
const Graffeur: React.FC<{frame: number; spray: number; color: string}> = ({frame, spray, color}) => {
  const body = toon('#e8e6f0'), dark = toon('#2a2f55'), visor = toon('#5fd3ff', {emissive: '#5fd3ff', ei: 0.8});
  const bob = 0.04 * Math.sin(frame / 8);
  const arm = -0.9 - 0.5 * spray + 0.12 * spray * Math.sin(frame * 0.9);
  return (
    <group position={ROBOT} rotation={[0, -0.9, 0]}>
      <mesh position={[0, 0.35, 0]} material={dark} castShadow><cylinderGeometry args={[0.28, 0.34, 0.25, 10]} /></mesh>
      <group position={[0, bob, 0]}>
        <mesh position={[0, 0.85, 0]} material={body} castShadow><boxGeometry args={[0.62, 0.7, 0.45]} /></mesh>
        <mesh position={[0, 0.85, 0.231]} material={dark}><boxGeometry args={[0.34, 0.2, 0.02]} /></mesh>
        <mesh position={[0, 1.42, 0]} material={body} castShadow><boxGeometry args={[0.5, 0.42, 0.42]} /></mesh>
        <mesh position={[0, 1.44, 0.215]} material={visor}><boxGeometry args={[0.38, 0.14, 0.02]} /></mesh>
        <mesh position={[0.05, 1.66, 0]} rotation={[0, 0, -0.25]} material={toon('#c0392b')} castShadow><cylinderGeometry args={[0.27, 0.27, 0.07, 16]} /></mesh>
        <mesh position={[0.07, 1.71, 0]} material={toon('#c0392b')}><sphereGeometry args={[0.04, 6, 4]} /></mesh>
        <mesh position={[-0.15, 1.75, 0]} material={dark}><cylinderGeometry args={[0.015, 0.015, 0.2, 4]} /></mesh>
        <mesh position={[-0.15, 1.87, 0]}><sphereGeometry args={[0.045, 8, 6]} /><meshBasicMaterial color={spray > 0.05 ? color : '#ff5d5d'} toneMapped={false} /></mesh>
        {/* bras droit + bombe de peinture */}
        <group position={[0.36, 1.05, 0.05]} rotation={[arm, 0, -0.25]}>
          <mesh position={[0, 0.25, 0]} material={body} castShadow><capsuleGeometry args={[0.07, 0.4, 3, 6]} /></mesh>
          <mesh position={[0, 0.55, 0]} material={toon(color)}><cylinderGeometry args={[0.07, 0.07, 0.26, 10]} /></mesh>
          <mesh position={[0, 0.7, 0]} material={dark}><cylinderGeometry args={[0.03, 0.03, 0.05, 6]} /></mesh>
        </group>
        <group position={[-0.36, 1.05, 0]} rotation={[0.2, 0, 0.3]}>
          <mesh position={[0, -0.22, 0]} material={body} castShadow><capsuleGeometry args={[0.07, 0.35, 3, 6]} /></mesh>
        </group>
      </group>
      <Label text="LE GRAFFEUR" position={[0, 2.05, 0]} pxH={34} style="job" />
    </group>
  );
};

/** Jet de peinture : particules de la bombe vers le podium, aux couleurs de la tenue peinte. */
const Spray: React.FC<{frame: number; k: number; colors: string[]}> = ({frame, k, colors}) => {
  if (k <= 0.01) return null;
  const from = new THREE.Vector3(ROBOT[0] - 0.55, 1.75, ROBOT[2] + 0.45), to = new THREE.Vector3(0, 0.95, 0);
  return (
    <group>
      {Array.from({length: 26}, (_, i) => {
        const u = ((frame * 0.07 + i * 0.137) % 1);
        const p = from.clone().lerp(to, u);
        const s = 0.5 * Math.sin(i * 12.9898) * u, s2 = 0.4 * Math.cos(i * 78.233) * u;
        return (
          <sprite key={i} position={[p.x + s * 0.6, p.y + s2 * 0.7, p.z + s2 * 0.3]} scale={[0.18 + 0.2 * u, 0.18 + 0.2 * u, 1]}>
            <spriteMaterial map={radialTex('soft')} color={colors[i % colors.length]} transparent opacity={k * (1 - u * 0.6)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

/** Cœurs qui montent (likes) et feux d'artifice (cadeaux) — effets seulement, aucune priorité dans la file. */
const CrowdFx: React.FC<{frame: number; fx: Fx[]}> = ({frame, fx}) => (
  <group>
    {fx.filter((x) => x.kind === 'likes').flatMap((x) => {
      const t = (frame - x.at) / 60;
      if (t < 0 || t > 1) return [];
      return Array.from({length: Math.min(6, Math.ceil((x.count ?? 1) / 5))}, (_, i) => (
        <sprite key={`${x.at}-${i}`} position={[-1.6 + i * 0.55 + 0.2 * Math.sin(t * 6 + i), 0.8 + t * 3.2, 0.6]} scale={[0.32, 0.32, 1]}>
          <spriteMaterial map={radialTex('soft')} color="#ff4f8b" transparent opacity={1 - t} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      ));
    })}
    {fx.filter((x) => x.kind === 'gift').flatMap((x, j) => [0, 1, 2].map((b) => (
      <Burst key={`${x.at}-${b}`} x={(b - 1) * 3.5 + (j % 2)} y={6 + b} z={-12 - b * 3} at={x.at + b * 8} frame={frame} n={18} radius={2.4}
        color={['#ffc24a', '#ff4f8b', '#5fd3ff'][b]} />
    )))}
  </group>
);

// cadrage par défaut, ajustable sans reconstruire : ?cam=dist,hauteur,profondeur,elevation (ex. ?cam=20,1.2,-2.5,14)
const CAM = (() => {
  const q = new URLSearchParams(location.search).get('cam')?.split(',').map(Number);
  const [dist, ty, tz, el] = q && q.length === 4 && q.every((v) => !Number.isNaN(v)) ? q : [20, 1.2, -2.5, 14]; // validé en captures
  return {dist, ty, tz, el};
})();

// ------------------------------------------------------------------ application
export const LiveApp: React.FC = () => {
  const f = useClock();
  const {state, paint, fx} = useLive();
  const total = state?.total ?? 0;
  const rings = ringsFor(total);
  const city = useMemo(() => generateCity(Math.max(0, (2 * rings + 1) ** 2 * 4 - 8)) as City, [rings]);
  const P = useMemo(() => new THREE.Vector3(0, 0, city.bounds.maxZ + 13), [city]);
  useEffect(() => sound.init(), []);

  // séquence de peinture en cours
  const u = paint ? clamp((f - paint.startFrame) / (paint.dur * FPS)) : 1;
  const painting = !!paint && u < 1;
  const it = paint?.item;
  const colors = it?.look ? [it.look.tenue, it.look.accent, '#ffffff'] : ['#ffc24a'];
  const sprayK = painting ? clamp(range(u, 0.14, 0.2) - range(u, 0.56, 0.6)) : 0;
  const popF = paint ? paint.startFrame + Math.round(0.6 * paint.dur * FPS) : 0;
  useEffect(() => {
    if (!paint) return;
    const D = paint.dur * 1000;
    const ids = [setTimeout(() => sound.spray(D * 0.4), D * 0.15), setTimeout(() => sound.play('pop', 1), D * 0.6),
      setTimeout(() => sound.play('boing', 0.6), D * 0.63), setTimeout(() => sound.play('tick', 0.8), D * 0.66), setTimeout(() => sound.play('hop', 0.5), D * 0.72)];
    return () => ids.forEach(clearTimeout);
  }, [paint]);

  // caméra : plan d'ensemble qui respire ; resserre sur le podium pendant la peinture
  const zoom = painting ? EASE.sine(clamp(range(u, 0, 0.12) - range(u, 0.86, 1))) : 0;
  const cam = {
    // podium en bas du cadre utile (y≈1170 px), file et ville qui montent derrière ; marge pour le chat TikTok en bas
    target: P.clone().add(new THREE.Vector3(0, lerp(CAM.ty, CAM.ty - 0.3, zoom), lerp(CAM.tz, CAM.tz + 0.5, zoom))),
    dist: lerp(CAM.dist, CAM.dist * 0.86, zoom), az: 5 * Math.sin(f / 300), el: lerp(CAM.el, CAM.el - 1, zoom), fov: 30,
  };

  // position du personnage peint : file -> podium -> pose -> mur des arrivés
  let curPos: [number, number, number] = [0, 0.33, 0], curPose: 'idle' | 'wave' | 'jump' | 'walk' = 'idle';
  if (paint && it) {
    const q0 = queuePos(0), w = wallPos(it.n % 10);
    if (u < 0.15) {const k = EASE.cubicOut(u / 0.15); curPos = [lerp(q0[0], 0, k), lerp(q0[1], 0.33, k) + 0.35 * Math.sin(k * Math.PI), lerp(q0[2], 0, k)];}
    else if (u > 0.86) {const k = EASE.sine(range(u, 0.86, 1)); curPos = [lerp(0, w[0], k), lerp(0.33, w[1], k), lerp(0, w[2], k)]; curPose = 'walk';}
    else curPose = it.n % 2 ? 'jump' : 'wave';
  }
  const recent = (state?.recent ?? []).filter((r) => !paint || r.n !== it?.n || !painting);
  const queue = (state?.queue ?? []).slice(0, QUEUE_SLOTS);

  return (
    <>
      <Canvas style={{position: 'absolute', inset: 0, width: 1080, height: 1920}} dpr={1} shadows
        gl={{antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}
        camera={{fov: 30, near: 0.1, far: 900, position: [0, 10, 20]}}
        onCreated={({scene}) => {scene.fog = new THREE.FogExp2(PALETTE.fog, 0.011);}}>
        <CameraRig state={cam} frame={f} />
        <Sky frame={f} />
        <NightLights focus={cam.target} span={Math.max(14, cam.dist * 1.1)} mapSize={2048} />
        <CityScene city={city} heroLampId={-1} levels={{
          windowLevel: (n: number) => (n <= total ? 1 : 0),
          lampLevel: (id: number) => (city.lamps[id]?.nearLots.some((n: number) => n <= total) ? 1 : 0),
        }} />
        <group position={P}>
          <Plaza frame={f} />
          <Graffeur frame={f} spray={sprayK} color={colors[0]} />
          <Spray frame={f} k={sprayK} colors={colors} />
          {/* file d'attente : fantômes avec pseudo, qui avancent vers le podium */}
          {queue.map((q, i) => (
            <Character key={q.id} seedKey={q.pseudo} frame={f} position={queuePos(i + (painting && u < 0.15 ? 0 : 0))} ghost
              label={i === 0 ? q.pseudo : undefined} labelPx={34} rotY={0} pose="idle" />
          ))}
          {/* personnage en cours : fantôme qui arrive puis personnage peint */}
          {painting && it && f < popF + 2 && (
            <Character seedKey={it.pseudo} frame={f} position={curPos} ghost outAt={popF - 4} pose="idle" />
          )}
          {painting && it && (
            <>
              <Character seedKey={it.pseudo} frame={f} position={curPos} apparence={it.look} metier={it.metier} couleur={it.couleur}
                popAt={popF} accessoryAt={popF + 5} label={it.pseudo} labelAt={popF + 4} labelPx={64} badge={`N°${it.n}`}
                pose={curPose} poseAt={popF + 10} jumpH={0.4} rotY={curPose === 'walk' ? Math.PI * 0.85 : 0} />
              <Burst x={0} y={1} z={0} at={popF} frame={f} n={16} color={colors[0]} radius={1.2} />
              <SlotMarker x={0} z={0} k={sprayK} pulse={0.5 + 0.5 * Math.sin(f / 3)} color={colors[0]} />
            </>
          )}
          {/* mur des derniers arrivés (10 places, position stable = n % 10) */}
          {recent.map((r, i) => (
            <Character key={r.n} seedKey={r.pseudo} frame={f} position={wallPos(r.n % 10)} apparence={r.look} metier={r.metier} couleur={r.couleur}
              label={i >= recent.length - 3 ? r.pseudo : undefined} labelPx={30} rotY={wallPos(r.n % 10)[0] > 0 ? -0.35 : 0.35} pose="idle" />
          ))}
          <CrowdFx frame={f} fx={fx} />
        </group>
      </Canvas>
      <Hud frame={f} state={state} paint={paint} u={u} fx={fx} />
    </>
  );
};
