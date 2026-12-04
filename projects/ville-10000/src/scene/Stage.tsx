// Éléments de plateau : ciel, lumières de nuit, lampadaire héros, halos, caméra, post-traitement (tilt-shift).
import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useFrame, useThree} from '@react-three/fiber';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {HorizontalTiltShiftShader} from 'three/examples/jsm/shaders/HorizontalTiltShiftShader.js';
import {VerticalTiltShiftShader} from 'three/examples/jsm/shaders/VerticalTiltShiftShader.js';
import {FXAAShader} from 'three/examples/jsm/shaders/FXAAShader.js';
import {EASE, EaseName, lerp, wobble} from '../lib/anim';
import {PALETTE, radialTex, toon} from './materials';
// @ts-ignore
import {rng} from '../../shared/city.mjs';

// ---------------------------------------------------------------- caméra
export type CamKey = {f: number; at: string; dist: number; az: number; el: number; fov: number; ease?: EaseName};
export type CamState = {target: THREE.Vector3; dist: number; az: number; el: number; fov: number};

export function cameraAt(f: number, keys: CamKey[], resolve: (at: string) => THREE.Vector3): CamState {
  let i = keys.findIndex((k) => k.f > f);
  if (i === -1) i = keys.length - 1;
  if (i === 0) i = 1;
  const a = keys[i - 1], b = keys[i];
  const raw = Math.min(1, Math.max(0, (f - a.f) / Math.max(1, b.f - a.f)));
  const t = EASE[b.ease ?? 'sine'](raw);
  const ta = resolve(a.at), tb = resolve(b.at);
  return {
    target: ta.clone().lerp(tb, t),
    dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)), // dolly perceptuellement linéaire
    az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), fov: lerp(a.fov, b.fov, t),
  };
}

export const CameraRig: React.FC<{state: CamState; shake?: number; frame: number}> = ({state, shake = 0, frame}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const az = (state.az * Math.PI) / 180, el = (state.el * Math.PI) / 180;
  const off = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(state.dist);
  const pos = state.target.clone().add(off);
  const tgt = state.target.clone();
  if (shake > 0) {
    const s = shake * Math.min(1, state.dist / 5);
    pos.x += s * wobble(frame * 1.9, 1); pos.y += s * wobble(frame * 2.3, 2);
    tgt.x += s * 0.5 * wobble(frame * 2.1, 3);
  }
  // micro-flottement permanent (caméra « à l'épaule » très douce) : jamais d'image figée
  pos.y += 0.012 * state.dist * Math.sin(frame / 41);
  cam.position.copy(pos);
  cam.fov = state.fov;
  // « cutaway » par le plan near : tout ce qui est entre la caméra et le sujet (rangée de maisons
  // de devant, arbres) est coupé => les plans serrés à basse altitude restent dégagés.
  cam.near = Math.max(0.05, state.dist - Math.max(3.4, state.dist * 0.55));
  cam.far = 900;
  cam.lookAt(tgt);
  cam.updateProjectionMatrix();
  return null;
};

