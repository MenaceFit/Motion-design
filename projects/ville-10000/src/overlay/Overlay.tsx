// Couche 2D (DOM) au-dessus de la 3D : textes, compteur, vignette, fondu, zones de sécurité.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender} from 'remotion';
import '@fontsource/archivo-black/400.css';
import {clamp, EASE, popSpring, range} from '../lib/anim';

export const FONT = '"Archivo Black", "Noto Color Emoji", sans-serif';
// Zones de sécurité TikTok / Reels / Shorts (1080×1920) — voir skill render-pipeline
export const SAFE = {top: 220, bottom: 420, right: 160, left: 60, W: 1080, H: 1920};
export const SAFE_BOX = {x0: SAFE.left, x1: SAFE.W - SAFE.right, y0: SAFE.top, y1: SAFE.H - SAFE.bottom};
export const SAFE_CX = (SAFE_BOX.x0 + SAFE_BOX.x1) / 2;
const MAX_W = SAFE_BOX.x1 - SAFE_BOX.x0 - 20;

/** Attend que les polices soient prêtes (sinon les étiquettes canvas seraient dessinées en police de secours). */
export const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([
      document.fonts.load(`100px "Archivo Black"`, 'AÉ0'),
      document.fonts.load(`100px "Noto Color Emoji"`, '🥖🎧🚒').catch(() => null),
    ]).then(() => {setReady(true); continueRender(handle);});
  }, [handle]);
  return ready;
};

let _ctx: CanvasRenderingContext2D | null = null;
const measure = (txt: string, px: number) => {
  if (!_ctx) _ctx = document.createElement('canvas').getContext('2d');
  _ctx!.font = `${px}px ${FONT}`;
  return _ctx!.measureText(txt.replace(/\^/g, '')).width;
};
/** Taille de police qui fait tenir la ligne la plus longue dans la zone sûre (jamais de débordement). */
export const fitSize = (lines: string[], max: number, maxW = MAX_W) => {
  const widest = Math.max(...lines.map((l) => measure(l, max) + (l.length - 1) * max * -0.01));
  return Math.floor(Math.min(max, (max * maxW) / widest));
};

const Word: React.FC<{w: string}> = ({w}) => {
  const i = w.indexOf('^');
  if (i < 0) return <>{w}</>;
  return <>{w.slice(0, i)}<span style={{fontSize: '0.5em', verticalAlign: '0.85em', marginLeft: '0.04em'}}>{w.slice(i + 1)}</span></>;
};

export type CaptionSpec = {id: string; from: number; to: number; lines: string[]; y: number; size: number; mode: 'punch' | 'words'; accent?: number; chip?: string};

export const Caption: React.FC<{c: CaptionSpec; frame: number}> = ({c, frame: f}) => {
  if (f < c.from - 1 || f > c.to + 1) return null;
  const PUNCH = 1.12; // départ du scale punch : la taille est calculée pour que même à 112 % rien ne déborde
  const size = fitSize(c.lines, c.size, c.mode === 'punch' ? MAX_W / PUNCH : MAX_W);
  const outT = range(f, c.to - 7, c.to);
  const out = 1 - EASE.snap(outT);
  let blockScale = 1;
  if (c.mode === 'punch') {
    // scale punch : visible dès la 1ʳᵉ image (1,12) -> overshoot ~0,97 -> 1
    const s = popSpring(f, c.from, 30, {damping: 10, stiffness: 260, mass: 0.5});
    blockScale = PUNCH - (PUNCH - 1) * s;
  }
  let wi = 0;
  return (
    <div style={{position: 'absolute', left: SAFE_BOX.x0, width: SAFE_BOX.x1 - SAFE_BOX.x0, top: c.y, textAlign: 'center',
      transform: `scale(${blockScale * (0.92 + 0.08 * out)})`, transformOrigin: '50% 40%', opacity: out}}>
      {c.lines.map((line, li) => (
        <div key={li} style={{fontFamily: FONT, fontSize: size, lineHeight: 1.02, color: li === c.accent ? '#ffc24a' : '#ffffff', letterSpacing: '-0.01em',
          textShadow: '0 7px 0 rgba(4,6,22,0.55), 0 0 34px rgba(4,6,22,0.75)', whiteSpace: 'nowrap'}}>
          {line.split(' ').map((w, k) => {
            const idx = wi++;
            const st = c.from + idx * 4;
            const p = c.mode === 'words' ? popSpring(f, st, 30, {damping: 11, stiffness: 230, mass: 0.55}) : 1;
            return <span key={k} style={{display: 'inline-block', marginRight: '0.24em', transform: `translateY(${(1 - p) * 40}px) scale(${0.55 + 0.45 * p})`, opacity: clamp(p * 1.6)}}><Word w={w} /></span>;
          })}
        </div>
      ))}
      {c.chip && (() => {
        const p = popSpring(f, c.from + 10, 30, {damping: 9, stiffness: 240});
        return <div style={{display: 'inline-block', marginTop: 14, fontFamily: FONT, fontSize: 52, color: '#2a1a05', background: '#ffc24a', borderRadius: 40,
          padding: '8px 30px', boxShadow: '0 8px 24px rgba(0,0,0,0.45)', transform: `scale(${p})`}}>{c.chip}</div>;
      })()}
    </div>
  );
};

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');

