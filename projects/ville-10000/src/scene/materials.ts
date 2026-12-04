// Matériaux et textures procédurales partagés (toon / low-poly, nuit).
import * as THREE from 'three';

// Dégradé toon 4 tons (NearestFilter = paliers nets, look cel-shading doux)
let _grad: THREE.DataTexture | null = null;
export const toonGradient = () => {
  if (_grad) return _grad;
  const data = new Uint8Array([70, 70, 70, 255, 140, 140, 140, 255, 205, 205, 205, 255, 255, 255, 255, 255]);
  _grad = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  _grad.minFilter = THREE.NearestFilter;
  _grad.magFilter = THREE.NearestFilter;
  _grad.needsUpdate = true;
  return _grad;
};

const toonCache = new Map<string, THREE.MeshToonMaterial>();
export const toon = (color: string, opts: {emissive?: string; ei?: number; key?: string} = {}) => {
  const k = `${color}|${opts.emissive}|${opts.ei}|${opts.key ?? ''}`;
  if (!toonCache.has(k)) {
    toonCache.set(k, new THREE.MeshToonMaterial({
      color, gradientMap: toonGradient(),
      emissive: opts.emissive ?? '#000000', emissiveIntensity: opts.ei ?? 0,
    }));
  }
  return toonCache.get(k)!;
};

// Texture radiale (halo, flaque de lumière) — dégradé gaussien doux
const radialCache = new Map<string, THREE.CanvasTexture>();
export const radialTex = (kind: 'soft' | 'pool' | 'ring' = 'soft') => {
  if (radialCache.has(kind)) return radialCache.get(kind)!;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  if (kind === 'ring') {
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(128, 128, 112 - i * 2, 0, Math.PI * 2);
      g.strokeStyle = `rgba(255,255,255,${[1, 0.5, 0.25][i]})`;
      g.lineWidth = [10, 18, 28][i];
      g.stroke();
    }
  } else {
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    if (kind === 'soft') {
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.18, 'rgba(255,255,255,0.55)');
      grd.addColorStop(0.45, 'rgba(255,255,255,0.14)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      grd.addColorStop(0, 'rgba(255,255,255,0.9)');
      grd.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  radialCache.set(kind, t);
  return t;
};

export const PALETTE = {
  skyTop: '#060a1f',
  skyHorizon: '#1b2a5c',
  fog: '#0e1838',
  ground: '#1f3a3a',
  grass: '#24443f',
  road: '#1a1f33',
  sidewalk: '#4a5270',
  roadLine: '#8b8fa6',
  moon: '#b8c8ff',
  warm: '#ffb347',
  warmHot: '#ffd27a',
  windowOff: '#1e2a4a',
  windowOn: '#ffc35c',
  accent: '#ffc24a',
};
