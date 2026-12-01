import React from 'react';
import {ClarityTheme, rgba, ramp, EO, EIO, mix, rand, SANS} from './theme';

/**
 * Flou directionnel (motion blur 1 axe) via filtre SVG anisotrope : feGaussianBlur stdDeviation="x y".
 * Moins cher que le motion blur multi-échantillons de @remotion/motion-blur et suffisant pour des
 * mouvements rectilignes (whip, slide, rise). bx/by en px. id unique par instance.
 */
export const DirBlur: React.FC<{id: string; bx: number; by: number; style?: React.CSSProperties; children: React.ReactNode}> = ({id, bx, by, style, children}) => {
  const on = bx > 0.3 || by > 0.3;
  return (
    <>
      {on && (
        <svg width={0} height={0} style={{position: 'absolute'}}>
          <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={`${bx.toFixed(2)} ${by.toFixed(2)}`} />
          </filter>
        </svg>
      )}
      <div style={{position: 'absolute', inset: 0, filter: on ? `url(#${id})` : undefined, ...style}}>{children}</div>
    </>
  );
};

/** Halo doux (radial) derrière un mot-clé — mesuré ref09 : #ebf7ea sur fond blanc */
export const Glow: React.FC<{x: number; y: number; w: number; h: number; color: string; o: number}> = ({x, y, w, h, color, o}) => (
  <div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, opacity: o, borderRadius: '50%',
    background: `radial-gradient(closest-side, ${rgba(color, 0.55)}, ${rgba(color, 0.22)} 55%, ${rgba(color, 0)} 100%)`}} />
);

/** Anneaux décoratifs : "thin" = cercles fins d'accent qui entrent des coins ; "soft" = anneaux épais flous qui tournent */
export const DecoRings: React.FC<{th: ClarityTheme; lt: number; dur: number; mode: 'thin' | 'soft'; seed?: number}> = ({th, lt, dur, mode, seed = 1}) => {
  if (mode === 'thin') {
    const k = ramp(lt, 0.1, 0.9);
    const ring = (cx: number, cy: number, r: number, dx: number, dy: number, delay: number) => {
      const kk = ramp(lt, 0.1 + delay, 0.9 + delay);
      return <circle cx={cx + dx * (1 - kk)} cy={cy + dy * (1 - kk)} r={r} fill="none" stroke={th.accentLight} strokeWidth={4} opacity={0.75 * kk} />;
    };
    return (
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: k}}>
        {ring(-60, 80, 330, -480, -480, 0)}
        {ring(1080, 1880, 300, 480, 480, 0.08)}
        {ring(-40, 1960, 260, -380, 380, 0.16)}
      </svg>
    );
  }
  // anneaux épais flous qui tournent (~55°/s), orbitent et respirent : c'est ce qui garde le plan vivant
  // (mesuré ref09 : mouvement 0,8–1,2 sur la séquence pastilles alors que le texte est immobile)
  const a = lt * 55 + seed * 37;
  const br = 1 + 0.08 * Math.sin(lt * 1.9 + seed);
  const ox = Math.sin(lt * 0.9 + seed) * 70, oy = Math.cos(lt * 0.7 + seed) * 50;
  const k = ramp(lt, 0, 0.6);
  const col = th.accentSoft;
  const R1 = {x: 1000 + ox, y: 140 + oy}, R2 = {x: 70 - ox, y: 1790 - oy};
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: k, filter: 'blur(8px)'}}>
      <g transform={`rotate(${a} ${R1.x} ${R1.y}) translate(${R1.x} ${R1.y}) scale(${br}) translate(${-R1.x} ${-R1.y})`}>
        <circle cx={R1.x} cy={R1.y} r={330} fill="none" stroke={col} strokeWidth={110} strokeDasharray="1400 680" />
        <circle cx={R1.x} cy={R1.y} r={330} fill="none" stroke={th.accentLight} strokeOpacity={0.18} strokeWidth={60} strokeDasharray="500 1580" />
      </g>
      <g transform={`rotate(${-a * 1.2} ${R2.x} ${R2.y}) translate(${R2.x} ${R2.y}) scale(${2 - br}) translate(${-R2.x} ${-R2.y})`}>
        <circle cx={R2.x} cy={R2.y} r={310} fill="none" stroke={col} strokeWidth={105} strokeDasharray="1200 750" />
        <circle cx={R2.x} cy={R2.y} r={310} fill="none" stroke={th.accentLight} strokeOpacity={0.18} strokeWidth={55} strokeDasharray="450 1500" />
      </g>
    </svg>
  );
};

