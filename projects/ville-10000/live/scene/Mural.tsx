// Le mur du graffeur : briques + portrait peint « passe par passe » à la bombe, tag du pseudo, puis effacement (buff).
import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {toon} from '../../src/scene/materials';

// tag placé au-dessus de 0,8 m : la tête du personnage (devant le mur) se projette vers 0,55 m vue de la caméra
export const WALL = {w: 3.7, h: 4.15, d: 0.35, z: -1.6, panel: 2.72, panelY: 2.86, tagY: 1.13};

// ------------------------------------------------------------------ textures procédurales (créées une fois)
let brickTex: THREE.CanvasTexture | null = null;
export function bricks() {
  if (brickTex) return brickTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 576;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a4458'; g.fillRect(0, 0, c.width, c.height);
  const bw = 64, bh = 32;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row * bh < c.height; row++) for (let x = -(row % 2) * bw / 2; x < c.width; x += bw) {
    const v = 0.82 + rnd() * 0.18;
    g.fillStyle = `rgb(${Math.round(200 * v)},${Math.round(190 * v)},${Math.round(176 * v)})`;
    g.fillRect(x + 3, row * bh + 3, bw - 6, bh - 6);
  }
  brickTex = new THREE.CanvasTexture(c);
  brickTex.colorSpace = THREE.SRGBColorSpace;
  brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
  return brickTex;
}

/** Monogramme graffiti (quand il n'y a pas de photo exploitable). */
export function monogram(pseudo: string, colors: string[] = ['#ff4f8b', '#5fd3ff']) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 512, 512);
  grd.addColorStop(0, colors[0] ?? '#ff4f8b'); grd.addColorStop(1, colors[1] ?? '#5fd3ff');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14; i++) { // éclaboussures
    g.fillStyle = `rgba(255,255,255,${0.15 + (i % 3) * 0.1})`;
    g.beginPath(); g.arc((i * 137) % 512, (i * 251) % 512, 8 + (i * 29) % 30, 0, Math.PI * 2); g.fill();
  }
  const letters = [...pseudo.replace(/[^\p{L}\p{N}]/gu, '')].slice(0, 2).join('').toUpperCase() || '?';
  g.font = `${letters.length > 1 ? 240 : 320}px "Archivo Black", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#16122a'; g.strokeText(letters, 256, 280);
  g.fillStyle = '#ffc24a'; g.fillText(letters, 256, 280);
  g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.strokeText(letters, 248, 270);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tag du pseudo (lettrage graffiti) + numéro d'habitant (ou une pastille libre : badge). */
export function tagTexture(pseudo: string, n: number, badge?: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192;
  const g = c.getContext('2d')!;
  let size = 120;
  g.font = `${size}px "Archivo Black", sans-serif`;
  while (g.measureText(pseudo).width > 760 && size > 40) {size -= 6; g.font = `${size}px "Archivo Black", sans-serif`;}
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  const w = g.measureText(pseudo).width;
  const x0 = (1024 - w - 220) / 2;
  g.save(); g.translate(x0, 100); g.rotate(-0.035);
  g.lineWidth = 26; g.strokeStyle = '#16122a'; g.strokeText(pseudo, 0, 0);
  const grd = g.createLinearGradient(0, -size / 2, 0, size / 2);
  grd.addColorStop(0, '#ffe27a'); grd.addColorStop(1, '#ff8a3c');
  g.fillStyle = grd; g.fillText(pseudo, 0, 0);
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.strokeText(pseudo, -3, -4);
  g.restore();
  // pastille numéro
  const bx = x0 + w + 40, label = badge ?? `N°${n}`;
  g.font = '56px "Archivo Black", sans-serif';
  const bw = g.measureText(label).width + 44;
  g.fillStyle = '#16122a'; g.beginPath(); g.roundRect(bx, 62, bw, 76, 38); g.fill();
  g.fillStyle = '#5fd3ff'; g.fillText(label, bx + 22, 102);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Invitation peinte quand la file est vide (boucle de démonstration) : silhouette « ? » + « TON PORTRAIT ICI ».
 * Ce n'est PAS un habitant : aucun pseudo, aucun numéro, rien n'est enregistré.
 */
let invite: {tex: THREE.CanvasTexture; tag: THREE.CanvasTexture} | null = null;
export function inviteTextures() {
  if (invite) return invite;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 512, 512);
  grd.addColorStop(0, '#ffc24a'); grd.addColorStop(0.55, '#ff7a6b'); grd.addColorStop(1, '#ff4f8b');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) { // brouillard de bombe
    g.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.18})`;
    g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 2 + rnd() * 16, 0, Math.PI * 2); g.fill();
  }
  // silhouette (tête + épaules) au pochoir
  g.fillStyle = '#16122a'; g.strokeStyle = '#ffffff'; g.lineWidth = 9;
  g.beginPath(); g.ellipse(256, 560, 210, 190, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.arc(256, 205, 104, 0, Math.PI * 2); g.fill(); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = '170px "Archivo Black", sans-serif';
  g.lineWidth = 10; g.strokeStyle = '#ff4f8b'; g.strokeText('?', 258, 214);
  g.fillStyle = '#ffc24a'; g.fillText('?', 258, 214);
  // lettrage
  const word = (txt: string, y: number, size: number, fill: string) => {
    g.font = `${size}px "Archivo Black", sans-serif`;
    g.lineWidth = Math.round(size * 0.28); g.strokeStyle = '#16122a'; g.strokeText(txt, 256, y);
    g.fillStyle = fill; g.fillText(txt, 256, y);
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.strokeText(txt, 253, y - 3);
  };
  word('TON PORTRAIT', 392, 58, '#ffffff');
  word('ICI ?', 458, 66, '#ffc24a');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  invite = {tex, tag: tagTexture('ABONNE-TOI !', 0, 'N°?')};
  return invite;
}

