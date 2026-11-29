// Rideau de théâtre (velours rouge, franges et embrasses dorées) : transition entre deux scènes du live.
// k : 0 = ouvert, 1 = fermé. Quand il est fermé, il annonce la nouvelle scène.
import React from 'react';

const VELOURS = 'repeating-linear-gradient(90deg, #5e0a16 0 18px, #9b1528 18px 46px, #c22a3c 46px 58px, #8a1123 58px 84px, #5e0a16 84px 96px)';
const Pan: React.FC<{gauche: boolean; k: number; t: number}> = ({gauche, k, t}) => {
  if (k <= 0.001) return null;                              // ouvert : plus rien sur les côtés (le cadre n'est pas rogné)
  const w = 566 * k;
  const onde = 6 * Math.sin(t * 2.4 + (gauche ? 0 : 1.3)) * (1 - k);
  return (
    <div style={{position: 'absolute', top: 0, bottom: 0, [gauche ? 'left' : 'right']: 0, width: w, background: VELOURS, boxShadow: gauche ? 'inset -24px 0 40px rgba(0,0,0,0.55)' : 'inset 24px 0 40px rgba(0,0,0,0.55)',
      transform: `skewX(${onde * (gauche ? 1 : -1) * 0.3}deg)`, transformOrigin: 'top', zIndex: 60}}>
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 46, background: 'repeating-linear-gradient(90deg, #e2b13c 0 6px, #b58520 6px 10px)',
        maskImage: 'linear-gradient(#000 40%, transparent)', WebkitMaskImage: 'linear-gradient(#000 40%, transparent)'}} />
      {k < 0.98 && <div style={{position: 'absolute', top: 860, [gauche ? 'right' : 'left']: -14, width: 34, height: 70, borderRadius: 17, background: 'radial-gradient(#ffe08a, #c08a1e)', boxShadow: '0 6px 14px rgba(0,0,0,0.5)'}} />}
    </div>
  );
};
export const Rideau: React.FC<{k: number; t: number; titre: string | null; icone: string}> = ({k, t, titre, icone}) => (
  <div data-testid="rideau" style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 60}}>
    {/* lambrequin (toujours là : il encadre la scène comme un petit théâtre) */}
    <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 64, background: VELOURS, zIndex: 62, boxShadow: '0 10px 20px rgba(0,0,0,0.45)',
      clipPath: 'polygon(0 0, 100% 0, 100% 70%, 92% 100%, 84% 70%, 75% 100%, 67% 70%, 58% 100%, 50% 70%, 42% 100%, 33% 70%, 25% 100%, 17% 70%, 8% 100%, 0 70%)'}} />
    <Pan gauche k={k} t={t} />
    <Pan gauche={false} k={k} t={t} />
    {k > 0.92 && titre && (
      <div data-testid="rideau-titre" style={{position: 'absolute', left: 0, right: 0, top: 760, textAlign: 'center', zIndex: 63, opacity: (k - 0.92) / 0.08}}>
        <div style={{fontFamily: '"Archivo Black", sans-serif', fontSize: 40, color: '#ffe08a', textShadow: '0 4px 0 #5e0a16', letterSpacing: 2}}>NOUVELLE SCÈNE</div>
        <div style={{fontSize: 120, margin: '10px 0'}}>{icone}</div>
        <div style={{fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 46, color: '#fff3cf', textShadow: '0 3px 0 #3a0610'}}>{titre}</div>
        <div style={{fontFamily: 'Georgia, serif', fontSize: 28, color: '#ffe08a', marginTop: 14}}>merci pour vos likes ❤️</div>
      </div>
    )}
  </div>
);
