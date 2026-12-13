// Monde 3D commun à tous les épisodes : canvas, ciel, lumières, ville, caméra, tilt-shift.
import React from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {useVideoConfig} from 'remotion';
import {CameraRig, CamState, NightLights, Sky, TiltShift} from './scene/Stage';
import {CityScene, CityLevels} from './scene/City';
import {PALETTE} from './scene/materials';
import type {City} from './scene/types';
import {clamp} from './lib/anim';

export type Quality = {msaa?: number; shadow?: number; post?: boolean; aa?: boolean};
export const World: React.FC<{frame: number; city: City; cam: CamState; shake?: number; levels: CityLevels; children?: React.ReactNode; q?: Quality; heroLampId?: number}> =
  ({frame, city, cam, shake = 0, levels, children, q = {}, heroLampId = 0}) => {
    const {msaa = 0, shadow = 2048, post = false, aa = true} = q; // mesuré : composer WebGL = +5 s/image en SwiftShader -> flou DOM (DepthBlur)
    const {width, height} = useVideoConfig();
    // flou tilt-shift : léger en plan serré, marqué en plan large (effet maquette / diorama)
    const amount = 1.2 + 4.2 * clamp((Math.log(cam.dist) - Math.log(5)) / (Math.log(60) - Math.log(5)));
    return (
      <ThreeCanvas width={width} height={height} dpr={1} shadows={{type: THREE.PCFSoftShadowMap}}
        gl={{antialias: aa && !post, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}
        camera={{fov: 30, near: 0.1, far: 900, position: [10, 10, 10]}}
        onCreated={({scene}) => {scene.fog = new THREE.FogExp2(PALETTE.fog, 0.0085);}}>
        <CameraRig state={cam} shake={shake} frame={frame} />
        <Sky frame={frame} />
        <NightLights focus={cam.target} span={cam.dist * 0.62} mapSize={shadow} />
        <CityScene city={city} levels={levels} heroLampId={heroLampId} />
        {children}
        {post && <TiltShift focus={0.5} amount={amount} samples={msaa} />}
      </ThreeCanvas>
    );
  };

/** amount de flou de profondeur (px) selon la distance caméra : 1 en gros plan → 6 en plan large. */
export const blurFor = (dist: number) => 1 + 5 * clamp((Math.log(dist) - Math.log(5)) / (Math.log(60) - Math.log(5)));

/**
 * Faux tilt-shift (effet diorama) calculé par le compositeur du navigateur : deux bandes `backdrop-filter`
 * masquées en dégradé au-dessus du canvas WebGL. ~0,3 s/image contre ~5 s pour un composer WebGL logiciel.
 */
export const DepthBlur: React.FC<{px: number; focus?: number}> = ({px, focus = 0.5}) => {
  const band = (top: boolean): React.CSSProperties => ({
    position: 'absolute', left: 0, width: '100%', height: `${(top ? focus : 1 - focus) * 100}%`, [top ? 'top' : 'bottom']: 0,
    backdropFilter: `blur(${px}px)`, WebkitBackdropFilter: `blur(${px}px)`,
    maskImage: `linear-gradient(${top ? 'to bottom' : 'to top'}, black 0%, rgba(0,0,0,0.6) 35%, transparent 75%)`,
    WebkitMaskImage: `linear-gradient(${top ? 'to bottom' : 'to top'}, black 0%, rgba(0,0,0,0.6) 35%, transparent 75%)`,
  });
  if (px < 0.3) return null;
  return <><div style={band(true)} /><div style={band(false)} /></>;
};
