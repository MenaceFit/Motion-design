// Effets des promos : éclaboussures de peinture + étincelles dorées aux impacts, transitions « coup de pinceau »,
// « rideau de théâtre » et « flash ». Toutes déterministes (random(seed)) : chaque image est rendue à l'identique.
import React from 'react';
import {random, Easing} from 'remotion';
import {C} from './Elements';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const PALETTE = [C.bordeaux, C.or, C.bleu, C.creme, '#d6336c', '#f08c2e'];

export type Eclat = {t: number; x: number; y: number; force?: number; couleurs?: string[]};

function tache(seed: string, r: number) {
  // contour irrégulier lissé (courbes quadratiques passant par les milieux)
  const n = 14;
  const pts = Array.from({length: n}, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    const rr = r * (0.72 + 0.45 * random(`${seed}-${i}`));
    return [rr * Math.cos(a), rr * Math.sin(a)];
  });
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    d += i === 0 ? `M${m[0].toFixed(1)} ${m[1].toFixed(1)}` : '';
    const nx = pts[(i + 1) % n], mm = [(q[0] + nx[0]) / 2, (q[1] + nx[1]) / 2];
    d += ` Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${mm[0].toFixed(1)} ${mm[1].toFixed(1)}`;
  }
  return d + ' Z';
}

export const Eclats: React.FC<{t: number; eclats: Eclat[]}> = ({t, eclats}) => (
  <>
    {eclats.map((e, k) => {
      const dt = t - e.t;
      if (dt < 0 || dt > 1.1) return null;
      const f = e.force ?? 1;
      const cols = e.couleurs ?? PALETTE;
      const taches = Array.from({length: Math.round(5 * f)}, (_, i) => {
        const a = random(`ta${k}${i}`) * 2 * Math.PI;
        const dist = (300 + 220 * random(`td${k}${i}`)) * Math.sqrt(f);
        const r = (26 + 34 * random(`tr${k}${i}`)) * Math.sqrt(f);
        const s = Easing.out(Easing.back(2.2))(clamp01(dt / 0.16));
        const o = 1 - clamp01((dt - 0.35) / 0.3);
        const coul = cols[i % cols.length];
        const x = e.x + Math.cos(a) * dist * (0.6 + 0.4 * s), y = e.y + Math.sin(a) * dist * (0.6 + 0.4 * s) + dt * dt * 120;
        return (
          <g key={`t${i}`} transform={`translate(${x} ${y}) rotate(${random(`tq${k}${i}`) * 360}) scale(${s})`} opacity={o}>
            <path d={tache(`${k}-${i}`, r)} fill={coul} stroke={C.encre} strokeWidth={5} />
            {[0, 1, 2].map((j) => {
              const b = random(`tg${k}${i}${j}`) * 2 * Math.PI;
              return <circle key={j} cx={Math.cos(b) * r * 1.5} cy={Math.sin(b) * r * 1.5} r={r * (0.12 + 0.12 * random(`tc${k}${i}${j}`))} fill={coul} />;
            })}
          </g>
        );
      });
      const etincelles = Array.from({length: Math.round(16 * f)}, (_, i) => {
        const a = random(`ea${k}${i}`) * 2 * Math.PI;
        const v = (900 + 900 * random(`ev${k}${i}`)) * f;
        const life = 0.55 + 0.35 * random(`el${k}${i}`);
        if (dt > life) return null;
        const x = e.x + Math.cos(a) * v * dt, y = e.y + Math.sin(a) * v * dt + 1600 * dt * dt;
        const sz = (16 + 26 * random(`es${k}${i}`)) * (1 - dt / life);
        return (
          <path key={`e${i}`} transform={`translate(${x} ${y}) rotate(${dt * 400 + i * 20}) scale(${sz / 20})`}
            d="M0 -20 Q3 -3 20 0 Q3 3 0 20 Q-3 3 -20 0 Q-3 -3 0 -20 Z" fill={i % 3 ? '#ffe27a' : '#fffbe6'} stroke="#8a5a0a" strokeWidth={1.5} />
        );
      });
      return <svg key={k} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>{taches}{etincelles}</svg>;
    })}
  </>
);

