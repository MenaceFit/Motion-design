// Épisode n ≥ 2 — généré depuis data/residents.json : nouveaux habitants en gros plan, compteur, ville qui grandit, appel à commenter.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
// @ts-ignore
import {buildEpisode} from '../shared/episode.mjs';
// @ts-ignore
import {generateCity} from '../shared/city.mjs';
import {blurFor, DepthBlur, Quality, World} from './World';
import {Burst, cameraAt, CamKey, SlotMarker} from './scene/Stage';
import {Character, Pose} from './scene/Character';
import {Caption, CaptionSpec, Counter, Roll, SafeZones, useFonts, Vignette} from './overlay/Overlay';
import {keys, range} from './lib/anim';
import type {City, Resident} from './scene/types';

export type EpisodeProps = {numero: number; residents: Resident[]; safeZones?: boolean; q?: Quality};
type Ev = {n: number; pop: number; label: number | null; chip: number | null; window: number; pose: Pose; poseAt: number; close: boolean; until?: number};

export const episodeTimeline = (p: EpisodeProps) => buildEpisode({numero: p.numero, residents: p.residents as never});

export const Episode: React.FC<EpisodeProps> = (props) => {
  const f = useCurrentFrame();
  const ready = useFonts();
  const tl = useMemo(() => episodeTimeline(props), [props]);
  const city = useMemo(() => generateCity(tl.total) as City, [tl.total]);
  const byN = useMemo(() => new Map(props.residents.map((r) => [r.n, r])), [props.residents]);
  const evByN = useMemo(() => new Map((tl.events as Ev[]).map((e) => [e.n, e])), [tl]);
  const resolve = (at: unknown) => new THREE.Vector3(...(at as [number, number, number]));
  const cam = cameraAt(f, tl.cam as unknown as CamKey[], resolve as never);

  const winLevel = (n: number) => {
    if (n <= tl.prev) return 1;
    const e = evByN.get(n);
    if (!e || f < e.window) return 0;
    const k = f - e.window;
    return k < 6 ? [0.6, 0.1, 0.9, 0.3, 1, 0.8][k] : 1;
  };
  const lampLevel = (id: number) => {
    const l = city.lamps[id];
    return l ? Math.max(0, ...l.nearLots.map((n) => (n <= tl.total ? winLevel(n) : 0))) : 0;
  };

  // personnages visibles : les plus proches du point visé (coût de rendu maîtrisé)
  const R = Math.max(7, cam.dist * 0.55);
  const visible = useMemo(() => {
    const t = cam.target;
    return props.residents
      .map((r) => {const lot = city.lots[r.n - 1]; return {r, lot, d: Math.hypot(lot.slot[0] - t.x, lot.slot[1] - t.z)};})
      .filter((x) => x.d < R)
      .sort((a, b) => a.d - b.d)
      .slice(0, 40);
  }, [cam.target.x, cam.target.z, R, props.residents, city]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = tl.prev + (tl.counted as number[]).filter((c) => c <= f).length;
  const cta = tl.cta as {n: number; from: number; ghostAt: number; labelAt: number; outAt: number};
  const nl = city.lots[cta.n - 1];
  const blink = f >= cta.from ? 0.5 + 0.5 * Math.cos(((f - cta.from) / 10) * Math.PI * 2) : 0;

  if (!ready) return null;
  return (
    <AbsoluteFill style={{background: '#050817'}}>
      <World frame={f} city={city} cam={cam} levels={{windowLevel: winLevel, lampLevel}} q={props.q} heroLampId={-1}>
        {visible.map(({r, lot}) => {
          const e = evByN.get(r.n);
          if (e && f < e.pop) return null;
          // gros plan en cours : grande étiquette + badge ; plan moyen : petite ; plan large : aucune (lisibilité)
          const close = !!e?.close && cam.dist < 14 && f <= (e.until ?? 0);
          const showLabel = close || cam.dist < 20;
          const res = byN.get(r.n)!;
          return (
            <Character key={r.n} seedKey={res.pseudo} frame={f} position={[lot.slot[0], 0.12, lot.slot[1]]} metier={res.metier} couleur={res.couleur} apparence={res.look}
              popAt={e ? e.pop : -999} accessoryAt={e ? e.pop + 5 : undefined} label={showLabel ? res.pseudo : undefined}
              labelPx={close ? 84 : 40} labelAt={e?.label ?? undefined} badge={close ? `N°${r.n}` : undefined} jobChipAt={close && e?.chip ? e.chip : undefined}
              pose={e ? e.pose : 'idle'} poseAt={e ? e.poseAt : 0} jumpH={0.4} />
          );
        })}
        {(tl.events as Ev[]).filter((e) => e.close && f >= e.window && f <= (e.until ?? 0) + 10).map((e) => {
          // lumière de porche chaude sur l'arrivant (le visage reste lisible de nuit)
          const lot = city.lots[e.n - 1];
          const k = Math.min(1, (f - e.window) / 10) * (1 - range(f, e.until ?? 0, (e.until ?? 0) + 10));
          return <pointLight key={`pl${e.n}`} color="#ffb860" position={[lot.slot[0], 1.7, lot.slot[1] + 1.4]} intensity={5 * k} distance={7} decay={1.4} />;
        })}
        {(tl.events as Ev[]).filter((e) => e.close).map((e) => {
          const lot = city.lots[e.n - 1];
          return <Burst key={e.n} x={lot.slot[0]} y={0.7} z={lot.slot[1]} at={e.pop} frame={f} />;
        })}
        {nl && <SlotMarker x={nl.slot[0]} z={nl.slot[1]} k={f >= cta.from ? 1 - range(f, cta.ghostAt + 20, cta.ghostAt + 40) * 0.6 : 0} pulse={blink} />}
        {nl && f >= cta.ghostAt && (
          <Character seedKey="ton-pseudo" frame={f} position={[nl.slot[0], 0.12, nl.slot[1]]} ghost popAt={cta.ghostAt} label="TON PSEUDO" labelAt={cta.labelAt}
            labelPx={90} badge={`N°${cta.n}`} pose="wave" poseAt={cta.labelAt + 8} />
        )}
      </World>
      <DepthBlur px={blurFor(cam.dist)} />
      <Vignette fade={keys(f, [[0, 0.35], [8, 0]])} frame={f} />
      <Counter frame={f} inAt={54} outAt={tl.frames + 20} value={count} ticks={tl.counted as number[]} />
      {tl.roll && <Roll frame={f} roll={tl.roll} />}
      {(tl.captions as CaptionSpec[]).map((c, i) => <Caption key={i} c={c} frame={f} />)}
      {props.safeZones && <SafeZones />}
    </AbsoluteFill>
  );
};