// ------------------------------------------------------------------ shader de peinture à la bombe
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const FRAG = `
uniform sampler2D uMap; uniform float uReveal; uniform float uErase; uniform float uTime; uniform float uRows; uniform float uWipe;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
void main(){
  // ordre de passage de la bombe : rangées en zigzag du haut vers le bas (uWipe=1 : simple balayage gauche->droite)
  float band = floor((1.0 - vUv.y) * uRows);
  float xr = mod(band, 2.0) < 0.5 ? vUv.x : 1.0 - vUv.x;
  float order = mix((band + xr) / uRows, vUv.x, uWipe) + (noise(vUv * 22.0) - 0.5) * 0.03;
  float front = uReveal * 1.04;
  // bornes de smoothstep TOUJOURS croissantes (inversées = comportement indéfini en GLSL : bug vu en revue visuelle)
  float painted = smoothstep(order - 0.006, order + 0.006, front);
  // brouillard de bombe juste devant le trait : quelques points de peinture
  float halo = smoothstep(order - 0.035, order, front) * (1.0 - painted);
  float speck = step(0.82, hash(floor(vUv * 300.0) + floor(uTime * 24.0)));
  // effacement (buff) : couche couleur mur du haut vers le bas, avec coulures
  float col = floor(vUv.x * 46.0);
  float drip = hash(vec2(col, 3.0)) * 0.10 * smoothstep(0.0, 0.4, uErase);
  float eFront = uErase * 1.2;
  float buffed = smoothstep(eFront - 0.01, eFront + 0.01, (1.0 - vUv.y) - drip + (noise(vUv * 14.0) - 0.5) * 0.04);
  vec4 tex = texture2D(uMap, vUv);
  float a = max(painted, halo * speck * 0.9) * buffed * tex.a; // le tag est transparent autour des lettres
  if (a < 0.01) discard;
  vec3 c = mix(tex.rgb * 0.75, tex.rgb, painted);
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

export function paintMaterial(rows = 9, wipe = 0) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: {uMap: {value: null}, uReveal: {value: 0}, uErase: {value: 0}, uTime: {value: 0}, uRows: {value: rows}, uWipe: {value: wipe}},
    vertexShader: VERT, fragmentShader: FRAG,
  });
}

/** Position (locale au mur) du « front » de la bombe pour une progression donnée — le robot vise ce point. */
export function sprayPoint(reveal: number, rows = 9): [number, number] {
  const r = Math.min(0.999, Math.max(0, reveal));
  const band = Math.floor(r * rows), xr = r * rows - band;
  const u = band % 2 === 0 ? xr : 1 - xr;
  const v = 1 - (band + 0.5) / rows;
  return [(u - 0.5) * WALL.panel, WALL.panelY + (v - 0.5) * WALL.panel];
}

export const Mural: React.FC<{tex: THREE.Texture | null; tag: THREE.Texture | null; reveal: number; tagReveal: number; erase: number; time: number}> =
  ({tex, tag, reveal, tagReveal, erase, time}) => {
    const wallMat = useMemo(() => {const m = toon('#ffffff').clone(); m.map = bricks(); return m;}, []);
    const pm = useMemo(() => paintMaterial(9, 0), []);
    const tm = useMemo(() => paintMaterial(1, 1), []);
    useEffect(() => () => {pm.dispose(); tm.dispose(); wallMat.dispose();}, [pm, tm, wallMat]);
    pm.uniforms.uMap.value = tex; pm.uniforms.uReveal.value = tex ? reveal : 0; pm.uniforms.uErase.value = erase; pm.uniforms.uTime.value = time;
    tm.uniforms.uMap.value = tag; tm.uniforms.uReveal.value = tag ? tagReveal : 0; tm.uniforms.uErase.value = erase; tm.uniforms.uTime.value = time;
    const frame = toon('#2b3157');
    return (
      <group position={[0, 0, WALL.z]}>
        <mesh position={[0, 0.12 + WALL.h / 2, 0]} material={wallMat} castShadow receiveShadow><boxGeometry args={[WALL.w, WALL.h, WALL.d]} /></mesh>
        {/* chaperon + socle */}
        <mesh position={[0, 0.12 + WALL.h + 0.06, 0]} material={frame} castShadow><boxGeometry args={[WALL.w + 0.2, 0.12, WALL.d + 0.12]} /></mesh>
        <mesh position={[0, 0.17, 0.02]} material={frame}><boxGeometry args={[WALL.w + 0.14, 0.12, WALL.d + 0.1]} /></mesh>
        {/* portrait peint */}
        <mesh position={[0, WALL.panelY, WALL.d / 2 + 0.004]} material={pm} renderOrder={2}><planeGeometry args={[WALL.panel, WALL.panel]} /></mesh>
        {/* tag du pseudo */}
        <mesh position={[0, WALL.tagY, WALL.d / 2 + 0.004]} material={tm} renderOrder={2}><planeGeometry args={[WALL.w - 0.15, (WALL.w - 0.15) * 192 / 1024]} /></mesh>
      </group>
    );
  };
