// L'album du live : tous les croquis terminés pendant ce live (vignettes servies par le serveur, en mémoire seulement).
// Montré automatiquement quand c'est calme (toutes les ~3 min) ou depuis la régie ; défilement doux s'il y en a beaucoup.
import React from 'react';

export type AlbumItem = {n: number; pseudo: string; src: string};
const COLS = 4, TILE = 196, GAP = 18, TOP = 330, HMAX = 900;

export const Album: React.FC<{items: AlbumItem[]; total: number; age: number; duree: number}> = ({items, total, age, duree}) => {
  const k = age / duree;
  const enter = Math.min(1, age / 0.5), leave = Math.min(1, Math.max(0, (duree - age) / 0.5));
  const vis = Math.min(enter, leave);
  const rows = Math.ceil(items.length / COLS);
  const gridH = rows * (TILE + 46 + GAP);
  const H = Math.min(HMAX, 190 + gridH + 20);   // la carte s'ajuste au nombre de croquis
  const view = H - 170;
  const scroll = gridH > view ? -(gridH - view) * Math.min(1, Math.max(0, (k - 0.15) / 0.75)) : 0;
  return (
    <div data-testid="album" style={{position: 'absolute', left: 60, top: TOP, width: 960, height: H, borderRadius: 30, overflow: 'hidden',
      background: 'linear-gradient(#fbf3df, #f1e2bf)', border: '10px solid #8b5a2b', boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
      opacity: vis, transform: `translateY(${(1 - vis) * 60}px) scale(${0.94 + 0.06 * vis})`, zIndex: 30}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 22, textAlign: 'center', fontFamily: '"Archivo Black", sans-serif', fontSize: 54, color: '#3a2b6b'}}>
        📚 L'ALBUM DU LIVE
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 96, textAlign: 'center', fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 32, color: '#c8323a'}}>
        {total} croquis peint{total > 1 ? 's' : ''} aujourd'hui — merci !
      </div>
      <div style={{position: 'absolute', left: 40, top: 160, width: 880, height: view, overflow: 'hidden'}}>
        <div style={{transform: `translateY(${scroll}px)`, display: 'grid', gridTemplateColumns: `repeat(${COLS}, ${TILE}px)`, gap: GAP, justifyContent: 'center'}}>
          {items.map((it, i) => {
            const a = Math.min(1, Math.max(0, (age - 0.3 - i * 0.05) / 0.35));
            return (
              <div key={it.n} data-testid="album-carte" style={{width: TILE, opacity: a, transform: `scale(${0.6 + 0.4 * a}) rotate(${((it.n * 37) % 7) - 3}deg)`}}>
                <div style={{width: TILE, height: TILE, background: '#fff', padding: 8, boxSizing: 'border-box', boxShadow: '0 6px 14px rgba(0,0,0,0.25)'}}>
                  <img src={it.src} alt="" style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} />
                </div>
                <div style={{marginTop: 6, textAlign: 'center', fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 22, color: '#2a2440', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                  {[...it.pseudo].slice(0, 14).join('')}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** Réactions aux commentaires : le pseudo monte dans une petite bulle (jamais le texte du commentaire). */
export const Reactions: React.FC<{items: {pseudo: string; age: number; i: number}[]}> = ({items}) => (
  <>
    {items.map(({pseudo, age, i}) => {
      const k = age / 3;
      const op = Math.min(1, age / 0.25) * Math.min(1, (1 - k) / 0.3);
      return (
        <div key={i} data-testid="reaction" style={{position: 'absolute', left: 36 + (i % 3) * 18, top: 1210 - k * 300, opacity: op, zIndex: 15,
          transform: `scale(${Math.min(1, 0.5 + age * 3)}) rotate(${Math.sin(age * 4 + i) * 4}deg)`, transformOrigin: 'left center',
          background: '#fff', borderRadius: 22, padding: '8px 18px', boxShadow: '0 6px 16px rgba(0,0,0,0.3)', border: '4px solid #3a2b6b',
          fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 26, color: '#3a2b6b', whiteSpace: 'nowrap'}}>
          💬 {[...pseudo].slice(0, 16).join('')} <span style={{color: '#c8323a'}}>✎</span>
        </div>
      );
    })}
  </>
);