// Transition « coup de pinceau » : 3 grands traits bordeaux bordés d'or couvrent l'écran (coupe cachée à `at`), puis repartent
export const Pinceau: React.FC<{t: number; at: number}> = ({t, at}) => {
  if (t < at - 0.3 || t > at + 0.36) return null;
  const bandes = [
    {d: 'M-500 380 C 200 260, 700 520, 1600 300', y: 0},
    {d: 'M1600 980 C 900 1100, 300 860, -500 1020', y: 0},
    {d: 'M-500 1640 C 200 1520, 800 1760, 1600 1580', y: 0},
  ];
  const e = Easing.inOut(Easing.cubic);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
      <defs>
        <filter id="poils" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.09" numOctaves={2} seed={7} />
          <feDisplacementMap in="SourceGraphic" scale={70} />
        </filter>
      </defs>
      <g filter="url(#poils)">
        {bandes.map((b, i) => {
          const d0 = at - 0.28 + i * 0.07, r0 = at + 0.03 + i * 0.07;
          const p = e(clamp01((t - d0) / 0.14));
          const q = e(clamp01((t - r0) / 0.15));
          if (p <= 0) return null;
          const dash = q > 0 ? {strokeDasharray: `${1 - q} 3`, strokeDashoffset: -q} : {strokeDasharray: '1 3', strokeDashoffset: 1 - p};
          return (
            <g key={i}>
              <path d={b.d} stroke={C.encre} strokeWidth={820} fill="none" strokeLinecap="round" pathLength={1} {...dash} />
              <path d={b.d} stroke={C.or} strokeWidth={780} fill="none" strokeLinecap="round" pathLength={1} {...dash} />
              <path d={b.d} stroke={C.bordeaux} strokeWidth={640} fill="none" strokeLinecap="round" pathLength={1} {...dash} />
              <path d={b.d} stroke={C.bordeauxC} strokeWidth={180} strokeOpacity={0.6} fill="none" strokeLinecap="round" pathLength={1} {...dash}
                transform="translate(0 -150)" />
            </g>
          );
        })}
      </g>
    </svg>
  );
};

// Transition « rideau de théâtre » : se ferme, coupe à `at`, se rouvre
export const Rideau: React.FC<{t: number; at: number}> = ({t, at}) => {
  if (t < at - 0.42 || t > at + 0.5) return null;
  const ferme = t <= at ? Easing.in(Easing.cubic)(clamp01((t - (at - 0.42)) / 0.38)) : 1 - Easing.out(Easing.cubic)(clamp01((t - (at + 0.06)) / 0.42));
  const panneau = (gauche: boolean) => (
    <div style={{position: 'absolute', top: 0, height: 1920, width: 580, left: gauche ? -580 + 580 * ferme : 1080 - 580 * ferme,
      transform: `scaleX(${0.55 + 0.45 * ferme})`, transformOrigin: gauche ? 'left' : 'right',
      background: 'repeating-linear-gradient(90deg, #4f0714 0px, #8e1028 34px, #c81e3a 58px, #8e1028 84px, #4f0714 116px)',
      boxShadow: gauche ? 'inset -30px 0 40px rgba(0,0,0,0.55)' : 'inset 30px 0 40px rgba(0,0,0,0.55)'}}>
      <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.35), transparent 25%, transparent 75%, rgba(0,0,0,0.45))'}} />
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 40, background: 'repeating-linear-gradient(90deg, #f2c14e 0 10px, #b9821a 10px 20px)'}} />
    </div>
  );
  return (
    <>
      {panneau(true)}
      {panneau(false)}
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 130, background: 'linear-gradient(180deg, #6a0b1d, #a3172f)',
        borderBottom: `8px solid ${C.or}`, transform: `translateY(${-130 * (1 - ferme)}px)`}} />
    </>
  );
};

export const Flash: React.FC<{t: number; at: number; couleur?: string}> = ({t, at, couleur = '#fff8ea'}) => {
  const dt = t - at;
  if (dt < -0.07 || dt > 0.3) return null;
  const o = dt < 0 ? 1 + dt / 0.07 : Math.exp(-dt / 0.08);
  return <div style={{position: 'absolute', inset: 0, background: couleur, opacity: 0.92 * o}} />;
};
