// Panneaux du live de Londres (DOM, au-dessus du décor) : enseigne suspendue, barre de likes, file d'attente avec les
// médaillons, galerie de cadres dorés (le portrait fini s'y envole), plaque du nom, bulle du peintre, célébrations.
// Zones TikTok : haut (0-210) et bas-gauche (chat, à partir de ~1270) restent décoratifs.
import {tableaux} from './Peinture';
import React, {useRef} from 'react';
import type {Item, LiveState} from '../LiveApp';

export const ZONE = {
  enseigne: {x: 304, y: 214, w: 756, h: 128},
  likes: {x: 316, y: 350, w: 732, h: 42},
  file: {x: 300, y: 400, w: 760, h: 264},
  galerie: {x: 318, y: 676, w: 740, h: 168},
  plaque: {x: 610, y: 846, w: 380, h: 36},
  toile: {x: 620, y: 892, size: 360},
  nom: {h: 62},           // bande sous le tableau : le pseudo écrit à la main
};
const SERIF = 'Georgia, "Times New Roman", "DejaVu Serif", serif';
const FONT = '"Archivo Black", "Noto Color Emoji", sans-serif';
const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/[  ]/g, ' ');
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
const backOut = (x: number) => {const c = 1.70158, t = clamp(x) - 1; return 1 + (c + 1) * t * t * t + c * t * t;};

/** Lettres qui ondulent une à une. */
const Vague: React.FC<{text: string; delay?: number}> = ({text, delay = 0.07}) => (
  <span className="ldn-wave">{[...text].map((ch, i) => <span key={i} style={{animationDelay: `${i * delay}s`, whiteSpace: 'pre'}}>
    <span style={{animationDelay: `${i * 0.09}s`}}>{ch}</span></span>)}</span>
);

// ------------------------------------------------------------------ enseigne
export const Enseigne: React.FC<{appel: 'commentaire' | 'abonnement'; party: {kind: string; atteint?: number; prochain?: number; k: number; scene?: string} | null}> = ({appel, party}) => {
  const Z = ZONE.enseigne;
  return (
    <div className="ldn-sway" style={{position: 'absolute', left: Z.x, top: Z.y - 30, width: Z.w, height: Z.h + 30}}>
      {/* chaînes */}
      {[90, Z.w - 90].map((cx) => <div key={cx} style={{position: 'absolute', left: cx - 3, top: 0, width: 6, height: 34, background: 'repeating-linear-gradient(#b48a3a 0 6px, #5a431a 6px 9px)'}} />)}
      <div style={{position: 'absolute', left: 0, top: 30, width: Z.w, height: Z.h, borderRadius: 18, background: 'linear-gradient(#173f33, #0f2f26)',
        border: '5px solid #d9a83a', boxShadow: 'inset 0 0 0 3px #0b2019, inset 0 0 0 6px #b48a3a, 0 10px 28px rgba(0,0,0,0.55)', textAlign: 'center', overflow: 'hidden'}}>
        {party ? (
          <div data-testid={party.kind === 'likes-objectif' ? 'likes-atteint' : 'objectif-atteint'} className="ldn-pop" style={{paddingTop: 10}}>
            {party.kind === 'likes-objectif' ? <>
              <div style={{fontFamily: FONT, fontSize: 46, color: '#ff8fc8', lineHeight: 1.1}}>🎆 MERCI POUR LES LIKES{' '}!</div>
              <div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 28, color: '#f6ecd0'}}>nouvelle scène : {party.scene ?? 'feu d’artifice sur Londres'}</div>
            </> : <>
              <div style={{fontFamily: FONT, fontSize: 44, color: '#7dff8a', lineHeight: 1.1}}>🎉 OBJECTIF ATTEINT{' '}!</div>
              <div style={{fontFamily: FONT, fontSize: 22, color: '#f6ecd0'}}>{fmt(party.atteint ?? 0)} ABONNÉS PENDANT CE LIVE</div>
              <div style={{fontFamily: FONT, fontSize: 20, color: '#ffd56b'}}>PROCHAIN OBJECTIF{' '}: {fmt(party.prochain ?? 0)}</div>
            </>}
          </div>
        ) : <>
          <div className="ldn-glint" data-testid="appel" style={{fontFamily: FONT, fontSize: 54, lineHeight: 1.18, marginTop: 6, letterSpacing: '0.02em'}}>
            <Vague text={appel === 'abonnement' ? 'ABONNE-TOI' : 'ÉCRIS « MOI »'} />
          </div>
          <div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 34, color: '#f6ecd0', marginTop: -2}}>et je peins ton portrait 🎨</div>
        </>}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ barre de likes
