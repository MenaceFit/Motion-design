// Panneaux du live de Londres (DOM, au-dessus du décor) : enseigne suspendue, barre de likes, file d'attente avec les
// médaillons, galerie de cadres dorés (le portrait fini s'y envole), plaque du nom, bulle du peintre, célébrations.
// Zones TikTok : haut (0-210) et bas-gauche (chat, à partir de ~1270) restent décoratifs. Toute la scène (hors décor) est
// en plus réduite à 0,9 sous l'enseigne (LondresApp) : rien ne tombe dans les bords que rognent les téléphones allongés.
import {tableaux} from './Peinture';
import React, {useRef} from 'react';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/900.css';
import '@fontsource/playfair-display/700-italic.css';
import type {Item, LiveState} from '../LiveApp';

// Mise en page (inspirée de l'organisation des lives « portrait peint » : enseigne, file en photos, appel à
// l'abonnement, grande toile) : tout est recentré avec des marges, pour ne rien perdre quand TikTok rogne les bords.
// Ordre du live de référence (ref14) : appel à l'abonnement en néon tout en haut, file sur deux rangées de photos,
// enseigne « ÉCRIS « MOI » », barre de likes, puis la toile ; à gauche, la pile des derniers arrivés.
export const ZONE = {
  abonne: {x: 190, y: 196, w: 810, h: 104},
  file: {x: 190, y: 308, w: 810, h: 258},        // deux rangées de photos
  enseigne: {x: 190, y: 574, w: 810, h: 112},
  likes: {x: 215, y: 694, w: 760, h: 30},
  parole: {x: 300, y: 732, w: 700, h: 140},       // bande libre au-dessus de la toile : la bulle du gentleman s'y pose
  pile: {x: 60, y: 734, w: 240, h: 132},          // à gauche de la bande : les derniers arrivés
  toile: {x: 500, y: 884, size: 450},
  nom: {h: 62},           // bande sous le tableau : le pseudo écrit à la main
  plaque: {x: 555, y: 1408, w: 340, h: 44},
  galerie: {x: 318, y: 676, w: 740, h: 168},   // (ancienne galerie, plus affichée)
};
const TITRE = '"Playfair Display", Georgia, "Times New Roman", serif';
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
  const contour = '0 4px 0 #3a0610, 2px 0 0 #3a0610, -2px 0 0 #3a0610, 0 -2px 0 #3a0610, 0 8px 18px rgba(0,0,0,0.45)';
  return (
    <div style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, zIndex: 5, borderRadius: 18, background: 'linear-gradient(#97202f, #6a1220 60%, #561019)',
      border: '6px solid #e2b13c', boxShadow: 'inset 0 0 0 3px #4a0c14, inset 0 0 0 7px #c99a3a, 0 14px 30px rgba(0,0,0,0.55)', textAlign: 'center', overflow: 'hidden'}}>
      {party ? (
        <div data-testid={party.kind === 'likes-objectif' ? 'likes-atteint' : 'objectif-atteint'} className="ldn-pop" style={{paddingTop: 8}}>
          {party.kind === 'likes-objectif' ? <>
            <div style={{fontFamily: TITRE, fontWeight: 900, fontSize: 44, color: '#ffd1e6', lineHeight: 1.1, textShadow: contour}}>🎆 MERCI POUR LES LIKES{'\u00a0'}!</div>
            <div style={{fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 27, color: '#ffe08a'}}>nouvelle scène : {party.scene ?? 'feu d’artifice sur Londres'}</div>
          </> : <>
            <div style={{fontFamily: TITRE, fontWeight: 900, fontSize: 44, color: '#b9ffc2', lineHeight: 1.1, textShadow: contour}}>🎉 OBJECTIF ATTEINT{'\u00a0'}!</div>
            <div style={{fontFamily: TITRE, fontWeight: 700, fontSize: 23, color: '#fff3cf'}}>{fmt(party.atteint ?? 0)} ABONNÉS PENDANT CE LIVE · PROCHAIN OBJECTIF{'\u00a0'}: {fmt(party.prochain ?? 0)}</div>
          </>}
        </div>
      ) : <>
        <div data-testid="appel" style={{fontFamily: TITRE, fontWeight: 900, fontSize: 62, lineHeight: 1.02, marginTop: 6, color: '#fff3cf', letterSpacing: '0.02em', textShadow: contour}}>
          <Vague text={appel === 'abonnement' ? 'ABONNE-TOI' : 'ÉCRIS « MOI »'} />
        </div>
        <div style={{fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 31, color: '#ffd56b', marginTop: 0, textShadow: '0 3px 0 #3a0610'}}>et je peins ton portrait 🎨</div>
      </>}
    </div>
  );
};

