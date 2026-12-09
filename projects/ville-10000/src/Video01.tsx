// Vidéo n°1 « La ville est vide » — storyboard du brief, minutage dans shared/video01.mjs.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
// @ts-ignore
import {V1} from '../shared/video01.mjs';
// @ts-ignore
import {generateCity} from '../shared/city.mjs';
import {blurFor, DepthBlur, Quality, World} from './World';
import {Beacon, Burst, cameraAt, CamKey, HeroLamp, SlotMarker} from './scene/Stage';
import {Character} from './scene/Character';
import {Caption, CaptionSpec, Counter, FollowButton, JobPicker, SafeZones, useFonts, Vignette} from './overlay/Overlay';
// @ts-ignore
import {METIERS} from '../shared/metiers.mjs';
import {keys, popSpring, range, clamp, EASE} from './lib/anim';
import type {City} from './scene/types';

export type Video01Props = {safeZones?: boolean; q?: Quality};

export const Video01: React.FC<Video01Props> = ({safeZones = false, q}) => {
  const f = useCurrentFrame();
  const ready = useFonts();
  const city = useMemo(() => generateCity(0) as City, []);
  const lot = city.lots[0];
  const lamp = city.lamps[0];
  const [sx, sz] = lot.slot;
  const front = lot.z + lot.house.d / 2;

  const resolve = useMemo(() => {
    const m: Record<string, THREE.Vector3> = {
      lamp: new THREE.Vector3(lamp.x, 2.42, lamp.z - 0.42),
      wide: new THREE.Vector3(-1.5, 0, -3),
      wide2: new THREE.Vector3(sx + 1.5, 0, sz - 3),
      ghost: new THREE.Vector3(sx, 0.45, sz),
      house: new THREE.Vector3(sx * 0.7 + lot.x * 0.3, 0.6, sz - 0.4),
      swap: new THREE.Vector3(sx, 0.62, sz),
    };
    return (k: string) => m[k];
  }, [lamp, lot, sx, sz]);
  type Swap = {job: string; at: number};
  const swaps = V1.swaps as Swap[];

  const cam = cameraAt(f, V1.camera as CamKey[], resolve);
  let shake = 0;
  for (const s of V1.shake) if (f >= s.f) shake += s.amp * Math.exp(-(f - s.f) / s.decay);

  // niveaux de lumière
  const lampLevel = f < 100 ? keys(f, V1.lampFlickerOn) : keys(f, V1.lampFlickerOff);
  const w0 = V1.windowOn;
  const winLevel = f < w0 ? 0 : f < w0 + 8 ? [0.6, 0.1, 0.8, 0.3, 1, 0.7, 1, 1][f - w0] : 1;
  const spread = EASE.cubicOut(range(f, w0 + 4, w0 + 40)); // la lumière chaude s'étend
  const windowFade = 1 - range(f, 444, 470) * 0.0; // reste allumée jusqu'au bout (l'habitant n°1 est « à venir »)
  const levels = {
    windowLevel: (n: number) => (n === 1 && f < 448 ? winLevel * windowFade : 0),
    lampLevel: () => 0,
  };

  const blinkK = f >= V1.slotBlink[0] && f < 160 ? 1 - range(f, 140, 160) : 0;
  const blinkPulse = 0.5 + 0.5 * Math.cos(((f - V1.slotBlink[0]) / 10) * Math.PI * 2);
  const haloK = popSpring(f, V1.halo[0], 30, {damping: 14}) * (1 - range(f, V1.halo[1], V1.halo[1] + 12));
  const haloPulse = 0.5 + 0.5 * Math.sin(((f - V1.halo[0]) / 30) * Math.PI * 2);
  const fade = keys(f, V1.fade);

  // fenêtre héroïne : position pour la lumière ponctuelle
  const wx = lot.x - lot.house.doorSide * lot.house.w * 0.24;

  if (!ready) return null;
  return (
    <AbsoluteFill style={{background: '#050817'}}>
      <World frame={f} city={city} cam={cam} shake={shake} levels={levels} q={q}>
        <HeroLamp x={lamp.x} z={lamp.z} level={lampLevel} frame={f} />
        {f >= w0 && f < 452 && <pointLight color="#ffb04a" position={[wx, 0.85, front + 0.55]} intensity={4.5 * winLevel * (0.4 + 0.6 * spread)} distance={2 + 6 * spread} decay={1.4} />}
        <SlotMarker x={sx} z={sz} k={blinkK} pulse={blinkPulse} />
        <Beacon x={sx} z={sz} k={haloK} pulse={haloPulse} />
        {/* fantôme « TON PSEUDO » : place libre, pas un faux habitant */}
        {f >= V1.ghostPop && f < V1.ghostOut + 10 && (
          <Character seedKey="ton-pseudo" frame={f} position={[sx, 0.12, sz]} ghost popAt={V1.ghostPop} outAt={V1.ghostOut}
            label="TON PSEUDO" labelAt={V1.labelPop} labelPx={92} pose="wave" poseAt={V1.wave[0]} />
        )}
        {swaps.map((v, i) => {
          const outAt = i < swaps.length - 1 ? swaps[i + 1].at - 3 : V1.swapsOut;
          if (f < v.at || f > outAt + 10) return null;
          return <Character key={v.job} seedKey="ton-pseudo" frame={f} position={[sx, 0.12, sz]} metier={v.job} popAt={v.at} accessoryAt={v.at + 5}
            outAt={outAt} label="TON PSEUDO" labelPx={74} pose="jump" poseAt={v.at + 14} jumpH={0.32} />;
        })}
        {swaps.map((v) => <Burst key={v.job} x={sx} y={0.7} z={sz} at={v.at} frame={f} />)}
        <Burst x={sx} y={0.6} z={sz} at={V1.ghostPop} frame={f} color="#bcd2ff" />
      </World>
      <DepthBlur px={blurFor(cam.dist)} />
      <Vignette fade={fade} frame={f} />
      <JobPicker frame={f} inAt={swaps[0].at - 2} outAt={V1.swapsOut} y={1100} items={swaps.map((v) => ({emoji: (METIERS as Record<string, {emoji: string}>)[v.job].emoji, at: v.at}))} />
      <Counter frame={f} inAt={V1.counter.in} outAt={V1.counter.hide[0]} value={0} ticks={V1.counter.ticks} />
      <Counter frame={f} inAt={V1.counter.hide[1]} outAt={V1.counter.out} value={0} />
      {(V1.captions as CaptionSpec[]).map((c, i) => <Caption key={i} c={c} frame={f} />)}
      {(V1.follow as {at: number; tap: number; out: number; y: number}[]).map((b, i) => <FollowButton key={i} frame={f} {...b} />)}
      {safeZones && <SafeZones />}
    </AbsoluteFill>
  );
};
void clamp;
