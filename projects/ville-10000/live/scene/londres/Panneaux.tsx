// Panneaux du live de Londres (DOM, au-dessus du décor, À TAILLE RÉELLE : 1 px de la scène = 1 px de la vidéo, aucun
// agrandissement ni réduction, donc des textes nets) : appel ABONNE-TOI en néon, file d'attente en photos (2 rangées de
// 7), enseigne, barre de likes, pile des derniers arrivés, plaque « Portrait n° », bulle du peintre.
// Mise en page recalée le 01/12 sur la capture d'un live de référence (ref15), mesurée en coordonnées vidéo 1080×1920 :
// panneaux à droite (~670 px de large), mêmes tailles de texte, grande toile (~490 px peints) sous l'enseigne ; la colonne
// de gauche garde le décor (Big Ben) et reçoit la barre de likes, la pile des derniers arrivés et la bulle du gentleman.
// Les textes restent FIXES (pas d'ondulation permanente) : un texte immobile reste net dans la vidéo compressée de TikTok,
// un texte qui bouge sans arrêt est ré-encodé à chaque image et bave. Un petit rebond toutes les 8 s suffit à attirer l'œil.
import {tableaux} from './Peinture';
import React from 'react';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/900.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource/bitter/800.css';
import '@fontsource/bitter/900.css';
import '@fontsource/bitter/800-italic.css';
import type {Item, LiveState} from '../LiveApp';

export const ZONE = {
  abonne: {x: 360, y: 184, w: 670, h: 150},       // néon ABONNE-TOI (sous l'en-tête de TikTok, 0-180)
  file: {x: 360, y: 342, w: 670, h: 316},         // deux rangées de 7 photos de 86 px (référence : 85 px, pas de 92)
  enseigne: {x: 360, y: 668, w: 670, h: 136},
  likes: {x: 22, y: 192, w: 322, h: 46},          // colonne de gauche
  pile: {x: 22, y: 252, w: 322},                  // les 3 derniers arrivés (photo + pseudo)
  parole: {x: 18, y: 520, w: 334, h: 296},        // la bulle du gentleman se pose sur le bas de cette zone (y 816)
  // ATELIER (toile, chevalet, gentleman) : dessiné en coordonnées « atelier » et affiché à l'échelle ATELIER.s
  toile: {x: 551, y: 771, size: 574},             // -> vidéo : x 468, y 850, 488 px peints (référence : 488 px)
  nom: {h: 94},                                    // bande crème sous la peinture : le pseudo écrit à la main
  plaque: {x: 668, y: 1472, w: 340, h: 50},        // « Portrait n° » sous la tablette du chevalet (coordonnées atelier)
};
/** atelier -> vidéo : x' = x·s, y' = y0 + y·s (le gentleman fait ~810 px de haut, la toile 488 px) */
export const ATELIER = {s: 0.85, x: 0, y: 195};
export const versVideo = ([x, y]: [number, number]): [number, number] => [ATELIER.x + x * ATELIER.s, ATELIER.y + y * ATELIER.s];
export const TITRE = '"Playfair Display", Georgia, "Times New Roman", serif';
export const SLAB = '"Bitter", "Rockwell", Georgia, "DejaVu Serif", serif';   // empattements épais : lisible même compressé
const FONT = '"Archivo Black", "Noto Color Emoji", sans-serif';
const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/[  ]/g, ' ');
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const backOut = (x: number) => {const c = 1.70158, t = clamp(x) - 1; return 1 + (c + 1) * t * t * t + c * t * t;};
/** contour net (sans flou) : lisible sur n'importe quel fond, même après compression */
const contour = (c: string, e = 2) => `${e}px 0 0 ${c}, -${e}px 0 0 ${c}, 0 ${e}px 0 ${c}, 0 -${e}px 0 ${c}, ${e}px ${e}px 0 ${c}, -${e}px ${e}px 0 ${c}, ${e}px -${e}px 0 ${c}, -${e}px -${e}px 0 ${c}, 0 ${e + 3}px 0 ${c}`;
/** petit rebond toutes les `periode` s (0 le reste du temps) */
const rebond = (t: number, periode = 8, decal = 0) => {const u = ((t + decal) % periode) / 0.7; return u < 1 ? Math.sin(Math.PI * u) : 0;};

