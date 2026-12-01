// Style « Clarity » (famille ref09) — fond blanc, encre quasi noire, UNE couleur d'accent.
// Principes, pas copie : voir references/visual-styles/clarity-white.md
import {Easing} from 'remotion';
import '@fontsource/inter-tight/500.css';
import '@fontsource/inter-tight/600.css';
import '@fontsource/inter-tight/700.css';
import '@fontsource/instrument-serif/400-italic.css';

export type ClarityTheme = {
  bg: string; ink: string; mute: string; line: string;
  accent: string; accentDeep: string; accentSoft: string; accentLight: string; onAccent: string;
};

// Mesuré sur ref09 : fond #fefefe (78 %), vert #13b004, halo #ebf7ea.
export const DEFAULT_THEME: ClarityTheme = {
  bg: '#FDFDFC', ink: '#0F0F0F', mute: '#A3A3A3', line: '#D8D8D8',
  accent: '#16B006', accentDeep: '#0E8F00', accentSoft: '#E9F7E7', accentLight: '#5CC452', onAccent: '#FFFFFF',
};

// Variantes de marque prêtes (même grammaire, autre accent)
export const THEMES: Record<string, Partial<ClarityTheme>> = {
  green: {},
  blue: {accent: '#1F6BFF', accentDeep: '#0B4FD6', accentSoft: '#E8F0FF', accentLight: '#6E9DFF'},
  orange: {accent: '#FF6A13', accentDeep: '#D94F00', accentSoft: '#FFF0E6', accentLight: '#FF9A5C'},
  violet: {accent: '#7A3CFF', accentDeep: '#5A1FDB', accentSoft: '#F1EAFF', accentLight: '#A57CFF'},
  red: {accent: '#F0263C', accentDeep: '#C4101F', accentSoft: '#FDE9EB', accentLight: '#F7707E'},
};

export const resolveTheme = (t?: string | Partial<ClarityTheme>): ClarityTheme => {
  if (!t) return DEFAULT_THEME;
  if (typeof t === 'string') return {...DEFAULT_THEME, ...(THEMES[t] || {})};
  return {...DEFAULT_THEME, ...t};
};

export const SANS = "'Inter Tight', 'Inter', 'Helvetica Neue', Arial, sans-serif";
export const SERIF = "'Instrument Serif', 'Playfair Display', Georgia, serif";
export const TRACK = '-0.025em'; // grotesque serrée (look « keynote »)

// Courbes : entrées expo-out (arrivée douce), sorties expo-in (départ sec), drift linéaire.
export const EO = Easing.bezier(0.16, 1, 0.3, 1);
export const EI = Easing.bezier(0.7, 0, 0.84, 0);
export const EIO = Easing.bezier(0.65, 0, 0.35, 1);
export const BACK = Easing.bezier(0.34, 1.56, 0.64, 1);

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** progression 0→1 entre a et b (secondes), avec easing */
export const ramp = (t: number, a: number, b: number, ease: (x: number) => number = EO) =>
  ease(clamp01((t - a) / Math.max(1e-6, b - a)));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export type Word = {text: string; start: number; end: number; kind?: 'normal' | 'accent' | 'serif'; key?: boolean};

/** taille de police qui tient sur `lines` lignes dans maxWidth (largeur moyenne d'un caractère ≈ 0,5 em en Inter Tight 600) */
export const fitSize = (text: string, maxWidth: number, base: number, lines = 1, em = 0.5) =>
  Math.min(base, Math.floor((maxWidth * lines * 0.92) / Math.max(1, text.length * em)));

/** couleur hex → rgba */
export const rgba = (hex: string, a: number) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** pseudo-aléatoire déterministe (rendu image par image) */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