/** Compteur « 0 / 10 000 HABITANTS » : entrée pop, ticks, roulement de valeur (épisodes). */
export const Counter: React.FC<{frame: number; inAt: number; outAt: number; value: number; ticks?: number[]; rollFrom?: number; rollAt?: [number, number]; goal?: number}> =
  ({frame: f, inAt, outAt, value, ticks = [], rollFrom, rollAt, goal = 10000}) => {
    if (f < inAt || f > outAt + 8) return null;
    const k = popSpring(f, inAt, 30, {damping: 12, stiffness: 200});
    const out = 1 - EASE.snap(range(f, outAt, outAt + 8));
    let v = value;
    if (rollFrom !== undefined && rollAt) v = rollFrom + (value - rollFrom) * EASE.cubicOut(range(f, rollAt[0], rollAt[1]));
    let bump = 0;
    for (const t of ticks) if (f >= t && f < t + 8) bump = Math.max(bump, 1 - (f - t) / 8);
    if (rollAt && f >= rollAt[0] && f <= rollAt[1] + 6) bump = Math.max(bump, 0.5 + 0.5 * Math.sin(f * 1.3));
    const pct = clamp(v / goal);
    return (
      <div style={{position: 'absolute', top: SAFE.top + 18, left: SAFE_CX - 330, width: 660, display: 'flex', justifyContent: 'center',
        transform: `translateY(${(1 - k) * -60}px) scale(${0.8 + 0.2 * k})`, opacity: clamp(k * 1.5) * out}}>
        <div style={{background: 'rgba(8,12,36,0.62)', border: '3px solid rgba(255,194,74,0.55)', borderRadius: 34, padding: '14px 34px 16px',
          boxShadow: '0 10px 40px rgba(0,0,0,0.45)', textAlign: 'center', fontFamily: FONT, color: '#fff'}}>
          <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 14}}>
            <span style={{fontSize: 92, color: '#ffc24a', display: 'inline-block', transform: `translateY(${-10 * bump}px) scale(${1 + 0.16 * bump})`,
              textShadow: `0 0 ${10 + 30 * bump}px rgba(255,194,74,${0.35 + 0.5 * bump})`, minWidth: 60}}>{fmt(v)}</span>
            <span style={{fontSize: 56, opacity: 0.95}}>/ {fmt(goal)}</span>
          </div>
          <div style={{fontSize: 30, letterSpacing: '0.32em', marginTop: 2, opacity: 0.9}}>HABITANTS</div>
          <div style={{height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.14)', marginTop: 12, overflow: 'hidden'}}>
            <div style={{width: `${Math.max(1.2, pct * 100)}%`, height: '100%', background: '#ffc24a', borderRadius: 5}} />
          </div>
        </div>
      </div>
    );
  };

export const Vignette: React.FC<{fade: number; frame: number}> = ({fade, frame}) => (
  <>
    <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 70% at 50% 46%, rgba(0,0,0,0) 55%, rgba(2,4,18,0.62) 100%)'}} />
    <AbsoluteFill style={{opacity: 0.07, mixBlendMode: 'overlay'}}>
      <svg width="1080" height="1920"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 7} /></filter><rect width="100%" height="100%" filter="url(#g)" /></svg>
    </AbsoluteFill>
    {fade > 0 && <AbsoluteFill style={{background: '#02030c', opacity: fade}} />}
  </>
);

export const SafeZones: React.FC = () => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: SAFE.top, background: 'rgba(255,0,60,0.28)'}} />
    <div style={{position: 'absolute', left: 0, bottom: 0, width: 1080, height: SAFE.bottom, background: 'rgba(255,0,60,0.28)'}} />
    <div style={{position: 'absolute', right: 0, top: SAFE.top, width: SAFE.right, height: 1920 - SAFE.top - SAFE.bottom, background: 'rgba(255,0,60,0.28)'}} />
    <div style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: SAFE_BOX.x1 - SAFE_BOX.x0, height: SAFE_BOX.y1 - SAFE_BOX.y0, border: '3px dashed #00ffa0'}} />
  </AbsoluteFill>
);

