import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ClarityTheme, Word, resolveTheme, ramp, EO, EI} from './theme';
import {SCENES, SceneData} from './scenes';
import {DirBlur, transitionStyle, Trans} from './fx';

/**
 * Composition « Clarity » (style ref09) : une scène-device par phrase de voix off, fond blanc,
 * une couleur d'accent, transitions whip/zoom à flou directionnel. Props produites par
 * tools/clarity_build.py (voix → timings mot à mot → scènes) ou écrites à la main.
 */
export type ClarityProps = {theme?: string | Partial<ClarityTheme>; scenes: SceneData[]; audio?: string; duration?: number};

const IN_D = 0.34, OUT_D = 0.22; // ref09 : whip ≈ 0,33 s de mouvement flou visible
// Dérive de caméra permanente par type (ref09 : « rien n'est jamais statique ») — push-in lent sur la durée du plan.
// title/focus/dial/hex ont déjà leur propre caméra.
const DRIFT: Record<string, number> = {cards: 0.07, ring: 0.05, words: 0.06, serif: 0.04, pills: 0.08, punch: 0.09, outro: 0.05, hex: 0.02};

const SceneHost: React.FC<{sc: SceneData; idx: number; t: number; th: ClarityTheme}> = ({sc, idx, t, th}) => {
  const Comp = SCENES[sc.type];
  if (!Comp) return null;
  const lt = t - sc.start, dur = sc.end - sc.start;
  const tin = (sc.in || 'cut') as Trans, tout = (sc.out || 'cut') as Trans;
  // l'entrée démarre pendant la sortie du plan précédent (OUT_D) : les deux plans bougent ensemble (geste continu)
  const pin = tin === 'cut' ? 0 : 1 - ramp(lt, -OUT_D, IN_D - OUT_D, EO);
  const pout = tout === 'cut' ? 0 : ramp(lt, dur - OUT_D, dur, EI);
  const a = transitionStyle(tin, pin, 'in');
  const b = transitionStyle(tout, pout, 'out');
  const drift = 1 + (DRIFT[sc.type] || 0) * Math.max(0, Math.min(1, lt / Math.max(dur, 0.5)));
  const tx = a.tx + b.tx, ty = a.ty + b.ty, sc_ = a.sc * b.sc * drift, bx = a.bx + b.bx, by = a.by + b.by, o = a.o * b.o;
  return (
    <DirBlur id={`tr${idx}`} bx={bx} by={by} style={{transform: `translate(${tx}px, ${ty}px) scale(${sc_})`, opacity: o}}>
      <Comp sc={sc} t={t} lt={lt} dur={dur} th={th} idx={idx} />
    </DirBlur>
  );
};

export const ClarityStory: React.FC<ClarityProps> = ({theme, scenes, audio}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const th = resolveTheme(theme);
  return (
    <AbsoluteFill style={{background: th.bg, overflow: 'hidden'}}>
      {scenes.map((sc, i) => {
        const pre = sc.in && sc.in !== 'cut' ? OUT_D : 0;
        return t >= sc.start - pre && t < sc.end ? <SceneHost key={i} sc={sc} idx={i} t={t} th={th} /> : null;
      })}
      {audio ? <Audio src={staticFile(audio)} /> : null}
    </AbsoluteFill>
  );
};

export const clarityDuration = (p: ClarityProps, fps: number) =>
  Math.max(1, Math.ceil((p.duration ?? Math.max(...p.scenes.map((s) => s.end))) * fps));

// ───────── Démo autonome (timings synthétiques, sans voix) : sert de planche de contrôle visuelle
const W = (text: string, start: number, wps = 2.6, kinds: Record<string, Word['kind']> = {}): Word[] => {
  const parts = text.split(' ');
  return parts.map((p, i) => ({text: p, start: start + i / wps, end: start + (i + 1) / wps, kind: kinds[p.replace(/[.,!?]/g, '')] || 'normal'}));
};
export const clarityDefaults: ClarityProps = {
  theme: 'green',
  scenes: [
    {type: 'title', start: 0, end: 1.6, out: 'cut', words: W('Ton focus vaut cher.', 0.1, 3, {cher: 'accent'}), symbol: '€', lead: 1},
    {type: 'dial', start: 1.6, end: 3.3, out: 'whipDown', words: W('Parce que chaque minute', 1.75, 3, {chaque: 'serif', minute: 'serif'}),
      body: 'Chaque minute dispersée est une minute que tu ne récupères pas.'},
    {type: 'focus', start: 3.3, end: 5.0, in: 'whipDown', out: 'whipLeft', words: W('Ton cerveau choisit', 3.4, 3, {choisit: 'serif'}),
      body: 'Il ne peut suivre qu’une seule chose à la fois.'},
    {type: 'cards', start: 5.0, end: 7.0, in: 'whipLeft', out: 'zoomIn', words: W('Tout le monde te sollicite', 5.1, 3),
      cards: [{name: 'Léa M.', role: 'Équipe produit', quote: 'Tu peux regarder ça vite fait ?', at: 5.6},
        {name: 'Yanis', role: 'Groupe « Projet »', quote: '3 nouveaux messages', at: 5.85},
        {name: 'Agenda', role: 'Dans 5 min', quote: 'Point rapide (encore un).', at: 6.1}]},
    {type: 'ring', start: 7.0, end: 8.3, in: 'cut', out: 'cut', words: W('minutes de vrai focus', 7.15, 3.2), from: 0, to: 25, max: 25},
    {type: 'hex', start: 8.3, end: 11.6, out: 'zoomOut', words: [], items: [
      {text: 'Idées perdues', icon: 'bulb', at: 8.4}, {text: 'Élan cassé', icon: 'rocket', at: 9.2}, {text: 'Projets en pause', icon: 'calendar', at: 10.0}]},
    {type: 'words', start: 11.6, end: 13.0, in: 'zoomOut', words: W('Ceux qui avancent', 11.7, 2.4)},
    {type: 'serif', start: 13.0, end: 14.2, words: W('ne forcent pas.', 13.05, 3)},
    {type: 'pills', start: 14.2, end: 18.6, out: 'blur', words: [], items: [
      {text: 'Une tâche', at: 14.4}, {text: 'Zéro notif', at: 14.9}, {text: 'Moins d’onglets', at: 15.4},
      {text: 'Ils protègent leurs matins', at: 16.0}, {text: 'Ils disent non', at: 16.7}, {text: 'Ils finissent avant de commencer', at: 17.4}]},
    {type: 'punch', start: 18.6, end: 22.0, in: 'blur', words: W('Le focus n’est pas un talent. C’est un choix.', 18.7, 2.6), punchAt: 6},
    {type: 'outro', start: 22.0, end: 23.5, words: [], handle: '@clarity.studio', cta: 'Abonne-toi'},
  ],
};