export const BarreLikes: React.FC<{likes: number; objectif: number; base: number; prochaine?: string}> = ({likes, objectif, base, prochaine}) => {
  const Z = ZONE.likes;
  const pct = clamp((likes - base) / Math.max(1, objectif - base));
  return (
    <div data-testid="likes" className={pct >= 0.9 ? 'ldn-pulse' : undefined} style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: Z.h / 2,
      background: 'rgba(16,12,40,0.82)', border: '3px solid #ff6fa8', overflow: 'hidden'}}>
      <div className="ldn-bar" style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(4, pct * 100)}%`,
        backgroundColor: '#ff4f8b', backgroundImage: undefined, transition: 'width 0.5s ease-out', borderRadius: Z.h / 2}} />
      <div style={{position: 'relative', fontFamily: FONT, fontSize: 21, lineHeight: `${Z.h - 6}px`, color: '#fff', textAlign: 'center', textShadow: '0 2px 0 rgba(0,0,0,0.55)', whiteSpace: 'nowrap'}}>
        ❤️ LIKES{' '}: {Math.floor(pct * 100)}{' '}% → {prochaine ? <>NOUVELLE SCÈNE{' '}: {prochaine}</> : <>FEU D’ARTIFICE SUR LONDRES{' '}!</>}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ médaillon (atlas : moitié gauche) ou initiales
const Medaillon: React.FC<{it: Item; size: number}> = ({it, size}) => tableaux.has(it.n)
  ? <img data-testid="tableau-galerie" src={tableaux.get(it.n)} alt="" style={{width: size, height: size, objectFit: 'cover', display: 'block', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.2)'}} />
  : it.portrait
  ? <div style={{width: size, height: size, backgroundImage: `url(${it.portrait}?v=${it.n})`, backgroundSize: '200% 100%', backgroundPosition: '0% 0%'}} />
  : <div style={{width: size, height: size, borderRadius: '50%', background: `linear-gradient(135deg, hsl(${(it.n * 67) % 360} 70% 60%), hsl(${(it.n * 67 + 60) % 360} 70% 45%))`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontSize: size * 0.36, color: '#fff', textShadow: '0 2px 0 rgba(0,0,0,0.4)'}}>
      {[...it.pseudo.replace(/[^\p{L}\p{N}]/gu, '')].slice(0, 2).join('').toUpperCase() || '?'}</div>;

// ------------------------------------------------------------------ file d'attente
export const PanneauFile: React.FC<{state: LiveState | null; courant: number | null; message?: {texte: string; k: number} | null}> = ({state, courant, message}) => {
  const Z = ZONE.file;
  const q = (state?.queue ?? []).filter((w) => w.n !== courant);
  const total = Math.max(q.length, (state?.queueTotal ?? q.length) - (courant !== null && state?.queue?.some((w) => w.n === courant) ? 1 : 0));
  const visibles = q.slice(0, total > 14 ? 13 : 14);
  const se = state?.session;
  const appel = state?.appel ?? 'commentaire';
  const D = 72, G = 22;
  return (
    <div data-testid="file" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 22, background: 'rgba(10,10,38,0.84)',
      border: '3px solid #d9a83a', boxShadow: '0 10px 26px rgba(0,0,0,0.5)'}}>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 10, padding: '8px 18px 0', fontFamily: SERIF, color: '#ffd56b'}}>
        <span style={{fontSize: 30, fontWeight: 700, letterSpacing: '0.03em'}}>FILE D’ATTENTE</span>
        <span data-testid="file-total" style={{fontSize: 24, color: '#f6ecd0'}}>({fmt(total)})</span>
        <span style={{flex: 1}} />
        {se && <span data-testid="objectif" style={{fontFamily: FONT, fontSize: 17, color: '#7dff8a', background: 'rgba(125,255,138,0.12)', borderRadius: 14, padding: '3px 10px'}}>
          🎯 {fmt(se.abonnes)} / {fmt(se.objectif)} abonnés</span>}
      </div>
      <div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 19, color: '#cfc6ee', padding: '0 18px'}}>🎨 {fmt(se?.peints ?? 0)} portrait{(se?.peints ?? 0) > 1 ? 's' : ''} peint{(se?.peints ?? 0) > 1 ? 's' : ''} pendant ce live</div>
      <div style={{position: 'absolute', left: (Z.w - (7 * D + 6 * G)) / 2, top: 76, width: 7 * D + 6 * G, display: 'grid', gridTemplateColumns: `repeat(7, ${D}px)`, gap: `8px ${G}px`}}>
        {visibles.map((it, i) => (
          <div key={it.n} className="ldn-pop" data-testid="avatar" style={{position: 'relative', width: D, height: D, borderRadius: '50%', border: '3px solid #f6ecd0', overflow: 'hidden', background: '#20214a'}}>
            <Medaillon it={it} size={D} />
            <div style={{position: 'absolute', right: 0, bottom: 0, width: 26, height: 26, borderRadius: 13, background: '#c8323a', color: '#fff', fontFamily: FONT, fontSize: 13,
              lineHeight: '24px', textAlign: 'center', border: '2px solid #f6ecd0'}}>{i + 1}</div>
          </div>
        ))}
        {total > 14 && <div style={{width: D, height: D, borderRadius: '50%', background: '#3a2b14', border: '3px solid #d9a83a', color: '#ffd56b', fontFamily: SERIF, fontWeight: 700,
          fontSize: 24, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>+{fmt(total - 13)}</div>}
        {visibles.length === 0 && <div style={{gridColumn: '1 / 8', height: D, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SERIF, fontStyle: 'italic',
          fontSize: 26, color: '#f6ecd0'}}>Personne en attente : c’est ton tour tout de suite ✨</div>}
      </div>
      {/* pied du panneau : appels à l'action en rotation (ils ne cachent plus la scène) */}
      <div data-testid="ticker" style={{position: 'absolute', left: 0, right: 0, bottom: 8, textAlign: 'center', fontFamily: SERIF, fontSize: 22, color: '#ffd56b', overflow: 'hidden', height: 30,
        whiteSpace: 'nowrap'}}>
        <div style={{transform: `translateY(${message ? (message.k < 0.06 ? (1 - message.k / 0.06) * 26 : message.k > 0.94 ? -((message.k - 0.94) / 0.06) * 26 : 0) : 0}px)`,
          opacity: message ? Math.min(1, message.k / 0.06, (1 - message.k) / 0.06) : 1}}>
          {message?.texte ?? (appel === 'abonnement' ? '➕ abonne-toi ou 💬 « moi » = ta place dans la file' : '💬 « moi » dans le chat = ta place dans la file')}
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ galerie (cadres dorés) + envol du portrait fini
export const CADRES = {n: 4, w: 168, h: 168, gap: 22, photo: 116};
export const cadreX = (i: number) => ZONE.galerie.x + 6 + i * (CADRES.w + CADRES.gap);
const Cadre: React.FC<{it: Item; x: number; y: number; scale?: number; rot?: number; z?: number}> = ({it, x, y, scale = 1, rot = 0, z = 1}) => (
  <div data-testid="carte" data-n={it.n} style={{position: 'absolute', left: x, top: y, width: CADRES.w, height: CADRES.h, zIndex: z, transformOrigin: '50% 0%',
    transform: `scale(${scale}) rotate(${rot}deg)`, borderRadius: 6, background: 'linear-gradient(135deg, #f7d27a, #b9862e 45%, #f3c45c 70%, #9a6b1f)',
    boxShadow: '0 8px 18px rgba(0,0,0,0.5)', padding: 10, boxSizing: 'border-box'}}>
    <div style={{width: '100%', height: '100%', background: '#f6ecd0', borderRadius: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 6, boxSizing: 'border-box'}}>
      <Medaillon it={it} size={CADRES.photo} />
      <div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 15, color: '#3a2b14', marginTop: 2, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{it.pseudo}</div>
    </div>
  </div>
);
export const Galerie: React.FC<{t: number; recent: Item[]; envol: {item: Item; k: number} | null; toile: {x: number; y: number; size: number}}> = ({t, recent, envol, toile}) => {
  const hung = useRef<Item | null>(null);
  const landed = useRef(new Map<number, number>());
  if (envol && envol.k >= 1) hung.current = envol.item;
  if (hung.current && recent.some((r) => r.n === hung.current!.n)) hung.current = null;
  let items = recent.filter((r) => !r.retire && r.n !== envol?.item.n);
  if (hung.current && !envol) items = [hung.current, ...items.filter((r) => r.n !== hung.current!.n)];
  items = items.slice(0, CADRES.n);
  for (const it of items) if (!landed.current.has(it.n)) landed.current.set(it.n, t);
  const shift = envol ? ease(clamp(envol.k * 1.6)) : 0;
  const Y = ZONE.galerie.y;
  return (
    <div data-testid="corde" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      {/* cimaise */}
      <div style={{position: 'absolute', left: ZONE.galerie.x - 10, top: Y - 10, width: ZONE.galerie.w + 10, height: 8, borderRadius: 4, background: 'linear-gradient(#c79a44, #7a5520)', boxShadow: '0 3px 6px rgba(0,0,0,0.5)'}} />
      {Array.from({length: CADRES.n}, (_, i) => i).filter((i) => i >= items.length + (envol ? 1 : 0)).map((i) => (
        <div key={`v${i}`} style={{position: 'absolute', left: cadreX(i), top: Y, width: CADRES.w, height: CADRES.h, border: '3px dashed rgba(246,236,208,0.35)', borderRadius: 6,
          boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(246,236,208,0.55)', fontFamily: SERIF, fontStyle: 'italic', fontSize: 18}}>ton portrait ?</div>
      ))}
      {items.map((it, i) => {
        const x = cadreX(i + shift);
        if (x > 1080) return null;
        const age = t - (landed.current.get(it.n) ?? t);
        return <Cadre key={it.n} it={it} x={x} y={Y} rot={7 * Math.exp(-age / 0.7) * Math.sin(age * 9) + 0.8 * Math.sin(t * 0.7 + it.n)} />;
      })}
      {envol && (() => {
        const k = ease(envol.k);
        const s0 = toile.size / CADRES.photo;                    // la photo du cadre a la taille de la toile au départ
        const x0 = toile.x + toile.size / 2 - (CADRES.w / 2) * s0, y0 = toile.y - 16 * s0;
        return <Cadre it={envol.item} x={x0 + (cadreX(0) - x0) * k} y={y0 + (Y - y0) * k} scale={s0 + (1 - s0) * k} rot={-8 * Math.sin(k * Math.PI)} z={6} />;
      })()}
    </div>
  );
};

// ------------------------------------------------------------------ plaque du nom (sur le chevalet)
export const Plaque: React.FC<{it: Item | null; phase: string | null; k: number; texte?: string}> = ({it, phase, k, texte}) => {
  const Z = ZONE.plaque;
  if (texte) return <div data-testid="status" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 8, background: 'linear-gradient(#f3d27e, #c39234)',
    border: '2px solid #6d4c17', boxShadow: '0 4px 10px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SERIF, color: '#2d1f08', fontSize: 22, fontWeight: 700}}>{texte}</div>;
  if (!it || !phase) return null;

  return (
    <div data-testid="status" className="ldn-pop" key={`${it.n}-${phase}`} style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 8,
      background: 'linear-gradient(#f3d27e, #c39234)', border: '2px solid #6d4c17', boxShadow: '0 4px 10px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      gap: 10, fontFamily: SERIF, color: '#2d1f08', whiteSpace: 'nowrap', overflow: 'hidden'}}>
      <b style={{fontSize: 22, letterSpacing: 0.5}}>Portrait n°{fmt(it.n)}</b>
      {phase === 'peinture' && <span style={{position: 'absolute', left: 0, bottom: 0, height: 4, width: `${k * 100}%`, background: '#c8323a'}} />}
    </div>
  );
};

// ------------------------------------------------------------------ bulle du peintre
export const Bulle: React.FC<{texte: string | null; x: number; y: number; age: number; maxW?: number; queue?: number}> = ({texte, x, y, age, maxW = 540, queue = 26}) => !texte ? null : (
  <div data-testid="bulle" style={{position: 'absolute', left: x, bottom: 1920 - y, zIndex: 20, transform: `scale(${backOut(age * 4)})`, transformOrigin: `${queue + 12}px 100%`, background: '#fffdf6', color: '#1d1832',
    fontFamily: FONT, fontSize: 26, padding: '10px 18px', borderRadius: 22, border: '3px solid #1d1832', boxShadow: '0 6px 0 rgba(4,6,22,0.4)', width: 'max-content', maxWidth: maxW, lineHeight: 1.2}}>
    {texte}
    <div style={{position: 'absolute', left: queue, bottom: -18, width: 0, height: 0, borderLeft: '12px solid transparent', borderRight: '12px solid transparent', borderTop: '18px solid #1d1832'}} />
  </div>
);
