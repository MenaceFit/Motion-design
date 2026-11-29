// Le tableau : la photo ENTIÈRE repeinte coup de pinceau par coup de pinceau (canvas 2D).
// Principe (référence ref11) : toile beige -> grosses touches de la couleur moyenne -> touches moyennes -> fines,
// chaque touche prend la couleur de la photo à cet endroit et suit les formes ; le pinceau du peintre balaie la toile
// en zigzag (il suit vraiment la touche en cours). L'ordre et la forme des touches dépendent du numéro du portrait
// (déterministe) ; seule la couleur vient de l'image. Effacement : grandes touches couleur papier.
import React, {useEffect, useMemo, useRef} from 'react';

export const PAPIER = '#f3ead6';
/** tableaux terminés sur CET écran (n -> image) : la galerie montre le vrai tableau peint (mémoire, 16 au plus) */
export const tableaux = new Map<number, string>();
type Touche = {x: number; y: number; a: number; l: number; w: number; couche: number};
const COUCHES = [
  {n: 46, l: [0.20, 0.34], w: [0.11, 0.15], rangs: 5},
  {n: 160, l: [0.10, 0.18], w: [0.055, 0.075], rangs: 9},
  {n: 480, l: [0.05, 0.09], w: [0.027, 0.036], rangs: 16},
  {n: 1150, l: [0.022, 0.042], w: [0.012, 0.017], rangs: 26},
  {n: 1400, l: [0.012, 0.024], w: [0.007, 0.010], rangs: 36},
];
export const PARTS = [0.10, 0.20, 0.24, 0.24, 0.22];   // part du temps de peinture de chaque couche (gros -> fin)

function rng(seed: number) {let s = (seed * 9301 + 49297) % 233280 || 1; return () => {s = (s * 16807) % 2147483647; return (s - 1) / 2147483646;};}
const cache = new Map<number, Touche[]>();
/** touches du portrait n : par couche, rangées en zigzag (le pinceau balaie la toile comme un vrai peintre) */
export function touches(seed: number): Touche[] {
  const c = cache.get(seed); if (c) return c;
  const r = rng(seed + 7), out: Touche[] = [];
  COUCHES.forEach((C, ci) => {
    const layer: Touche[] = [];
    for (let i = 0; i < C.n; i++) {
      const x = r(), y = r();
      layer.push({x, y, a: (r() - 0.5) * Math.PI, l: C.l[0] + r() * (C.l[1] - C.l[0]), w: C.w[0] + r() * (C.w[1] - C.w[0]), couche: ci});
    }
    layer.sort((p, q) => {
      const rp = Math.floor(p.y * C.rangs), rq = Math.floor(q.y * C.rangs);
      return rp !== rq ? rp - rq : (rp % 2 ? q.x - p.x : p.x - q.x);
    });
    out.push(...layer);
  });
  if (cache.size > 20) cache.delete(cache.keys().next().value!);
  cache.set(seed, out);
  return out;
}
/** nombre de touches posées pour une progression 0..1 (chaque couche a sa part du temps) */
export function posees(reveal: number): number {
  if (reveal >= 0.9999) return COUCHES.reduce((a, c) => a + c.n, 0);   // tout (sans erreur d'arrondi des parts)
  let acc = 0, n = 0;
  for (let i = 0; i < COUCHES.length; i++) {
    const k = Math.min(1, Math.max(0, (reveal - acc) / PARTS[i]));
    n += Math.floor(k * COUCHES[i].n);
    if (k < 1) return n;
    acc += PARTS[i];
  }
  return n;
}
/** position (0..1) du pinceau sur la toile pour cette progression */
export function pinceauUV(reveal: number, seed: number): [number, number] {
  const T = touches(seed), i = Math.min(T.length - 1, posees(reveal));
  const t = T[i], d = 0.5 * t.l;
  return [t.x + Math.cos(t.a) * d, t.y + Math.sin(t.a) * d];
}

type Echantillon = {w: number; h: number; d: Uint8ClampedArray}[];
function echantillonner(src: CanvasImageSource): Echantillon {
  return [10, 22, 48, 110, 180].map((s) => {
    const c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d', {willReadFrequently: true})!; x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, s, s);
    return {w: s, h: s, d: x.getImageData(0, 0, s, s).data};
  });
}
const couleur = (E: Echantillon, couche: number, u: number, v: number) => {
  const e = E[couche], px = Math.min(e.w - 1, Math.max(0, Math.floor(u * e.w))), py = Math.min(e.h - 1, Math.max(0, Math.floor(v * e.h)));
  const o = (py * e.w + px) * 4; return [e.d[o], e.d[o + 1], e.d[o + 2]];
};
/** angle de la touche : le long des contours de l'image (perpendiculaire au gradient), sinon l'angle tiré au sort */
function angle(E: Echantillon, t: Touche) {
  const e = E[4], f = (u: number, v: number) => {const c = couleur(E, 4, u, v); return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];};
  const h = 1.5 / e.w, gx = f(t.x + h, t.y) - f(t.x - h, t.y), gy = f(t.x, t.y + h) - f(t.x, t.y - h);
  return Math.hypot(gx, gy) > 18 ? Math.atan2(gy, gx) + Math.PI / 2 : t.a;
}

