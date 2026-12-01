import React from 'react';
import {ClarityTheme, Word, SANS, SERIF, TRACK, ramp, EO, clamp01} from './theme';

/**
 * Ligne de texte synchronisée à la voix, 3 façons de révéler (toutes mesurées sur ref09) :
 *  - type  : lettre par lettre ; chaque lettre naît gris clair puis passe à l'encre (≈0,25 s)
 *  - word  : mot par mot, fondu + léger flou + montée de 10 px
 *  - blur  : mot par mot, gros flou (14 px) + échelle 1,25 → 1 (titre d'ouverture)
 * layout :
 *  - grow  : seules les lettres déjà apparues occupent la place → la ligne reste centrée en grandissant
 *  - fixed : mise en page finale dès le départ (pas de reflow), les lettres s'allument sur place
 * kind (par mot) : normal | accent (sans-serif couleur d'accent) | serif (italique serif d'accent, ×1,18)
 */
export type Reveal = 'type' | 'word' | 'blur';
export const TypeLine: React.FC<{
  words: Word[]; t: number; th: ClarityTheme; size: number; reveal?: Reveal; layout?: 'grow' | 'fixed';
  weight?: number; color?: string; maxWidth?: number; lineHeight?: number; align?: 'center' | 'left';
  serifScale?: number; dim?: number; charBlur?: boolean; fontFamily?: string; italic?: boolean;
  leadBlur?: number; blurScale?: number;
}> = ({words, t, th, size, reveal = 'type', layout = 'fixed', weight = 600, color, maxWidth = 940, lineHeight = 1.12,
  align = 'center', serifScale = 1.18, dim = 0, charBlur = false, fontFamily, italic, leadBlur = 0, blurScale = 1.25}) => {
  const ink = color || th.ink;
  const out: React.ReactNode[] = [];
  words.forEach((w, wi) => {
    const serif = w.kind === 'serif';
    const acc = w.kind === 'accent' || serif;
    const fam = serif ? SERIF : fontFamily || SANS;
    const fs = serif ? size * serifScale : size;
    const base: React.CSSProperties = {fontFamily: fam, fontSize: fs, fontWeight: serif ? 400 : weight,
      fontStyle: serif || italic ? 'italic' : 'normal', letterSpacing: serif ? '0' : TRACK, whiteSpace: 'pre', display: 'inline-block'};
    const cFrom = acc ? th.accentLight : th.mute;
    const cTo = acc ? th.accent : ink;
    const rv: Reveal = wi < leadBlur ? 'blur' : reveal;
    if (rv === 'type') {
      const chars = Array.from(w.text);
      const span = Math.min(0.38, Math.max(0.08, (w.end - w.start) * 0.8));
      const visible: React.ReactNode[] = [];
      chars.forEach((ch, ci) => {
        const tc = w.start + (span * ci) / chars.length;
        const k = clamp01((t - tc) / 0.06);
        if (layout === 'grow' && t < tc) return;
        const kc = ramp(t, tc, tc + 0.28);
        visible.push(
          <span key={ci} style={{opacity: k, color: kc >= 1 ? cTo : mixColor(cFrom, cTo, kc),
            filter: charBlur && kc < 1 ? `blur(${(1 - kc) * 6}px)` : undefined}}>{ch}</span>);
      });
      if (visible.length || layout === 'fixed') {
        out.push(<span key={wi} style={base}>{visible}</span>);
        const next = words[wi + 1];
        if (next && (layout === 'fixed' || t >= next.start)) out.push(<span key={wi + 's'} style={{...base, fontFamily: SANS, fontStyle: 'normal'}}>{' '}</span>);
      }
    } else {
      const k = ramp(t, w.start - 0.03, w.start + (rv === 'blur' ? 0.32 : 0.22));
      if (layout === 'grow' && t < w.start - 0.03) return;
      const kc = ramp(t, w.start, w.start + 0.3);
      const bl = rv === 'blur' ? (1 - k) * 16 : (1 - k) * 5;
      const sc = rv === 'blur' ? blurScale - (blurScale - 1) * k : 1;
      out.push(
        <span key={wi} style={{...base, opacity: Math.min(1, k * 1.4), color: mixColor(cFrom, cTo, kc),
          transform: `translateY(${(1 - k) * 10}px) scale(${sc})`, filter: bl > 0.2 ? `blur(${bl}px)` : undefined}}>{w.text}</span>);
      const next = words[wi + 1];
      if (next && (layout === 'fixed' || t >= next.start - 0.03)) out.push(<span key={wi + 's'} style={{...base, fontFamily: SANS, fontStyle: 'normal'}}>{' '}</span>);
    }
  });
  return (
    <div style={{width: maxWidth, textAlign: align, lineHeight, color: ink, opacity: 1 - dim * 0.6}}>
      {out}
    </div>
  );
};

/** interpolation de deux couleurs hex */
export const mixColor = (a: string, b: string, k: number) => {
  const p = (h: string) => {
    const s = h.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  };
  const A = p(a), B = p(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, k))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

/** Paragraphe secondaire (petit, gris) qui apparaît en fondu — ancre de lecture sous le titre */
export const Body: React.FC<{text: string; t: number; at: number; th: ClarityTheme; size?: number; width?: number}> = ({text, t, at, th, size = 30, width = 520}) => {
  const k = ramp(t, at, at + 0.45, EO);
  if (!text) return null;
  return (
    <div style={{width, textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: size, lineHeight: 1.28, color: '#4A4A4A',
      letterSpacing: '-0.01em', opacity: k, transform: `translateY(${(1 - k) * 14}px)`, filter: k < 1 ? `blur(${(1 - k) * 4}px)` : undefined}}>{text}</div>
  );
};
