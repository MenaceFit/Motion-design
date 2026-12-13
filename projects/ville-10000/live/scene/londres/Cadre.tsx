// Cadre doré du tableau, animé (coordonnées « atelier ») :
//  - moulure dorée à perles, rosaces aux quatre coins ;
//  - un REFLET de lumière fait le tour du cadre en permanence (un tour en 4 s ; trois fois plus vite quand c'est fini) ;
//  - pendant la peinture, un liseré lumineux part du haut et fait le tour au rythme du pinceau : le cadre « se remplit » ;
//  - nouveau portrait : petit rebond du cadre ; portrait fini : les rosaces s'illuminent et des étincelles jaillissent des
//    coins ; effacement : le cadre frissonne.
// Seules de petites zones bougent (un trait, quatre rosaces, quelques étincelles) : peu de débit pour la vidéo du live.
import React from 'react';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const backOut = (x: number) => {const c = 2.2, t = clamp(x) - 1; return 1 + (c + 1) * t * t * t + c * t * t;};
const ETINCELLE = (s: number) => `M0 ${-s} L${s * 0.28} 0 L0 ${s} L${-s * 0.28} 0 Z M${-s} 0 L0 ${s * 0.28} L${s} 0 L0 ${-s * 0.28} Z`;

type Props = {x: number; y: number; w: number; h: number; t: number; phase: string | null; k: number; reveal: number};

export const CadreAnime: React.FC<Props> = ({x, y, w, h, t, phase, k, reveal}) => {
  const B = 18;                                                       // épaisseur de la moulure
  const cx = x + w / 2, cy = y + h / 2;
  // tour du cadre en partant du milieu du haut, dans le sens des aiguilles d'une montre
  const tour = `M${cx} ${y} H${x + w} V${y + h} H${x} V${y} Z`;
  const fini = phase === 'pose';
  const pop = phase === 'approche' ? 1 + 0.03 * Math.sin(Math.PI * backOut(k)) : 1;
  const frisson = phase === 'effacement' ? 2.5 * Math.sin(t * 60) * (1 - k) : 0;
  const vitesse = fini ? 0.75 : 0.25;                                 // tours par seconde
  const eclat = fini ? clamp(k * 4) * (1 - clamp((k - 0.8) * 5)) : phase === 'peinture' ? 0.3 * reveal : 0;
  const coins: [number, number][] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const perles = [];
  for (let i = 0, n = Math.round((w + h) / 26); i < n; i++) {
    const u = (i + 0.5) / n, d = u * 2 * (w + h);
    perles.push(d < w ? [x + d, y] : d < w + h ? [x + w, y + d - w] : d < 2 * w + h ? [x + w - (d - w - h), y + h] : [x, y + h - (d - 2 * w - h)]);
  }
  return (
    <svg data-testid="cadre-anime" data-progression={phase === 'peinture' ? reveal.toFixed(2) : fini ? '1' : '0'} width={1} height={1}
      style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 2}}>
      <defs>
        <linearGradient id="cad-or" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0a8" /><stop offset="0.25" stopColor="#e2b13c" /><stop offset="0.5" stopColor="#9b6a16" />
          <stop offset="0.75" stopColor="#f3cf6a" /><stop offset="1" stopColor="#a8761a" />
        </linearGradient>
        <radialGradient id="cad-rosace"><stop offset="0" stopColor="#fffbe0" /><stop offset="0.5" stopColor="#f2c94c" /><stop offset="1" stopColor="#9b6a16" /></radialGradient>
      </defs>
      <g transform={`translate(${cx + frisson} ${cy}) scale(${pop}) translate(${-cx} ${-cy})`}>
        {/* moulure : ombre, or, filets sombres intérieur/extérieur, perles */}
        <rect x={x} y={y + 6} width={w} height={h} rx={6} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={B + 4} />
        <rect x={x} y={y} width={w} height={h} rx={6} fill="none" stroke="url(#cad-or)" strokeWidth={B} />
        <rect x={x - B / 2} y={y - B / 2} width={w + B} height={h + B} rx={9} fill="none" stroke="#6b4510" strokeWidth={2.5} />
        <rect x={x + B / 2} y={y + B / 2} width={w - B} height={h - B} rx={3} fill="none" stroke="#6b4510" strokeWidth={2.5} />
        {perles.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={2.6} fill="#fff3c4" opacity={0.75} />)}
        {/* progression de la peinture : le liseré lumineux fait le tour au rythme du pinceau */}
        {/* (halo = trait large translucide : un filtre « drop-shadow » rendait le trait invisible dans ce SVG) */}
        {phase === 'peinture' && <g data-testid="cadre-progression" data-k={clamp(reveal).toFixed(2)}>
          <path d={tour} pathLength={1} fill="none" stroke="#ffd34d" strokeWidth={20} strokeLinecap="round" opacity={0.45} strokeDasharray={`${clamp(reveal)} 1`} />
          <path d={tour} pathLength={1} fill="none" stroke="#fffbe0" strokeWidth={8} strokeLinecap="round" strokeDasharray={`${clamp(reveal)} 1`} />
        </g>}
        {/* reflet qui tourne (deux quand le portrait est fini) */}
        {(fini ? [0, 0.5] : [0]).map((d) => <g key={d} data-testid="cadre-reflet">
          <path d={tour} pathLength={1} fill="none" stroke="#fff3b0" strokeWidth={22} strokeLinecap="round" strokeDasharray="0.06 0.94" strokeDashoffset={-((t * vitesse + d) % 1) + 0.005} opacity={0.4} />
          <path d={tour} pathLength={1} fill="none" stroke="#ffffff" strokeWidth={8} strokeLinecap="round" strokeDasharray="0.05 0.95" strokeDashoffset={-((t * vitesse + d) % 1)} opacity={0.95} />
        </g>)}
        {/* rosaces des coins */}
        {coins.map(([px, py], i) => (
          <g key={i} transform={`translate(${px} ${py}) rotate(${i * 90 + (fini ? t * 90 : 0)}) scale(${1 + 0.35 * eclat})`}>
            {eclat > 0.05 && <circle r={30} fill="#fff3b0" opacity={0.35 * eclat} />}
            {[0, 1, 2, 3].map((p) => <ellipse key={p} cx={0} cy={-12} rx={7} ry={12} transform={`rotate(${p * 90 + 45})`} fill="url(#cad-rosace)" stroke="#6b4510" strokeWidth={1.5} />)}
            <circle r={9} fill="url(#cad-rosace)" stroke="#6b4510" strokeWidth={2} />
          </g>
        ))}
        {/* portrait fini : étincelles qui jaillissent des coins */}
        {fini && k < 0.7 && coins.map(([px, py], i) => Array.from({length: 5}, (_, j) => {
          const a = (i * 90 + 225 + (j - 2) * 22) * Math.PI / 180, d = 150 * backOut(clamp(k / 0.45)) * (0.6 + 0.12 * j);
          return <path key={`${i}-${j}`} d={ETINCELLE(11 - j)} transform={`translate(${px + Math.cos(a) * d} ${py + Math.sin(a) * d}) rotate(${t * 200 + j * 30})`}
            fill={j % 2 ? '#fff3b0' : '#ffd34d'} opacity={1 - clamp((k - 0.3) / 0.4)} />;
        }))}
      </g>
    </svg>
  );
};