// ------------------------------------------------------------------ barre de likes
export const BarreLikes: React.FC<{likes: number; objectif: number; base: number; prochaine?: string}> = ({likes, objectif, base, prochaine}) => {
  const Z = ZONE.likes;
  const pct = clamp((likes - base) / Math.max(1, objectif - base));
  return (
    <div data-testid="likes" className={pct >= 0.9 ? 'ldn-pulse' : undefined} style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: Z.h / 2,
      background: 'rgba(12,10,36,0.9)', border: '3px solid #e2b13c', overflow: 'hidden', zIndex: 5, boxShadow: '0 6px 14px rgba(0,0,0,0.4)'}}>
      <div className="ldn-bar" style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(4, pct * 100)}%`,
        backgroundColor: '#ff4f8b', backgroundImage: undefined, transition: 'width 0.5s ease-out', borderRadius: Z.h / 2}} />
      <div style={{position: 'relative', fontFamily: FONT, fontSize: 18, lineHeight: `${Z.h - 6}px`, color: '#fff', textAlign: 'center', textShadow: '0 2px 0 rgba(0,0,0,0.55)', whiteSpace: 'nowrap'}}>
        ❤️ LIKES{' '}: {Math.floor(pct * 100)}{' '}% → {prochaine ? <>NOUVELLE SCÈNE{' '}: {prochaine}</> : <>FEU D’ARTIFICE SUR LONDRES{' '}!</>}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ médaillon (atlas : moitié gauche) ou initiales
const Medaillon: React.FC<{it: Item; size: number}> = ({it, size}) => it.peinture && !tableaux.has(it.n)
  ? <img src={it.peinture} alt="" style={{width: size, height: size, objectFit: 'cover', display: 'block'}} />
  : tableaux.has(it.n)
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
  const visibles = q.slice(0, total > FILE_N * FILE_RANGS ? FILE_N * FILE_RANGS - 1 : FILE_N * FILE_RANGS);
  const se = state?.session;
  const appel = state?.appel ?? 'commentaire';
  const D = FILE_D, G = FILE_G;
  return (
    <div data-testid="file" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 20, zIndex: 5, background: 'linear-gradient(#141a44, #0b0f2e)',
      border: '5px solid #e2b13c', boxShadow: 'inset 0 0 0 2px #0b0f2e, inset 0 0 0 5px #9b6f14, 0 12px 28px rgba(0,0,0,0.5)'}}>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 10, padding: '8px 22px 0', color: '#ffd56b'}}>
        <span style={{fontFamily: TITRE, fontSize: 32, fontWeight: 900, letterSpacing: '0.02em'}}>FILE D’ATTENTE</span>
        <span data-testid="file-total" style={{fontFamily: TITRE, fontWeight: 700, fontSize: 28, color: '#fff3cf'}}>({fmt(total)})</span>
        <span style={{flex: 1}} />
        <span style={{fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 24, color: '#fff3cf'}}>🎨 {fmt(se?.peints ?? 0)} aujourd’hui</span>
      </div>
      <div style={{position: 'absolute', left: FILE_X0, top: FILE_Y0, display: 'grid', gridTemplateColumns: `repeat(${FILE_N}, ${D}px)`, gap: `${FILE_RG}px ${G}px`}}>
        {visibles.map((it, i) => (
          <div key={it.n} className="ldn-pop" data-testid="avatar" style={{position: 'relative', width: D, height: D}}>
            <div style={{width: D, height: D, borderRadius: '50%', border: '4px solid #f6ecd0', overflow: 'hidden', background: '#20214a', boxSizing: 'border-box', boxShadow: '0 4px 8px rgba(0,0,0,0.45)'}}>
              <Medaillon it={it} size={D - 8} />
            </div>
            <svg width={24} height={24} viewBox="0 0 24 24" style={{position: 'absolute', left: D / 2 - 12, top: -11}}><path d="M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6 5.6 21.1 7 14l-5.3-5 7.2-.9z" fill="#ffd34d" stroke="#8c6214" strokeWidth={1.2} /></svg>
            <div style={{position: 'absolute', right: -4, bottom: -4, width: 28, height: 28, borderRadius: 14, background: '#c8323a', color: '#fff', fontFamily: TITRE, fontWeight: 900, fontSize: 15,
              lineHeight: '24px', textAlign: 'center', border: '2px solid #f6ecd0'}}>{i + 1}</div>
          </div>
        ))}
        {total > FILE_N * FILE_RANGS && <div style={{width: D, height: D, borderRadius: '50%', background: 'radial-gradient(#5a4316, #2c2108)', border: '4px solid #e2b13c', color: '#ffd56b', fontFamily: TITRE, fontWeight: 900,
          fontSize: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box'}}>+{fmt(total - (FILE_N * FILE_RANGS - 1))}</div>}
        {visibles.length === 0 && <div style={{gridColumn: `1 / ${FILE_N + 1}`, height: D, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700,
          fontSize: 30, color: '#f6ecd0'}}>Personne en attente : c’est ton tour tout de suite ✨</div>}
      </div>
      {/* pied du panneau : appels à l'action en rotation */}
      <div data-testid="ticker" style={{position: 'absolute', left: 0, right: 0, bottom: 6, textAlign: 'center', fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 23, color: '#ffd56b',
        overflow: 'hidden', height: 32, whiteSpace: 'nowrap'}}>
        <div style={{transform: `translateY(${message ? (message.k < 0.06 ? (1 - message.k / 0.06) * 26 : message.k > 0.94 ? -((message.k - 0.94) / 0.06) * 26 : 0) : 0}px)`,
          opacity: message ? Math.min(1, message.k / 0.06, (1 - message.k) / 0.06) : 1}}>
          {message?.texte ?? (appel === 'abonnement' ? '➕ abonne-toi ou 💬 « moi » = ta place dans la file' : '💬 un commentaire « moi » = ta place dans la file')}
        </div>
      </div>
    </div>
  );
};
// géométrie de la grille de la file (la carte « rejoint la file » vole vers ces places)
export const FILE_N = 8, FILE_RANGS = 2, FILE_D = 76, FILE_G = (ZONE.file.w - 44 - FILE_N * FILE_D) / (FILE_N - 1), FILE_RG = 16, FILE_X0 = 22, FILE_Y0 = 56;
export const placeFile = (rang: number): [number, number] => {
  const s = Math.min(Math.max(rang, 1) - 1, FILE_N * FILE_RANGS - 1);       // au-delà : la case « +N »
  return [ZONE.file.x + FILE_X0 + (s % FILE_N) * (FILE_D + FILE_G) + FILE_D / 2, ZONE.file.y + FILE_Y0 + Math.floor(s / FILE_N) * (FILE_D + FILE_RG) + FILE_D / 2];
};

// ------------------------------------------------------------------ appel à l'abonnement (cadre à ampoules)
export const PanneauAbonne: React.FC<{t: number; abonnes: number; objectif: number; places: number}> = ({t, abonnes, objectif, places}) => {
  const Z = ZONE.abonne;
  const ampoules: [number, number][] = [];
  for (let x = 18; x < Z.w - 10; x += 46) {ampoules.push([x, 6]); ampoules.push([x, Z.h - 6]);}
  for (let y = 38; y < Z.h - 26; y += 30) {ampoules.push([6, y]); ampoules.push([Z.w - 6, y]);}
  const COUL = ['#ffd34d', '#ff5b6e', '#7ee0ff', '#9dff8a', '#ff9bd2'];
  return (
    <div data-testid="appel-abonne" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, zIndex: 5, borderRadius: 20, background: 'linear-gradient(#1a1446, #0e0b2c)',
      textAlign: 'center', overflow: 'visible', boxShadow: `0 0 ${24 + 8 * Math.sin(t * 3)}px hsla(${(t * 70) % 360}, 100%, 60%, 0.65), 0 12px 26px rgba(0,0,0,0.5)`}}>
      {/* néon : un liseré arc-en-ciel qui tourne autour du panneau */}
      <div style={{position: 'absolute', inset: -5, borderRadius: 24, padding: 6, background: `conic-gradient(from ${(t * 80) % 360}deg, #ff3b6b, #ffd33d, #4dff7a, #3bd6ff, #8a5bff, #ff3bd6, #ff3b6b)`,
        WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)', WebkitMaskComposite: 'xor', maskComposite: 'exclude', pointerEvents: 'none'}} />
      {ampoules.map(([x, y], i) => {const o = 0.45 + 0.55 * Math.max(0, Math.sin(t * 3 + i * 0.9)), c = COUL[i % COUL.length];
        return <div key={i} style={{position: 'absolute', left: x - 6, top: y - 6, width: 12, height: 12, borderRadius: 6, background: c, opacity: o, boxShadow: `0 0 ${10 * o}px ${c}`}} />;})}
      <div style={{fontFamily: TITRE, fontWeight: 900, fontSize: 40, color: '#ffd34d', lineHeight: 1.1, marginTop: 7, textShadow: '0 3px 0 #3a2400',
        transform: `scale(${1 + 0.025 * Math.sin(t * 3.2)})`}}>⭐ ABONNE-TOI ⭐</div>
      {places > 0
        ? <div style={{fontFamily: TITRE, fontWeight: 900, fontSize: 28, color: '#fff3cf', lineHeight: 1.1}}>= +{places} PLACE{places > 1 ? 'S' : ''} DANS LA FILE <i style={{fontWeight: 700, color: '#ffd56b', fontSize: 22}}>· ton portrait arrive plus vite 🎨</i></div>
        : <div style={{fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 27, color: '#fff3cf', lineHeight: 1.1}}>pour ne rater aucun portrait de l’atelier 🎨</div>}
      <div data-testid="objectif" style={{position: 'absolute', right: 18, bottom: -16, background: '#0e0b2c', border: '3px solid #e2b13c', borderRadius: 16, padding: '2px 12px',
        fontFamily: TITRE, fontWeight: 900, fontSize: 20, color: '#9dff8a'}}>🎯 {fmt(abonnes)} / {fmt(objectif)} abonnés</div>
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
  const style = {fontFamily: TITRE, fontWeight: 900 as const};
  if (texte) return <div data-testid="status" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 8, background: 'linear-gradient(#f3d27e, #c39234)',
    border: '2px solid #6d4c17', boxShadow: '0 4px 10px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: TITRE, color: '#2d1f08', fontSize: 24, fontWeight: 900, zIndex: 6}}>{texte}</div>;
  if (!it || !phase) return null;

  return (
    <div data-testid="status" className="ldn-pop" key={`${it.n}-${phase}`} style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 8,
      background: 'linear-gradient(#f3d27e, #c39234)', border: '2px solid #6d4c17', boxShadow: '0 4px 10px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      gap: 10, fontFamily: SERIF, color: '#2d1f08', whiteSpace: 'nowrap', overflow: 'hidden', zIndex: 6}}>
      <b style={{...style, fontSize: 26, letterSpacing: 0.5}}>Portrait n°{fmt(it.n)}</b>
      {phase === 'peinture' && <span style={{position: 'absolute', left: 0, bottom: 0, height: 4, width: `${k * 100}%`, background: '#c8323a'}} />}
    </div>
  );
};

