// L'album du live : tous les croquis terminés pendant ce live (vignettes servies par le serveur, en mémoire seulement).
// Montré automatiquement quand c'est calme (toutes les ~3 min) ou depuis la régie ; défilement doux s'il y en a beaucoup.
import React from 'react';
import {ZONE} from './Panneaux';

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

/** Petites annonces qui montent (commentaire, place dans la file, nouvel abonné). Jamais le texte d'un commentaire. */
export type Annonce = {texte: string; fond: string; bord: string; encre: string; age: number; i: number; testid: string};
export const Reactions: React.FC<{items: Annonce[]}> = ({items}) => (
  <>
    {items.map(({texte, fond, bord, encre, age, i, testid}, j) => {
      const k = age / 3.2;
      const op = Math.min(1, age / 0.25) * Math.min(1, (1 - k) / 0.3);
      return (
        <div key={i} data-testid={testid} style={{position: 'absolute', left: 70 + (j % 3) * 18, top: 1210 - k * 320, opacity: op, zIndex: 15,
          transform: `scale(${Math.min(1, 0.5 + age * 3)}) rotate(${Math.sin(age * 4 + i) * 4}deg)`, transformOrigin: 'left center',
          background: fond, borderRadius: 22, padding: '8px 18px', boxShadow: '0 6px 16px rgba(0,0,0,0.3)', border: `4px solid ${bord}`,
          fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 26, color: encre, whiteSpace: 'nowrap'}}>
          {texte}
        </div>
      );
    })}
  </>
);

/** Vote du chat : deux couleurs, barres en direct, compte à rebours. Posé sur le panneau de la file pendant 45 s. */
export const PanneauVote: React.FC<{vote: {options: {mot: string; couleur: string}[]; compte: Record<string, number>; resteS: number; dureeS: number}; t: number}> = ({vote, t}) => {
  const tot = Math.max(1, vote.options.reduce((a, o) => a + (vote.compte[o.mot] ?? 0), 0));
  return (
    <div data-testid="vote" style={{position: 'absolute', left: ZONE.file.x, top: ZONE.file.y, width: ZONE.file.w, height: ZONE.enseigne.y + ZONE.enseigne.h - ZONE.file.y, zIndex: 25, borderRadius: 26, boxSizing: 'border-box',
      background: 'rgba(18,14,44,0.94)', border: '6px solid #ffc83d', padding: '16px 26px', color: '#fff', fontFamily: 'system-ui, sans-serif',
      boxShadow: `0 0 ${30 + 14 * Math.sin(t * 4)}px rgba(255,200,61,0.6)`}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
        <div style={{fontFamily: '"Archivo Black", sans-serif', fontSize: 34}}>🗳 LE CHAT CHOISIT LA COULEUR</div>
        <div data-testid="vote-reste" style={{fontFamily: '"Archivo Black", sans-serif', fontSize: 34, color: vote.resteS <= 10 ? '#ff6b6b' : '#ffc83d'}}>{vote.resteS} s</div>
      </div>
      <div style={{fontSize: 24, opacity: 0.9, margin: '4px 0 12px'}}>Écris {vote.options.map((o) => <b key={o.mot} style={{color: o.couleur}}>{o.mot}</b>).reduce((a: React.ReactNode[], b, i) => (i ? [...a, ' ou ', b] : [b]), [])} dans le chat</div>
      {vote.options.map((o) => {
        const n = vote.compte[o.mot] ?? 0, p = n / tot;
        return (
          <div key={o.mot} style={{display: 'flex', alignItems: 'center', gap: 14, marginTop: 10}}>
            <div style={{width: 130, fontFamily: '"Archivo Black", sans-serif', fontSize: 30, color: o.couleur}}>{o.mot}</div>
            <div style={{flex: 1, height: 34, background: 'rgba(255,255,255,0.12)', borderRadius: 17, overflow: 'hidden'}}>
              <div style={{width: `${Math.max(4, p * 100)}%`, height: '100%', background: o.couleur, borderRadius: 17, transition: 'width 0.4s'}} />
            </div>
            <div data-testid="vote-compte" style={{width: 60, textAlign: 'right', fontWeight: 900, fontSize: 28}}>{n}</div>
          </div>
        );
      })}
    </div>
  );
};

/** Avions de papier qui traversent le ciel (partage du live) + bandeau de remerciement. */
export const Partage: React.FC<{pseudo: string; age: number}> = ({pseudo, age}) => {
  const k = age / 3.5, op = Math.min(1, age / 0.3) * Math.min(1, (1 - k) / 0.25);
  return (
    <>
      {[0, 1, 2].map((j) => {
        const x = -120 + (k * 1.25 - j * 0.12) * 1400, y = 520 + j * 70 - Math.sin(k * 6 + j) * 40 - k * 120;
        return <div key={j} style={{position: 'absolute', left: x, top: y, fontSize: 64 - j * 10, transform: `rotate(${-12 + 8 * Math.sin(k * 8 + j)}deg)`, zIndex: 18}}>🕊️</div>;
      })}
      <div data-testid="partage" style={{position: 'absolute', left: 0, right: 0, top: 1150, textAlign: 'center', zIndex: 19, opacity: op}}>
        <span style={{display: 'inline-block', background: '#ffc83d', color: '#1d1832', borderRadius: 30, padding: '12px 30px', border: '5px solid #1d1832',
          fontFamily: '"Archivo Black", sans-serif', fontSize: 34, transform: `scale(${Math.min(1, 0.6 + age * 2)})`}}>
          🔁 MERCI {pseudo ? [...pseudo].slice(0, 14).join('').toUpperCase() + ' ' : ''}POUR LE PARTAGE !
        </span>
      </div>
    </>
  );
};

/** Record de spectateurs du live. */
export const Record: React.FC<{n: number; age: number}> = ({n, age}) => {
  const op = Math.min(1, age / 0.3) * Math.min(1, (4.5 - age) / 0.5);
  return (
    <div data-testid="record" style={{position: 'absolute', left: 0, right: 0, top: 700, textAlign: 'center', zIndex: 26, opacity: op,
      transform: `scale(${age < 0.5 ? 0.4 + age * 1.4 : 1 + 0.03 * Math.sin(age * 8)})`}}>
      <div style={{display: 'inline-block', background: 'rgba(18,14,44,0.92)', border: '6px solid #ff6fb5', borderRadius: 30, padding: '18px 40px', color: '#fff'}}>
        <div style={{fontFamily: '"Archivo Black", sans-serif', fontSize: 58}}>👀 RECORD !</div>
        <div style={{fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 34, color: '#ffc83d'}}>{n} spectateurs en même temps</div>
      </div>
    </div>
  );
};
