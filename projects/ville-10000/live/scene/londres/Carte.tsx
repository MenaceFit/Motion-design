// « pseudo rejoint la file » : un portrait encadré d'or qui descend au bout d'un cordon, se balance, montre la photo
// (version peinte dès qu'elle est prête), le pseudo, un ruban de velours et un sceau de cire « n° », puis s'envole
// vers sa place dans le panneau de la file. Une carte à la fois ; s'il en arrive beaucoup, elles accélèrent.
// Rythme rapide (un portrait toutes les ~4 s) : carte compacte (0,58) qui descend AU-DESSUS de la file, puis s'y range
// en 2,2 s — elle ne cache ni l'enseigne ni la toile.
import React, {useRef} from 'react';
import type {Fx, Item} from '../LiveApp';
import {sound} from '../sound';
import {placeFile} from './Panneaux';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const backOut = (x: number) => {const c = 1.9; const y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y;};
const court = (s: string, n = 14) => [...s].slice(0, n).join('');
const AVC = ['#c8323a', '#3b6fd8', '#2f9e5e', '#d9902a', '#b4497f', '#7a55d1', '#1f8f8a', '#c0602a'];
type Carte = {x: Fx; t0: number; d: number};
const W = 300, H = 390, X = 595 - W / 2, Y = 560;