// ------------------------------------------------------------------ bulle de BD du gentleman
// Chaque parole (voix ou réplique écrite) s'affiche dans une bulle posée dans la bande libre au-dessus de la toile, avec
// une queue qui va jusqu'à sa bouche (elle suit la tête : marche, saut, penché). Le texte s'écrit au rythme de la voix.
export const BulleBD: React.FC<{texte: string | null; age: number; duree: number; bouche: [number, number]; chapeau: [number, number]}> = ({texte, age, duree, bouche, chapeau}) => {
  if (!texte) return null;
  const Z = ZONE.parole;
  const fin = clamp((duree - age) / 0.25);                                     // sortie : fondu + petit envol
  const pop = backOut(clamp(age / 0.28));
  const lettres = [...texte];
  // le texte s'écrit vite (fini au plus tard au tiers de la réplique, au moins 55 lettres/s) : on lit pendant qu'il parle
  const vitesse = Math.max(55, lettres.length / Math.max(0.35, duree * 0.33));
  const n = Math.min(lettres.length, Math.ceil(age * vitesse) + 1);
  const left = Math.min(Math.max(Z.x, chapeau[0] + 92), Z.x + Z.w - 300);      // à droite du chapeau, dans la bande
  const maxW = Z.x + Z.w - left;
  const bas = Z.y + Z.h;                                                       // la bulle est posée sur le bas de la bande
  // queue : du bas de la bulle vers la bouche (courbe), s'arrête un peu avant la moustache
  const qx = left + 46, qy = bas - 4;
  const dx = bouche[0] - qx, dy = bouche[1] - qy, d = Math.hypot(dx, dy) || 1;
  const bx = qx + dx * (1 - 34 / d), by = qy + dy * (1 - 34 / d);
  const ox = -dy / d * 16, oy = dx / d * 16;
  const flotte = 3 * Math.sin(age * 2.6);
  return (
    <div data-testid="bulle" style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40, opacity: fin, transform: `translateY(${(1 - fin) * -14 + flotte}px)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <path data-testid="bulle-queue" data-pointe={`${Math.round(bx)},${Math.round(by)}`} d={`M${qx - 20} ${qy} Q${(qx + bx) / 2 + ox} ${(qy + by) / 2 + oy} ${bx} ${by} Q${(qx + bx) / 2 + ox * 0.2} ${(qy + by) / 2 + oy * 0.2} ${qx + 22} ${qy} Z`}
          fill="#fffdf6" stroke="#1d1832" strokeWidth={5} strokeLinejoin="round" opacity={clamp(pop * 1.4)} />
      </svg>
      <div style={{position: 'absolute', left, bottom: 1920 - bas, maxWidth: maxW, width: 'max-content', transform: `scale(${pop})`, transformOrigin: '46px 100%',
        background: '#fffdf6', color: '#1d1832', fontFamily: FONT, fontSize: 30, lineHeight: 1.18, padding: '12px 22px 14px', borderRadius: 30,
        border: '5px solid #1d1832', boxShadow: '0 7px 0 rgba(4,6,22,0.45)'}}>
        {/* le texte complet réserve la place (pas de bulle qui grandit à chaque lettre), la partie pas encore dite est invisible */}
        <span>{lettres.slice(0, n).join('')}</span><span style={{visibility: 'hidden'}}>{lettres.slice(n).join('')}</span>
        {/* raccord blanc entre la bulle et la queue (cache le trait du bord) */}
        <span style={{position: 'absolute', left: 24, bottom: -6, width: 46, height: 10, background: '#fffdf6'}} />
      </div>
    </div>
  );
};
