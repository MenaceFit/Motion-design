// Photo de profil du compte « Le Peintre de Londres » (1080×1080) : le VRAI gentleman du live (même dessin que la scène),
// en gros plan, sur un médaillon bordeaux cerclé d'or — tout est centré pour le recadrage rond de TikTok.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Peintre, peintrePose, type PeintreProps, type PeintreEtat} from '../../../../projects/ville-10000/live/scene/londres/Peintre';

export type AvatarProps = {etat?: PeintreEtat; k?: number; t?: number};
export const avatarDefaults: AvatarProps = {etat: 'admire', k: 0.8, t: 3.2};

export const Avatar: React.FC<AvatarProps> = ({etat = 'admire', k = 0.8, t = 3.2}) => {
  const props = (tt: number): PeintreProps => ({t: tt, etat, k, cible: null, couleur: '#e2b13c', parle: 0, hoche: 0, public: true});
  // le squelette est lissé par des ressorts : on le laisse se poser (3 s simulées) avant de dessiner
  for (let tt = 0; tt < t; tt += 1 / 60) peintrePose(props(tt));
  const p = peintrePose(props(t));
  const cx = p.x + 34, cy = p.y - 676;                       // cadrage : la tête et le chapeau au centre
  const L = 660;                                               // largeur de la fenêtre de dessin (zoom)
  return (
    <AbsoluteFill style={{background: '#12091c'}}>
      <svg width={1080} height={1080} viewBox="0 0 1080 1080">
        <defs>
          <radialGradient id="av-fond" cx="0.5" cy="0.42" r="0.62"><stop offset="0" stopColor="#b02642" /><stop offset="0.55" stopColor="#6e1226" /><stop offset="1" stopColor="#24081a" /></radialGradient>
          <linearGradient id="av-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1b0" /><stop offset="0.35" stopColor="#e2b13c" /><stop offset="0.6" stopColor="#a8761a" /><stop offset="1" stopColor="#f6d77c" /></linearGradient>
          <clipPath id="av-rond"><circle cx={540} cy={540} r={512} /></clipPath>
        </defs>
        <circle cx={540} cy={540} r={540} fill="url(#av-fond)" />
        <g clipPath="url(#av-rond)">
          {/* rayons dorés très doux + coup de pinceau doré derrière la tête */}
          {Array.from({length: 18}, (_, i) => {const a = (i / 18) * Math.PI * 2; return <path key={i} d={`M540 470 L${540 + 900 * Math.cos(a)} ${470 + 900 * Math.sin(a)} L${540 + 900 * Math.cos(a + 0.12)} ${470 + 900 * Math.sin(a + 0.12)} Z`} fill="#ffd56b" opacity={0.06} />;})}
          <path d="M150 640 C 300 520, 520 470, 940 330" stroke="#e2b13c" strokeWidth={92} strokeLinecap="round" fill="none" opacity={0.28} />
          <path d="M190 700 C 360 600, 600 560, 900 470" stroke="#2b5fd9" strokeWidth={40} strokeLinecap="round" fill="none" opacity={0.25} />
          {/* le gentleman (dessin de la scène du live) */}
          <svg x={0} y={0} width={1080} height={1080} viewBox={`${cx - L / 2} ${cy - L / 2} ${L} ${L}`} overflow="visible">
            <Peintre {...props(t)} />
          </svg>
          {/* étincelles */}
          {[[200, 300, 22], [880, 250, 16], [860, 760, 20], [230, 820, 14], [760, 170, 12]].map(([x, y, s], i) =>
            <path key={i} d={`M${x} ${y - s} L${x + s * 0.3} ${y} L${x} ${y + s} L${x - s * 0.3} ${y} Z M${x - s} ${y} L${x} ${y + s * 0.3} L${x + s} ${y} L${x} ${y - s * 0.3} Z`} fill="#fff1b0" opacity={0.9} />)}
        </g>
        {/* anneau doré (cadre de portrait) */}
        <circle cx={540} cy={540} r={512} fill="none" stroke="#3a0712" strokeWidth={30} />
        <circle cx={540} cy={540} r={512} fill="none" stroke="url(#av-or)" strokeWidth={20} />
        <circle cx={540} cy={540} r={494} fill="none" stroke="#fff1b0" strokeWidth={3} opacity={0.7} />
      </svg>
    </AbsoluteFill>
  );
};