// ------------------------------------------------------------------ enseigne
export const Enseigne: React.FC<{t: number; appel: 'commentaire' | 'abonnement'; declencheur?: 'tout' | 'moi'; party: {kind: string; atteint?: number; prochain?: number; k: number; scene?: string} | null}> = ({t, appel, declencheur = 'tout', party}) => {
  const Z = ZONE.enseigne;
  return (
    <div style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, zIndex: 5, borderRadius: 18, background: 'linear-gradient(#97202f, #6a1220 60%, #561019)',
      border: '6px solid #e2b13c', boxSizing: 'border-box', boxShadow: 'inset 0 0 0 3px #4a0c14, inset 0 0 0 7px #c99a3a, 0 12px 26px rgba(0,0,0,0.5)', textAlign: 'center', overflow: 'hidden'}}>
      {party ? (
        <div data-testid={party.kind === 'likes-objectif' ? 'likes-atteint' : 'objectif-atteint'} className="ldn-pop" style={{paddingTop: 12}}>
          {party.kind === 'likes-objectif' ? <>
            <div style={{fontFamily: TITRE, fontWeight: 900, fontSize: 46, color: '#ffd1e6', lineHeight: 1.1, textShadow: contour('#3a0610')}}>🎆 MERCI POUR LES LIKES{'\u00a0'}!</div>
            <div style={{fontFamily: SLAB, fontStyle: 'italic', fontWeight: 800, fontSize: 28, color: '#ffe08a', marginTop: 6}}>nouvelle scène : {party.scene ?? 'feu d’artifice sur Londres'}</div>
          </> : <>
            <div style={{fontFamily: TITRE, fontWeight: 900, fontSize: 46, color: '#b9ffc2', lineHeight: 1.1, textShadow: contour('#3a0610')}}>🎉 OBJECTIF ATTEINT{'\u00a0'}!</div>
            <div style={{fontFamily: SLAB, fontWeight: 800, fontSize: 22, color: '#fff3cf', marginTop: 8}}>{fmt(party.atteint ?? 0)} ABONNÉS PENDANT CE LIVE · PROCHAIN OBJECTIF{'\u00a0'}: {fmt(party.prochain ?? 0)}</div>
          </>}
        </div>
      ) : <>
        <div data-testid="appel" style={{fontFamily: TITRE, fontWeight: 900, fontSize: 58, lineHeight: 1.05, marginTop: 8, color: '#fff3cf', letterSpacing: '0.02em', textShadow: contour('#3a0610'),
          transform: `scale(${1 + 0.06 * rebond(t)})`}}>
          {appel === 'abonnement' ? 'ABONNE-TOI' : declencheur === 'tout' ? 'COMMENTE' : 'ÉCRIS « MOI »'}
        </div>
        {appel !== 'abonnement' && declencheur === 'tout'
          ? <div data-testid="appel-detail" style={{fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 33, lineHeight: 1.2, color: '#ffd56b', textShadow: '0 3px 0 #3a0610', whiteSpace: 'nowrap'}}>
              même une lettre <span style={{fontStyle: 'normal'}}>→</span> je peins ton portrait 🎨</div>
          : <div style={{fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 36, lineHeight: 1.15, color: '#ffd56b', textShadow: '0 3px 0 #3a0610'}}>et je peins ton portrait 🎨</div>}
      </>}
    </div>
  );
};