/** Petits symboles qui montent en fondu autour d'un mot-clé (€, $, %, +…) */
export const Particles: React.FC<{x: number; y: number; t0: number; lt: number; symbol: string; color: string; n?: number}> = ({x, y, t0, lt, symbol, color, n = 5}) => (
  <>
    {Array.from({length: n}).map((_, i) => {
      const d = lt - t0 - i * 0.07;
      if (d < 0 || d > 1.6) return null;
      const px = x + (rand(i + 3) - 0.5) * 260;
      const py = y + 40 + (rand(i + 11) - 0.3) * 90 - d * 70;
      const o = Math.min(1, d / 0.15) * Math.max(0, 1 - d / 1.6);
      return <div key={i} style={{position: 'absolute', left: px, top: py, fontFamily: SANS, fontWeight: 600, fontSize: 26 + rand(i) * 14, color, opacity: o}}>{symbol}</div>;
    })}
  </>
);

/** Crochets de cadrage (viseur) — coins en L */
export const Brackets: React.FC<{x: number; y: number; w: number; h: number; len?: number; color: string; sw?: number; o?: number}> = ({x, y, w, h, len = 90, color, sw = 5, o = 1}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: o, overflow: 'visible'}}>
    <g fill="none" stroke={color} strokeWidth={sw} strokeLinecap="square">
      <path d={`M${x} ${y + len} V${y} H${x + len}`} />
      <path d={`M${x + w - len} ${y} H${x + w} V${y + len}`} />
      <path d={`M${x} ${y + h - len} V${y + h} H${x + len}`} />
      <path d={`M${x + w - len} ${y + h} H${x + w} V${y + h - len}`} />
    </g>
  </svg>
);

/** Ellipse « dessinée à la main » autour d'un mot (tracé progressif + halo) */
export const HandEllipse: React.FC<{cx: number; cy: number; rx: number; ry: number; k: number; color: string; soft: string}> = ({cx, cy, rx, ry, k, color, soft}) => {
  // ellipse légèrement irrégulière qui se referme en dépassant (+12 %) comme un trait de feutre
  const pts: string[] = [];
  const N = 90;
  for (let i = 0; i <= N * 1.12; i++) {
    const a = -Math.PI * 0.62 + (i / N) * Math.PI * 2;
    const wob = 1 + 0.025 * Math.sin(a * 3 + 1) + (i / N) * 0.035;
    pts.push(`${(cx + Math.cos(a) * rx * wob).toFixed(1)},${(cy + Math.sin(a) * ry * wob - (i / N) * 6).toFixed(1)}`);
  }
  const len = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) * 1.14;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <ellipse cx={cx} cy={cy} rx={rx * 1.25} ry={ry * 1.7} fill={soft} opacity={0.65 * k} style={{filter: 'blur(28px)'}} />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray={len} strokeDashoffset={len * (1 - k)} style={{filter: `drop-shadow(0 0 10px ${rgba(color, 0.45)})`}} />
    </svg>
  );
};

/** Entrée/sortie de plan : transforme + flou directionnel. Retourne le style à appliquer au conteneur du plan. */
export type Trans = 'cut' | 'whipUp' | 'whipDown' | 'whipLeft' | 'whipRight' | 'zoomIn' | 'zoomOut' | 'blur';
export const transitionStyle = (kind: Trans, p: number, dir: 'in' | 'out') => {
  // p : 0 = plan pleinement visible, 1 = hors champ. (in : p décroît 1→0 ; out : p croît 0→1)
  const s = dir === 'in' ? 1 : -1;
  switch (kind) {
    case 'whipUp': return {ty: s * 1300 * p, tx: 0, sc: 1, rot: 0, bx: 0, by: 70 * Math.sin(Math.PI * Math.min(1, p * 1.2)), o: 1};
    case 'whipDown': return {ty: -s * 1300 * p, tx: 0, sc: 1, rot: 0, bx: 0, by: 70 * Math.sin(Math.PI * Math.min(1, p * 1.2)), o: 1};
    case 'whipLeft': return {tx: s * 1100 * p, ty: 0, sc: 1, rot: 0, bx: 80 * Math.sin(Math.PI * Math.min(1, p * 1.2)), by: 0, o: 1};
    case 'whipRight': return {tx: -s * 1100 * p, ty: 0, sc: 1, rot: 0, bx: 80 * Math.sin(Math.PI * Math.min(1, p * 1.2)), by: 0, o: 1};
    case 'zoomIn': return {tx: 0, ty: 0, sc: dir === 'in' ? mix(1, 0.55, p) : mix(1, 2.4, p), rot: 0, bx: 24 * p, by: 24 * p, o: 1 - p * 0.9};
    case 'zoomOut': return {tx: 0, ty: 0, sc: dir === 'in' ? mix(1, 1.9, p) : mix(1, 0.6, p), rot: 0, bx: 20 * p, by: 20 * p, o: 1 - p * 0.9};
    case 'blur': return {tx: 0, ty: 0, sc: mix(1, 1.08, p), rot: 0, bx: 18 * p, by: 18 * p, o: 1 - p};
    default: return {tx: 0, ty: 0, sc: 1, rot: 0, bx: 0, by: 0, o: 1};
  }
};

export {EIO, EO};