// ---------------------------------------------------------------- ciel + étoiles
export const Sky: React.FC<{frame: number}> = ({frame}) => {
  const skyMat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {top: {value: new THREE.Color(PALETTE.skyTop)}, hor: {value: new THREE.Color(PALETTE.skyHorizon)}},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y*2.2, 0.0, 1.0); gl_FragColor = vec4(mix(hor, top, pow(h, 0.7)), 1.0); }',
  }), []);
  const stars = useMemo(() => {
    const r = rng(77);
    const pts: number[] = [];
    for (let i = 0; i < 420; i++) {
      const a = r() * Math.PI * 2, e = 0.06 + r() * 1.2;
      pts.push(Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);
  return (
    <group>
      <mesh material={skyMat}><sphereGeometry args={[400, 24, 12]} /></mesh>
      <points geometry={stars}>
        <pointsMaterial color="#dfe6ff" size={2.6} sizeAttenuation={false} transparent opacity={0.65 + 0.15 * Math.sin(frame / 9)} fog={false} depthWrite={false} />
      </points>
    </group>
  );
};

// ---------------------------------------------------------------- lumières de nuit
export const NightLights: React.FC<{focus: THREE.Vector3; span: number; mapSize?: number}> = ({focus, span, mapSize = 2048}) => {
  const dir = useMemo(() => new THREE.DirectionalLight('#aab8ff', 1.7), []);
  const half = Math.min(48, Math.max(5, span));
  dir.position.set(focus.x - 22, focus.y + 34, focus.z - 12);
  dir.target.position.copy(focus);
  dir.target.updateMatrixWorld();

  if (dir.shadow.mapSize.x !== mapSize) {dir.shadow.mapSize.set(mapSize, mapSize); dir.shadow.map?.dispose(); dir.shadow.map = null as never;}
  dir.castShadow = mapSize > 0;
  dir.shadow.bias = -0.0004;
  dir.shadow.normalBias = 0.03;
  const sc = dir.shadow.camera as THREE.OrthographicCamera;
  sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 120;
  sc.updateProjectionMatrix();
  return (
    <>
      <primitive object={dir} />
      <primitive object={dir.target} />
      <hemisphereLight args={['#5a63c0', '#1c1a33', 0.85]} />
      <ambientLight color="#26305e" intensity={0.35} />
    </>
  );
};

// ---------------------------------------------------------------- lampadaire héros (détaillé)
const glowConeMat = (level: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: {k: {value: level}, c: {value: new THREE.Color(PALETTE.warm)}},
  vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform float k; uniform vec3 c; varying vec2 vU; void main(){ float a = pow(vU.y, 2.2) * 0.22 * k; gl_FragColor = vec4(c * a, a); }',
});

export const HeroLamp: React.FC<{x: number; z: number; level: number; frame: number}> = ({x, z, level, frame}) => {
  const metal = toon('#2b3147');
  const glass = useMemo(() => new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), []);
  glass.color.set('#3a4366').lerp(new THREE.Color('#ffe2a0'), level).multiplyScalar(1 + 1.6 * level);
  const cone = useMemo(() => glowConeMat(0), []);
  cone.uniforms.k.value = level;
  const headY = 2.62;
  // papillons de nuit autour de la lanterne (vie dans le plan serré)
  const moths = level > 0.3 ? [0, 1, 2, 3].map((i) => {
    const t = frame / (13 + i * 3) + i * 1.7;
    return <mesh key={i} position={[x + Math.cos(t) * (0.34 + 0.08 * i), headY + 0.1 + Math.sin(t * 1.7) * 0.18, z - 0.42 + Math.sin(t) * (0.3 + 0.06 * i)]}>
      <sphereGeometry args={[0.012, 4, 3]} /><meshBasicMaterial color="#fff3cf" toneMapped={false} />
    </mesh>;
  }) : null;
  return (
    <group>
      <mesh position={[x, 0.2, z]} material={metal} castShadow><cylinderGeometry args={[0.13, 0.17, 0.32, 8]} /></mesh>
      <mesh position={[x, 1.4, z]} material={metal} castShadow><cylinderGeometry args={[0.045, 0.06, 2.4, 8]} /></mesh>
      <mesh position={[x, 2.55, z - 0.21]} material={metal}><boxGeometry args={[0.06, 0.06, 0.46]} /></mesh>
      <group position={[x, headY, z - 0.42]}>
        <mesh material={glass} position={[0, -0.12, 0]}><cylinderGeometry args={[0.13, 0.09, 0.26, 6]} /></mesh>
        <mesh material={metal} position={[0, 0.07, 0]} castShadow><coneGeometry args={[0.24, 0.17, 6]} /></mesh>
        <mesh material={metal} position={[0, 0.18, 0]}><sphereGeometry args={[0.04, 6, 4]} /></mesh>
        <mesh material={metal} position={[0, -0.26, 0]}><cylinderGeometry args={[0.1, 0.1, 0.03, 6]} /></mesh>
        {level > 0.01 && <>
          <pointLight color="#ffb655" intensity={7 * level} distance={11} decay={1.5} position={[0, -0.15, 0.05]} />
          <sprite position={[0, -0.12, 0.02]} scale={[1.7, 1.7, 1]}>
            <spriteMaterial map={radialTex('soft')} color={PALETTE.warmHot} transparent opacity={0.95 * level} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
          <sprite position={[0, -0.12, 0.02]} scale={[6.5, 6.5, 1]}>
            <spriteMaterial map={radialTex('soft')} color={PALETTE.warm} transparent opacity={0.34 * level} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
          <sprite position={[0, -0.6, 0.3]} scale={[9, 9, 1]}>
            <spriteMaterial map={radialTex('pool')} color="#ff9a3c" transparent opacity={0.05 * level} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
          <mesh material={cone} position={[0, -1.34, 0]}><coneGeometry args={[1.5, 2.3, 24, 1, true]} /></mesh>
        </>}
      </group>
      {level > 0.01 && <mesh position={[x, 0.135, z - 0.3]} rotation={[-Math.PI / 2, 0, 0]} scale={[5.4, 5.4, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={radialTex('pool')} color={PALETTE.warm} transparent opacity={0.55 * level} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>}
      {moths}
    </group>
  );
};

// ---------------------------------------------------------------- emplacement libre (anneau qui clignote) + halo
export const SlotMarker: React.FC<{x: number; z: number; k: number; pulse: number; color?: string}> = ({x, z, k, pulse, color = '#ffd27a'}) => {
  if (k <= 0.001) return null;
  return (
    <group position={[x, 0.15, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[0.95 * k * (1 + 0.12 * pulse), 0.95 * k * (1 + 0.12 * pulse), 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={radialTex('ring')} color={color} transparent opacity={(0.55 + 0.45 * pulse) * k} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1.8 * k, 1.8 * k, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={radialTex('pool')} color={color} transparent opacity={0.25 * k * (0.5 + 0.5 * pulse)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Colonne de lumière + halo au sol qui pulse (« la place du n°1 »). */
export const Beacon: React.FC<{x: number; z: number; k: number; pulse: number}> = ({x, z, k, pulse}) => {
  const mat = useMemo(() => glowConeMat(0), []);
  mat.uniforms.k.value = k * (0.7 + 0.6 * pulse);
  if (k <= 0.001) return null;
  return (
    <group position={[x, 0.15, z]}>
      <mesh material={mat} position={[0, 2.2, 0]} rotation={[Math.PI, 0, 0]}><cylinderGeometry args={[0.55, 0.75, 4.4, 20, 1, true]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[2.6 * k * (1 + 0.25 * pulse), 2.6 * k * (1 + 0.25 * pulse), 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={radialTex('ring')} color="#ffd27a" transparent opacity={0.9 * k} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[5 * k, 5 * k, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={radialTex('pool')} color="#ffb347" transparent opacity={0.4 * k * (0.6 + 0.4 * pulse)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

// ---------------------------------------------------------------- post-traitement : tilt-shift (effet diorama)
export const TiltShift: React.FC<{focus: number; amount: number; samples?: number}> = ({focus, amount, samples = 4}) => {
  const {gl, scene, camera, size} = useThree();
  const composer = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(size.width, size.height, {type: THREE.HalfFloatType, samples});
    const c = new EffectComposer(gl, rt);
    c.setPixelRatio(1);
    c.setSize(size.width, size.height);
    c.addPass(new RenderPass(scene, camera));
    const h = new ShaderPass(HorizontalTiltShiftShader);
    const v = new ShaderPass(VerticalTiltShiftShader);
    c.addPass(h); c.addPass(v);
    c.addPass(new OutputPass());
    if (!samples) { // sans MSAA (2× plus rapide en WebGL logiciel) : FXAA en fin de chaîne
      const fx = new ShaderPass(FXAAShader);
      fx.uniforms.resolution.value.set(1 / size.width, 1 / size.height);
      c.addPass(fx);
    }
    return {c, h, v};
  }, [gl, scene, camera, size.width, size.height, samples]);
  useEffect(() => () => composer.c.dispose(), [composer]);
  composer.h.uniforms.h.value = amount / size.width;
  composer.v.uniforms.v.value = amount / size.height;
  composer.h.uniforms.r.value = focus;
  composer.v.uniforms.r.value = focus;
  useFrame(() => composer.c.render(), 1);
  return null;
};

// ---------------------------------------------------------------- éclat de particules (apparition / swap)
export const Burst: React.FC<{x: number; y: number; z: number; at: number; frame: number; n?: number; color?: string; radius?: number}> =
  ({x, y, z, at, frame, n = 12, color = '#ffd27a', radius = 0.9}) => {
    const t = (frame - at) / 16;
    if (t < 0 || t > 1) return null;
    const r = rng(at * 13 + 7);
    const parts = Array.from({length: n}, (_, i) => {
      const a = (i / n) * Math.PI * 2 + r() * 0.4, up = 0.3 + r() * 0.9, sp = 0.7 + r() * 0.5;
      const k = 1 - Math.pow(1 - t, 3);
      return (
        <sprite key={i} position={[x + Math.cos(a) * radius * sp * k, y + up * k * 0.8 - 0.4 * t * t, z + Math.sin(a) * radius * sp * k * 0.6]} scale={[0.16 * (1 - t), 0.16 * (1 - t), 1]}>
          <spriteMaterial map={radialTex('soft')} color={color} transparent opacity={1 - t} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      );
    });
    return <group>{parts}</group>;
  };