// ------------------------------------------------------------------ barre de likes (colonne de gauche)
export const BarreLikes: React.FC<{likes: number; objectif: number; base: number; prochaine?: string}> = ({likes, objectif, base, prochaine}) => {
  const Z = ZONE.likes;
  const pct = clamp((likes - base) / Math.max(1, objectif - base));
  return (
    <div data-testid="likes" className={pct >= 0.9 ? 'ldn-pulse' : undefined} style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: Z.h / 2,
      background: 'rgba(12,10,36,0.92)', border: '3px solid #e2b13c', boxSizing: 'border-box', overflow: 'hidden', zIndex: 5, boxShadow: '0 6px 14px rgba(0,0,0,0.4)'}}>
      {/* rayures fixes : une barre qui défile en permanence coûte du débit pour rien */}
      <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(6, pct * 100)}%`, background: 'repeating-linear-gradient(115deg, rgba(255,255,255,.2) 0 12px, rgba(255,255,255,0) 12px 24px), linear-gradient(#ff7aa8, #e2336f)',
        transition: 'width 0.5s ease-out', borderRadius: Z.h / 2}} />
      <div style={{position: 'relative', fontFamily: SLAB, fontWeight: 900, fontSize: 19, lineHeight: `${Z.h - 6}px`, color: '#fff', textAlign: 'center', textShadow: contour('rgba(20,6,30,0.9)', 1.5), whiteSpace: 'nowrap'}}>
        ❤️ {Math.floor(pct * 100)}{'\u00a0'}% → {prochaine ?? 'FEU D’ARTIFICE'}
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
// Comme la référence : en-tête « FILE D'ATTENTE (n) » + compteur du jour, deux rangées de 7 grandes photos numérotées
// (badge doré pour le n°1, étoile sur la rangée qui passe bientôt), pied « un commentaire = ta place dans la file ».
export const FILE_N = 7, FILE_RANGS = 2, FILE_D = 86, FILE_B = 5, FILE_X0 = 12, FILE_Y0 = 56, FILE_RG = 18;
export const FILE_G = (ZONE.file.w - 2 * FILE_B - 2 * FILE_X0 - FILE_N * FILE_D) / (FILE_N - 1);
/** centre (coordonnées vidéo) de la case du rang donné (1 = prochain) ; au-delà de 14 : la case « +N » */
export const placeFile = (rang: number): [number, number] => {
  const s = Math.min(Math.max(rang, 1) - 1, FILE_N * FILE_RANGS - 1);
  return [ZONE.file.x + FILE_B + FILE_X0 + (s % FILE_N) * (FILE_D + FILE_G) + FILE_D / 2, ZONE.file.y + FILE_B + FILE_Y0 + Math.floor(s / FILE_N) * (FILE_D + FILE_RG) + FILE_D / 2];
};
const ETOILE = 'M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6 5.6 21.1 7 14l-5.3-5 7.2-.9z';
export const PanneauFile: React.FC<{state: LiveState | null; courant: number | null; message?: {texte: string; k: number} | null}> = ({state, courant, message}) => {
  const Z = ZONE.file, D = FILE_D, MAX = FILE_N * FILE_RANGS;
  const q = (state?.queue ?? []).filter((w) => w.n !== courant);
  const total = Math.max(q.length, (state?.queueTotal ?? q.length) - (courant !== null && state?.queue?.some((w) => w.n === courant) ? 1 : 0));
  const visibles = q.slice(0, total > MAX ? MAX - 1 : MAX);
  const se = state?.session;
  const appel = state?.appel ?? 'commentaire';
  return (
    <div data-testid="file" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 18, zIndex: 5, boxSizing: 'border-box', background: 'linear-gradient(#16224e, #0c1434)',
      border: `${FILE_B}px solid #e2b13c`, boxShadow: 'inset 0 0 0 2px #0b0f2e, inset 0 0 0 4px #9b6f14, 0 12px 26px rgba(0,0,0,0.5)'}}>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 10, padding: '9px 16px 0', whiteSpace: 'nowrap'}}>
        <span style={{fontFamily: SLAB, fontSize: 30, fontWeight: 900, color: '#ffd56b', letterSpacing: '0.01em', textShadow: '0 3px 0 #05081c'}}>FILE D’ATTENTE</span>
        <span data-testid="file-total" style={{fontFamily: SLAB, fontWeight: 800, fontSize: 26, color: '#fff3cf'}}>({fmt(total)})</span>
        <span style={{flex: 1}} />
        <span style={{fontFamily: SLAB, fontWeight: 800, fontSize: 22, color: '#ffd56b'}}>🎨 {fmt(se?.peints ?? 0)} aujourd’hui</span>
      </div>
      <div style={{position: 'absolute', left: FILE_X0, top: FILE_Y0, display: 'grid', gridTemplateColumns: `repeat(${FILE_N}, ${D}px)`, gap: `${FILE_RG}px ${FILE_G}px`}}>
        {visibles.map((it, i) => (
          <div key={it.n} className="ldn-arrive" data-testid="avatar" style={{position: 'relative', width: D, height: D}}>
            <div style={{width: D, height: D, borderRadius: '50%', border: '4px solid #f6ecd0', overflow: 'hidden', background: '#20214a', boxSizing: 'border-box', boxShadow: '0 4px 8px rgba(0,0,0,0.5)'}}>
              <Medaillon it={it} size={D - 8} />
            </div>
            {i < FILE_N && <svg width={26} height={26} viewBox="0 0 24 24" style={{position: 'absolute', left: D / 2 - 13, top: -13}}><path d={ETOILE} fill="#ffd34d" stroke="#7a5310" strokeWidth={1.4} /></svg>}
            <div style={{position: 'absolute', right: -5, bottom: -5, width: 30, height: 30, borderRadius: 15, boxSizing: 'border-box', border: '2px solid #f6ecd0',
              background: i === 0 ? '#f2c230' : '#a51d2b', color: i === 0 ? '#2d1f08' : '#fff', fontFamily: SLAB, fontWeight: 900, fontSize: i >= 9 ? 14 : 16, lineHeight: '26px', textAlign: 'center'}}>{i + 1}</div>
          </div>
        ))}
        {total > MAX && <div data-testid="file-plus" style={{width: D, height: D, borderRadius: '50%', background: 'radial-gradient(#5a4316, #2c2108)', border: '4px solid #e2b13c', color: '#ffd56b', fontFamily: SLAB, fontWeight: 900,
          fontSize: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box'}}>+{fmt(total - (MAX - 1))}</div>}
        {visibles.length === 0 && <div style={{gridColumn: `1 / ${FILE_N + 1}`, gridRow: '1 / 3', height: 2 * D + FILE_RG, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
          fontFamily: SLAB, fontStyle: 'italic', fontWeight: 800, fontSize: 30, lineHeight: 1.3, color: '#f6ecd0'}}>Personne en attente :<br />c’est ton tour tout de suite ✨</div>}
      </div>
      {/* pied du panneau : appels à l'action en rotation (glissent toutes les 7 s, fixes entre deux) */}
      <div data-testid="ticker" style={{position: 'absolute', left: 0, right: 0, bottom: 7, textAlign: 'center', fontFamily: SLAB, fontWeight: 800, fontSize: 23, color: '#ffd56b',
        overflow: 'hidden', height: 32, lineHeight: '32px', whiteSpace: 'nowrap'}}>
        <div style={{transform: `translateY(${message ? (message.k < 0.06 ? (1 - message.k / 0.06) * 26 : message.k > 0.94 ? -((message.k - 0.94) / 0.06) * 26 : 0) : 0}px)`,
          opacity: message ? Math.min(1, message.k / 0.06, (1 - message.k) / 0.06) : 1}}>
          {message?.texte ?? (state?.declencheur === 'moi' ? '💬 un commentaire « moi » = ta place dans la file' : '💬 Un commentaire = ta place dans la file')}
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ appel à l'abonnement (néon à ampoules)
// Néon jaune fixe + ampoules de couleur en chenillard (elles changent par paliers, 3 fois par seconde : bien moins de
// débit vidéo qu'un liseré arc-en-ciel qui tourne et une lueur qui change de couleur à chaque image).
export const PanneauAbonne: React.FC<{t: number; abonnes: number; objectif: number; places: number}> = ({t, abonnes, objectif, places}) => {
  const Z = ZONE.abonne;
  const ampoules: [number, number][] = [];
  for (let x = 22; x < Z.w - 10; x += 44) ampoules.push([x, 1]);
  for (let y = 34; y < Z.h - 20; y += 34) ampoules.push([Z.w - 1, y]);
  for (let x = Z.w - 22; x > 10; x -= 44) ampoules.push([x, Z.h - 1]);
  for (let y = Z.h - 34; y > 20; y -= 34) ampoules.push([1, y]);
  const COUL = ['#ff5b6e', '#7ee0ff', '#9dff8a', '#ff9bd2', '#ffd34d'];
  const pas = Math.floor(t / 0.33);
  return (
    <div data-testid="appel-abonne" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, zIndex: 5, borderRadius: 18, boxSizing: 'border-box', background: 'linear-gradient(#1b1648, #0e0b2c)',
      border: '6px solid #efff5c', textAlign: 'center', boxShadow: '0 0 22px rgba(239,255,92,0.7), inset 0 0 16px rgba(239,255,92,0.3), 0 12px 26px rgba(0,0,0,0.5)'}}>
      {ampoules.map(([x, y], i) => {const on = (i + pas) % 3 === 0, c = COUL[i % COUL.length];
        return <div key={i} style={{position: 'absolute', left: x - 6 - 6, top: y - 6 - 6, width: 12, height: 12, borderRadius: 6, background: on ? c : '#4a4a3a', boxShadow: on ? `0 0 8px ${c}` : 'none'}} />;})}
      <div style={{fontFamily: TITRE, fontWeight: 900, fontSize: 60, color: '#ffd34d', lineHeight: 1.05, marginTop: 8, letterSpacing: '0.01em', textShadow: contour('#3a2400'),
        transform: `scale(${1 + 0.05 * rebond(t, 8, 4)})`}}>⭐ ABONNE-TOI ⭐</div>
      {places > 0
        ? <div style={{fontFamily: SLAB, fontWeight: 900, fontSize: 34, color: '#fff3cf', lineHeight: 1.15, textShadow: '0 3px 0 #05081c'}}>= +{places} PLACE{places > 1 ? 'S' : ''} DANS LA FILE</div>
        : <div style={{fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 31, color: '#fff3cf', lineHeight: 1.15}}>pour ne rater aucun portrait de l’atelier 🎨</div>}
      <div style={{display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 14, marginTop: 2, whiteSpace: 'nowrap'}}>
        {places > 0 && <span style={{fontFamily: SLAB, fontStyle: 'italic', fontWeight: 800, fontSize: 21, color: '#ffd56b'}}>et ton portrait arrive plus vite 🎨</span>}
        <span data-testid="objectif" style={{fontFamily: SLAB, fontWeight: 900, fontSize: 21, color: '#9dff8a'}}>🎯 {fmt(abonnes)} / {fmt(objectif)} abonnés</span>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ plaque du nom (sur le chevalet, coordonnées atelier)
export const Plaque: React.FC<{it: Item | null; phase: string | null; k: number; texte?: string}> = ({it, phase, k, texte}) => {
  const Z = ZONE.plaque;
  const boite: React.CSSProperties = {position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 8, background: 'linear-gradient(#f3d27e, #c39234)',
    border: '3px solid #6d4c17', boxSizing: 'border-box', boxShadow: '0 4px 10px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontFamily: SLAB, fontWeight: 900, color: '#2d1f08', whiteSpace: 'nowrap', overflow: 'hidden', zIndex: 6};
  if (texte) return <div data-testid="status" style={{...boite, fontSize: 28}}>{texte}</div>;
  if (!it || !phase) return null;
  return (
    <div data-testid="status" className="ldn-pop" key={`${it.n}-${phase}`} style={boite}>
      <b style={{fontSize: 30, letterSpacing: 0.5}}>Portrait n°{fmt(it.n)}</b>
      {phase === 'peinture' && <span style={{position: 'absolute', left: 0, bottom: 0, height: 5, width: `${k * 100}%`, background: '#c8323a'}} />}
    </div>
  );
};

// ------------------------------------------------------------------ bulle de BD du gentleman
// Chaque parole (voix ou réplique écrite) s'affiche dans une bulle posée dans la colonne de gauche, juste au-dessus du
// chapeau, calée à droite (près de la tête) ; sa queue descend vers la tête du gentleman en passant à gauche du chapeau
// et s'arrête contre sa joue. Le texte s'écrit au rythme de la voix. Coordonnées vidéo (bouche et chapeau déjà convertis).
export const BulleBD: React.FC<{texte: string | null; age: number; duree: number; bouche: [number, number]; chapeau: [number, number]}> = ({texte, age, duree, bouche, chapeau}) => {
  if (!texte) return null;
  const Z = ZONE.parole;
  const fin = clamp((duree - age) / 0.25);                                     // sortie : fondu + petit envol
  const pop = backOut(clamp(age / 0.28));
  const lettres = [...texte];
  // le texte s'écrit vite (fini au plus tard au tiers de la réplique, au moins 55 lettres/s) : on lit pendant qu'il parle
  const vitesse = Math.max(55, lettres.length / Math.max(0.35, duree * 0.33));
  const n = Math.min(lettres.length, Math.ceil(age * vitesse) + 1);
  const droite = Z.x + Z.w, bas = Z.y + Z.h;
  // queue : du bas de la bulle (côté gauche du chapeau) jusqu'à la joue, à gauche de la bouche
  const cible: [number, number] = [Math.min(bouche[0] - 46, chapeau[0] - 70), bouche[1] - 6];
  const qx = Math.min(droite - 60, Math.max(Z.x + 50, cible[0] - 120)), qy = bas - 4;
  const dx = cible[0] - qx, dy = cible[1] - qy, d = Math.hypot(dx, dy) || 1;
  const bx = qx + dx * (1 - 10 / d), by = qy + dy * (1 - 10 / d);
  const ox = -dy / d * 18, oy = dx / d * 18;
  const flotte = 3 * Math.sin(age * 2.6);
  return (
    <div data-testid="bulle" style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40, opacity: fin, transform: `translateY(${(1 - fin) * -14 + flotte}px)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <path data-testid="bulle-queue" data-pointe={`${Math.round(bx)},${Math.round(by)}`} d={`M${qx - 22} ${qy} Q${(qx + bx) / 2 + ox} ${(qy + by) / 2 + oy} ${bx} ${by} Q${(qx + bx) / 2 + ox * 0.2} ${(qy + by) / 2 + oy * 0.2} ${qx + 22} ${qy} Z`}
          fill="#fffdf6" stroke="#1d1832" strokeWidth={5} strokeLinejoin="round" opacity={clamp(pop * 1.4)} />
      </svg>
      <div style={{position: 'absolute', right: 1080 - droite, bottom: 1920 - bas, maxWidth: Z.w, width: 'max-content', transform: `scale(${pop})`, transformOrigin: `${qx - (droite - Z.w)}px 100%`,
        background: '#fffdf6', color: '#1d1832', fontFamily: FONT, fontSize: 29, lineHeight: 1.18, padding: '12px 20px 14px', borderRadius: 28, boxSizing: 'border-box',
        border: '5px solid #1d1832', boxShadow: '0 7px 0 rgba(4,6,22,0.45)'}}>
        {/* le texte complet réserve la place (pas de bulle qui grandit à chaque lettre), la partie pas encore dite est invisible */}
        <span>{lettres.slice(0, n).join('')}</span><span style={{visibility: 'hidden'}}>{lettres.slice(n).join('')}</span>
      </div>
      {/* raccord blanc entre la bulle et la queue (cache le trait du bord) */}
      <div style={{position: 'absolute', left: qx - 19, top: bas - 10, width: 38, height: 11, background: '#fffdf6', transform: `scale(${pop})`, transformOrigin: '50% 0'}} />
    </div>
  );
};
