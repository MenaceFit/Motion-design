// character-rig — étiquette de pseudo en billboard, taille CONSTANTE à l'écran (toujours lisible).
import React from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';

export const LABEL_FONT = '"Archivo Black", "Noto Color Emoji", sans-serif';

type LabelStyle = 'solid' | 'ghost' | 'job';
const CENTER_B = new THREE.Vector2(0.5, 0), CENTER_T = new THREE.Vector2(0.5, 1);
const texCache = new Map<string, {tex: THREE.CanvasTexture; aspect: number}>();
// Cache LRU borné : au-delà de la limite, la texture la moins récemment utilisée est libérée (dispose).
// (Une étiquette encore affichée est simplement ré-envoyée au GPU par three.js si besoin.)
let LABEL_LIMIT = 96;
export const setLabelCacheLimit = (n: number) => {LABEL_LIMIT = n;};
export const labelCacheSize = () => texCache.size;

/** Dessine une pastille arrondie + pointe, texte centré. Mise en cache par contenu. */
export function labelTexture(text: string, style: LabelStyle = 'solid', badge?: string) {
  const key = `${text}|${style}|${badge ?? ''}`;
  const hit = texCache.get(key);
  if (hit) {texCache.delete(key); texCache.set(key, hit); return hit;}
  const H = 176, PAD = 46, FS = 88;
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  g.font = `${FS}px ${LABEL_FONT}`;
  const tw = g.measureText(text).width;
  g.font = `${FS * 0.62}px ${LABEL_FONT}`;
  const bw = badge ? g.measureText(badge).width + 44 : 0;
  const W = Math.ceil(tw + PAD * 2 + bw + (badge ? 18 : 0));
  c.width = W + 16; c.height = H + 44;
  const g2 = c.getContext('2d')!;
  const x0 = 8, y0 = 8, w = W, h = H - 14, r = h / 2;
  const fill = style === 'ghost' ? 'rgba(220,232,255,0.92)' : style === 'job' ? '#ffc24a' : '#ffffff';
  const ink = style === 'job' ? '#2a1a05' : '#141a3a';
  // ombre portée douce
  g2.fillStyle = 'rgba(5,8,25,0.45)';
  g2.beginPath(); g2.roundRect(x0 + 4, y0 + 10, w, h, r); g2.fill();
  // pastille + pointe
  g2.fillStyle = fill;
  g2.beginPath(); g2.roundRect(x0, y0, w, h, r); g2.fill();
  g2.beginPath(); g2.moveTo(x0 + w / 2 - 20, y0 + h - 2); g2.lineTo(x0 + w / 2, y0 + h + 26); g2.lineTo(x0 + w / 2 + 20, y0 + h - 2); g2.fill();
  if (style === 'ghost') {
    g2.setLineDash([18, 12]); g2.lineWidth = 7; g2.strokeStyle = '#6f8fe0';
    g2.beginPath(); g2.roundRect(x0 + 6, y0 + 6, w - 12, h - 12, r - 6); g2.stroke(); g2.setLineDash([]);
  }
  let tx = x0 + PAD;
  if (badge) {
    g2.fillStyle = '#ffc24a';
    g2.beginPath(); g2.roundRect(x0 + 18, y0 + 20, bw, h - 40, (h - 40) / 2); g2.fill();
    g2.fillStyle = '#2a1a05'; g2.font = `${FS * 0.62}px ${LABEL_FONT}`; g2.textBaseline = 'middle';
    g2.fillText(badge, x0 + 18 + 22, y0 + h / 2 + 2);
    tx = x0 + 18 + bw + 22;
  }
  g2.fillStyle = ink; g2.font = `${FS}px ${LABEL_FONT}`; g2.textBaseline = 'middle';
  g2.fillText(text, tx, y0 + h / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const out = {tex, aspect: c.width / c.height};
  texCache.set(key, out);
  while (texCache.size > LABEL_LIMIT) {const [k, v] = texCache.entries().next().value!; texCache.delete(k); v.tex.dispose();}
  return out;
}

/**
 * Billboard à taille fixe en PIXELS (pxH = hauteur de la pastille à l'écran, 1920 px de haut).
 * sizeAttenuation=false => la taille ne dépend plus de la distance, seulement du FOV (compensé ici).
 */
export const Label: React.FC<{text: string; position: [number, number, number]; pxH?: number; scale?: number; style?: LabelStyle; badge?: string; opacity?: number; anchor?: 'bottom' | 'top'}> =
  ({text, position, pxH = 70, scale = 1, style = 'solid', badge, opacity = 1, anchor = 'bottom'}) => {
    const {camera, size} = useThree();
    // lookup à chaque rendu (Map) : une étiquette affichée reste « récente » et n'est jamais évincée du cache
    const {tex, aspect} = labelTexture(text, style, badge);
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 30;
    const worldPerPx = (2 * Math.tan((fov * Math.PI) / 360)) / size.height;
    const h = pxH * (220 / 176) * worldPerPx * scale; // la texture inclut marge + pointe
    if (scale <= 0.001 || opacity <= 0.001) return null;
    return (
      <sprite position={position} scale={[h * aspect, h, 1]} center={anchor === 'bottom' ? CENTER_B : CENTER_T} renderOrder={10}>
        <spriteMaterial map={tex} sizeAttenuation={false} transparent opacity={opacity} depthTest={false} depthWrite={false} toneMapped={false} />
      </sprite>
    );
  };