export const CarteRejoint: React.FC<{fx: Fx[]; t: number; queue: Item[]}> = ({fx, t, queue}) => {
  const st = useRef<{vues: Set<string>; file: Carte[]; fin: number; sons: Set<string>}>({vues: new Set(), file: [], fin: 0, sons: new Set()});
  const s = st.current;
  for (const x of fx) {
    if (x.kind !== 'place') continue;
    const id = `${x.at}:${x.n}`;
    if (s.vues.has(id)) continue;
    s.vues.add(id);
    const attente = s.file.filter((c) => c.t0 + c.d > t).length;
    const d = attente >= 2 ? 1.2 : 2.2;
    const t0 = Math.max(t, s.fin);
    s.file.push({x, t0, d}); s.fin = t0 + d;
  }
  s.file = s.file.filter((c) => c.t0 + c.d > t - 0.1).slice(-12);
  const c = s.file.find((k) => t >= k.t0 && t < k.t0 + k.d);
  if (!c) return null;
  const a = t - c.t0, D = c.d, n = c.x.n ?? 0, rang = c.x.rang ?? 1, pseudo = c.x.pseudo ?? '';
  const son = (nom: string, at: number, g: number) => {const k = `${c.x.at}:${nom}`; if (a >= at && !s.sons.has(k)) {s.sons.add(k); sound.play(nom, g); if (s.sons.size > 200) s.sons.clear();}};
  son('harpe', 0, 0.5); son('cadre', 0.35, 0.5); son('whoosh_long', D - 0.6, 0.25);
  // descente (ressort), balancement amorti, puis envol vers la file
  const chute = backOut(clamp(a / 0.4));
  const swing = 12 * Math.exp(-2.4 * a) * Math.cos(a * 8.5);
  const kv = clamp((a - (D - 0.6)) / 0.6), ev = kv * kv * (3 - 2 * kv);
  const [sx, sy] = placeFile(rang);
  // accrochée dans la colonne de gauche (sur Big Ben) : elle ne cache plus le néon ni la file, puis s'envole vers sa case
  const hx = 186, hy = 436;
  const cx = hx + (sx - hx) * ev, cy = hy - 520 * (1 - chute) + (sy - hy - 60) * ev - 70 * Math.sin(Math.PI * ev);
  const scale = 0.5 * (1 - 0.55 * ev);
  const it = queue.find((q) => q.n === n);
  const photo = it?.peinture ?? null;
  return (
    <div data-testid="rejoint" style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, pointerEvents: 'none', zIndex: 26}}>
      {/* cordon doré */}
      {ev < 0.05 && <div style={{position: 'absolute', left: cx - 2, top: 0, width: 4, height: Math.max(0, cy), background: 'linear-gradient(#f4d27a, #b8862a)', opacity: 0.9}} />}
      <div style={{position: 'absolute', left: cx - W / 2, top: cy, width: W, height: H, transformOrigin: '50% 0', transform: `rotate(${swing * (1 - ev)}deg) scale(${scale})`}}>
        {/* cadre doré mouluré */}
        <div style={{position: 'absolute', inset: 0, borderRadius: 14, background: 'linear-gradient(135deg, #fff1b0, #d9a23a 28%, #f6d77c 50%, #a8761a 74%, #f3cf6e)',
          boxShadow: '0 22px 40px rgba(0,0,0,0.55), inset 0 0 0 3px #8c6214, inset 0 0 0 9px #f3cf6e, inset 0 0 0 12px #9b6f14'}} />
        {['0 0', '100% 0', '0 100%', '100% 100%'].map((pos, i) => <div key={i} style={{position: 'absolute', width: 34, height: 34, left: i % 2 ? W - 40 : 6, top: i < 2 ? 6 : H - 40,
          borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #fff6cf, #d9a23a 60%, #8c6214)', boxShadow: '0 2px 4px rgba(0,0,0,0.4)'}} />)}
        <div style={{position: 'absolute', left: 22, top: 22, right: 22, bottom: 22, borderRadius: 8, background: 'linear-gradient(#fbf3df, #efe0bb)', boxShadow: 'inset 0 0 18px rgba(120,80,20,0.35)'}}>
          {/* médaillon : photo peinte (dès qu'elle est prête) ou initiales */}
          <div style={{position: 'absolute', left: 38, top: 24, width: 180, height: 214, borderRadius: '50%', overflow: 'hidden', border: '6px solid #c99a3a',
            boxShadow: '0 0 0 3px #fff3cf, 0 6px 14px rgba(0,0,0,0.3)', background: `linear-gradient(135deg, ${AVC[n % AVC.length]}, #1d1832)`}}>
            {photo ? <img src={photo} alt="" style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} />
              : <div style={{width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: '"Archivo Black", sans-serif', fontSize: 76,
                color: '#fff3cf', textShadow: '0 4px 0 rgba(0,0,0,0.3)'}}>{[...pseudo.replace(/[^\p{L}\p{N}]/gu, '')].slice(0, 2).join('').toUpperCase() || '?'}</div>}
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, top: 246, textAlign: 'center', fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 30, color: '#2d1f08',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 10px'}}>{court(pseudo)}</div>
        </div>
        {/* ruban de velours */}
        <div style={{position: 'absolute', left: -26, right: -26, top: H - 86, height: 50, background: 'linear-gradient(#b3202f, #7a1020)', boxShadow: '0 6px 12px rgba(0,0,0,0.4)',
          clipPath: 'polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 25, color: '#fff3cf', letterSpacing: 1, textShadow: '0 2px 0 rgba(0,0,0,0.4)'}}>rejoint la file ✨</div>
        {/* sceau de cire : sa place */}
        <div style={{position: 'absolute', right: -22, top: -22, width: 92, height: 92, borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #e0465a, #8e1222 70%)',
          border: '4px solid #e2b13c', boxShadow: '0 6px 12px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
          transform: `rotate(${-12 + 6 * Math.sin(t * 3)}deg) scale(${a < 0.6 ? 0 : backOut(clamp((a - 0.6) / 0.3))})`, color: '#fff3cf', fontFamily: 'Georgia, serif', fontWeight: 700}}>
          <span style={{fontSize: 16, lineHeight: 1}}>n°</span><span style={{fontSize: 34, lineHeight: 1}}>{rang}</span>
        </div>
      </div>
      {/* paillettes qui tournent autour, puis qui suivent l'envol */}
      {Array.from({length: 10}, (_, i) => {
        const ang = t * 2.2 + i * 0.63, r = 190 + 14 * Math.sin(t * 5 + i);
        const px = cx + Math.cos(ang) * r * scale, py = cy + H / 2 * scale + Math.sin(ang) * r * 1.1 * scale;
        const o = Math.min(1, a / 0.4) * (0.4 + 0.6 * Math.abs(Math.sin(t * 6 + i)));
        return <div key={i} style={{position: 'absolute', left: px, top: py, width: 14, height: 14, transform: 'rotate(45deg)', background: '#ffe38a', opacity: o * (1 - ev * 0.5),
          boxShadow: '0 0 10px #ffd34d'}} />;
      })}
    </div>
  );
};

/** « pseudo s'abonne » : ruban de velours bordé d'or qui traverse le bas de la scène (merci ; +N places si l'option est activée) */
export const RubanAbonne: React.FC<{fx: Fx[]; t: number}> = ({fx, t}) => {
  const st = useRef<{vues: Set<string>; file: {x: Fx; t0: number}[]; fin: number}>({vues: new Set(), file: [], fin: 0});
  const s = st.current;
  for (const x of fx) {
    if (x.kind !== 'abonne') continue;
    const id = `${x.at}:${x.pseudo}`;
    if (s.vues.has(id)) continue;
    s.vues.add(id);
    const t0 = Math.max(t, s.fin); s.file.push({x, t0}); s.fin = t0 + 2.8;
    setTimeout(() => sound.play('ting', 0.4), Math.max(0, (t0 - t) * 1000));
  }
  s.file = s.file.filter((c) => c.t0 + 2.8 > t).slice(-10);
  const c = s.file.find((k) => t >= k.t0);
  if (!c) return null;
  const a = t - c.t0, inK = backOut(clamp(a / 0.45)), out = clamp((a - 2.3) / 0.5);
  const places = (c.x as Fx & {places?: number}).places ?? 0;
  return (
    <div data-testid="abonne" style={{position: 'absolute', left: 1080 * (1 - inK) - 1200 * out * out + 300, top: 256, width: 760, height: 76, zIndex: 24, pointerEvents: 'none',
      background: 'linear-gradient(#8e1a28, #5e0d18)', border: '4px solid #e2b13c', borderRadius: 36, boxShadow: '0 10px 24px rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center',
      gap: 14, padding: '0 26px', boxSizing: 'border-box', color: '#fff3cf', fontFamily: '"Playfair Display", Georgia, serif', whiteSpace: 'nowrap', overflow: 'hidden'}}>
      <span style={{fontSize: 34}}>⭐</span>
      <b style={{fontSize: 32, fontWeight: 900, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis'}}>{court(c.x.pseudo ?? '', 16)}</b>
      <span style={{fontSize: 28, fontStyle: 'italic', fontWeight: 700, color: '#ffd56b'}}>{places > 0 ? `s'abonne · +${places} places` : `s'abonne · merci !`}</span>
      {places > 0 && (c.x.rang ?? 0) > 0 && <span style={{fontSize: 26, fontWeight: 700}}>· n°{c.x.rang}</span>}
      <span style={{marginLeft: 'auto', fontSize: 30, transform: `rotate(${15 * Math.sin(t * 7)}deg)`}}>❤️</span>
    </div>
  );
};