/** Sélecteur de métiers (pastilles emoji) : la pastille active grossit et s'entoure d'or. */
export const JobPicker: React.FC<{frame: number; items: {emoji: string; at: number}[]; inAt: number; outAt: number; y: number}> = ({frame: f, items, inAt, outAt, y}) => {
  if (f < inAt || f > outAt + 10) return null;
  const out = 1 - EASE.snap(range(f, outAt, outAt + 10));
  let active = -1;
  items.forEach((it, i) => {if (f >= it.at) active = i;});
  const gap = 150;
  return (
    <div style={{position: 'absolute', top: y, left: SAFE_CX - gap * 1.5, width: gap * 3, display: 'flex', justifyContent: 'space-around', opacity: out}}>
      {items.map((it, i) => {
        const k = popSpring(f, inAt + i * 4, 30, {damping: 10, stiffness: 220});
        const on = i === active;
        const pk = on ? popSpring(f, it.at, 30, {damping: 8, stiffness: 240}) : 0;
        const sc = (0.82 + 0.3 * pk) * k;
        return (
          <div key={i} style={{width: 116, height: 116, borderRadius: 58, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: on ? 'rgba(255,194,74,0.95)' : 'rgba(10,14,40,0.7)', border: on ? '5px solid #fff' : '4px solid rgba(255,255,255,0.35)',
            boxShadow: on ? '0 0 36px rgba(255,194,74,0.75)' : '0 6px 20px rgba(0,0,0,0.4)', transform: `scale(${sc})`,
            fontFamily: FONT, fontSize: 62, opacity: on ? 1 : 0.75}}>{it.emoji}</div>
        );
      })}
    </div>
  );
};

/** Registre des arrivants (quand ils sont trop nombreux pour un gros plan chacun) : pages de pastilles lisibles. */
export const Roll: React.FC<{frame: number; roll: {from: number; to: number; pageDur: number; pages: {n: number; pseudo: string}[][]}}> = ({frame: f, roll}) => {
  if (f < roll.from || f > roll.to + 8) return null;
  const k = Math.min(roll.pages.length - 1, Math.floor((f - roll.from) / roll.pageDur));
  const ps = roll.from + k * roll.pageDur;
  const pageOut = k < roll.pages.length - 1 ? range(f, ps + roll.pageDur - 6, ps + roll.pageDur) : range(f, roll.to, roll.to + 8);
  const items = roll.pages[k];
  const size = items.length > 12 ? 30 : 38;
  return (
    <div style={{position: 'absolute', top: 600, left: SAFE_BOX.x0 + 10, width: SAFE_BOX.x1 - SAFE_BOX.x0 - 20, display: 'flex', flexWrap: 'wrap',
      justifyContent: 'center', gap: 12, opacity: 1 - pageOut}}>
      {items.map((it, i) => {
        const p = popSpring(f, ps + i * 1.5, 30, {damping: 11, stiffness: 240});
        return (
          <div key={it.n} style={{fontFamily: FONT, fontSize: size, color: '#141a3a', background: '#fff', borderRadius: 40, padding: '8px 20px',
            boxShadow: '0 6px 18px rgba(0,0,0,0.45)', transform: `scale(${p})`, whiteSpace: 'nowrap'}}>
            <span style={{color: '#b07a10', marginRight: 10}}>N°{it.n}</span>{it.pseudo}
          </div>
        );
      })}
    </div>
  );
};

/** Bouton d'abonnement générique (aucune charte de plateforme) : pop, tap (onde), bascule « ABONNÉ ✓ ». */
export const FollowButton: React.FC<{frame: number; at: number; tap: number; out: number; y: number}> = ({frame: f, at, tap, out, y}) => {
  if (f < at || f > out + 8) return null;
  const k = popSpring(f, at, 30, {damping: 10, stiffness: 220});
  const o = 1 - EASE.snap(range(f, out, out + 8));
  const done = f >= tap + 2;
  const press = f >= tap && f < tap + 6 ? 1 - Math.abs(f - tap - 2) / 4 : 0;   // enfoncement
  const pop = done ? popSpring(f, tap + 2, 30, {damping: 8, stiffness: 260}) : 0;
  const ripple = range(f, tap, tap + 14);
  return (
    <div style={{position: 'absolute', top: y, left: SAFE_CX - 260, width: 520, height: 84, display: 'flex', justifyContent: 'center', alignItems: 'center',
      opacity: o, transform: `scale(${k * (1 - 0.08 * press) * (1 + 0.06 * Math.sin(pop * Math.PI))})`}}>
      {ripple > 0 && ripple < 1 && <div style={{position: 'absolute', width: 120 + 380 * ripple, height: 120 + 380 * ripple, borderRadius: '50%',
        border: `6px solid rgba(255,194,74,${0.8 * (1 - ripple)})`}} />}
      <div style={{fontFamily: FONT, fontSize: 44, letterSpacing: '0.02em', padding: '14px 40px', borderRadius: 44,
        background: done ? 'rgba(10,14,40,0.82)' : '#ffc24a', color: done ? '#ffc24a' : '#1d1405',
        border: done ? '4px solid #ffc24a' : '4px solid #fff3d6', boxShadow: '0 10px 30px rgba(0,0,0,0.45)', whiteSpace: 'nowrap'}}>
        {done ? 'ABONNÉ ✓' : '+ S\'ABONNER'}
      </div>
      {f >= tap - 8 && f < tap + 10 && (
        <div style={{position: 'absolute', left: 330, top: 40 + 30 * (1 - range(f, tap - 8, tap)), width: 46, height: 46, borderRadius: '50%',
          background: 'rgba(255,255,255,0.9)', boxShadow: '0 4px 14px rgba(0,0,0,0.5)', opacity: 1 - range(f, tap + 4, tap + 10)}} />
      )}
    </div>
  );
};