export const Peinture: React.FC<{source: CanvasImageSource | null; cle: string; seed: number; reveal: number; erase: number; size: number; onCouleur?: (c: string) => void; n?: number | null}> =
  ({source, cle, seed, reveal, erase, size, onCouleur, n = null}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const st = useRef({cle: '', faites: 0, effacees: 0, E: null as Echantillon | null});
  const R = 2;   // résolution interne ×2 : net même si la scène est affichée plus grande
  const T = useMemo(() => touches(seed), [seed]);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const x = cv.getContext('2d')!; const S = size * R;
    const s = st.current;
    if (s.cle !== cle || reveal < 0.0001 && s.faites > 0) {
      s.cle = cle; s.faites = 0; s.effacees = 0; s.E = source ? echantillonner(source) : null;
      x.fillStyle = PAPIER; x.fillRect(0, 0, S, S);
      // grain de la toile
      const g = rng(seed);
      for (let i = 0; i < 260; i++) {x.fillStyle = `rgba(120,95,60,${0.03 + g() * 0.05})`; x.fillRect(g() * S, g() * S, 1 + g() * 3, 1 + g() * 3);}
    }
    if (!s.E) return;
    const cible = Math.min(T.length, posees(reveal));
    x.lineCap = 'round';
    let last = '';
    for (; s.faites < cible; s.faites++) {
      const t = T[s.faites], a = angle(s.E, t);
      const [r, g, b] = couleur(s.E, t.couche, t.x, t.y);
      const j = (s.faites * 37 % 17) - 8;            // légère variation de teinte : on voit chaque touche
      const col = `rgb(${Math.max(0, Math.min(255, r + j))},${Math.max(0, Math.min(255, g + j))},${Math.max(0, Math.min(255, b + j * 0.6))})`;
      const dx = Math.cos(a) * t.l * S / 2, dy = Math.sin(a) * t.l * S / 2, cx = t.x * S, cy = t.y * S;
      x.strokeStyle = col; x.lineWidth = t.w * S; x.globalAlpha = t.couche === 0 ? 0.92 : 0.96;
      x.beginPath(); x.moveTo(cx - dx, cy - dy); x.quadraticCurveTo(cx + dy * 0.12, cy - dx * 0.12, cx + dx, cy + dy); x.stroke();
      // reflet de la touche (relief de la peinture)
      x.globalAlpha = 0.16; x.strokeStyle = '#fff'; x.lineWidth = t.w * S * 0.28;
      x.beginPath(); x.moveTo(cx - dx * 0.8 - dy * 0.18, cy - dy * 0.8 + dx * 0.18); x.lineTo(cx + dx * 0.6 - dy * 0.18, cy + dy * 0.6 + dx * 0.18); x.stroke();
      last = col;
    }
    x.globalAlpha = 1;
    if (last && onCouleur) onCouleur(last);
    if (n !== null && s.faites >= T.length && erase === 0 && !tableaux.has(n)) {
      try {
        const v = document.createElement('canvas'); v.width = v.height = 232;
        v.getContext('2d')!.drawImage(cv, 0, 0, 232, 232);
        tableaux.set(n, v.toDataURL('image/jpeg', 0.85));
        while (tableaux.size > 16) tableaux.delete(tableaux.keys().next().value!);
      } catch {/* rien : la galerie garde la vignette du serveur */}
    }
    // effacement : grandes touches couleur papier
    if (erase > 0) {
      const n = Math.floor(erase * 70);
      const g = rng(seed + 99);
      for (let i = 0; i < n; i++) {
        const cx = g() * S, cy = g() * S, a = (g() - 0.5) * 0.8, l = S * (0.35 + g() * 0.3);
        if (i < s.effacees) continue;
        x.strokeStyle = PAPIER; x.lineWidth = S * 0.16;
        x.beginPath(); x.moveTo(cx - Math.cos(a) * l / 2, cy - Math.sin(a) * l / 2); x.lineTo(cx + Math.cos(a) * l / 2, cy + Math.sin(a) * l / 2); x.stroke();
      }
      s.effacees = Math.max(s.effacees, n);
      if (erase >= 0.999) {x.fillStyle = PAPIER; x.fillRect(0, 0, S, S);}
    }
  });
  return <canvas ref={ref} data-testid="peinture" width={size * R} height={size * R} style={{width: size, height: size, display: 'block'}} />;
};
