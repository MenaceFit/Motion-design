// Le tableau : la photo ENTIÈRE repeinte coup de pinceau par coup de pinceau (canvas 2D).
// Principe (référence ref11) : toile beige -> grosses touches de la couleur moyenne -> touches moyennes -> fines,
// chaque touche prend la couleur de la photo à cet endroit et suit les formes ; le pinceau du peintre balaie la toile
// en zigzag (il suit vraiment la touche en cours). Vitesse de la référence : lisible en ~1 s (grosses touches dès 7 %
// du temps), puis un dernier passage, le GLACIS, révèle la vraie photo là où passe le pinceau : le tableau fini est net
// et ressemble à la personne, avec la texture des touches encore visible. L'ordre et la forme des touches dépendent du numéro du portrait
// (déterministe) ; seule la couleur vient de l'image. Effacement : grandes touches couleur papier.
import React, {useEffect, useMemo, useRef} from 'react';

export const PAPIER = '#f3ead6';
/** tableaux terminés sur CET écran (n -> image) : la galerie montre le vrai tableau peint (mémoire, 16 au plus) */
export const tableaux = new Map<number, string>();
type Touche = {x: number; y: number; a: number; l: number; w: number; couche: number; t: number};
const COUCHES = [
  {n: 46, l: [0.20, 0.34], w: [0.11, 0.15], rangs: 5},
  {n: 160, l: [0.10, 0.18], w: [0.055, 0.075], rangs: 9},
  {n: 480, l: [0.05, 0.09], w: [0.027, 0.036], rangs: 16},
  {n: 1150, l: [0.022, 0.042], w: [0.012, 0.017], rangs: 26},
  {n: 1400, l: [0.012, 0.024], w: [0.007, 0.010], rangs: 36},
];
export const PARTS = [0.09, 0.12, 0.13, 0.13, 0.10, 0.43];   // part du temps de chaque couche (gros -> fin), puis le glacis
const GLACIS = 1 - PARTS[PARTS.length - 1];                    // début du glacis (la photo apparaît sous le pinceau)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Trajet du pinceau pendant la peinture (r = 0..1) : pour chaque couche, deux balayages en zigzag (haut puis bas,
 * aller puis retour), à vitesse humaine. Les touches sont posées LÀ OÙ passe le pinceau (chaque touche apparaît
 * quand le pinceau passe au plus près d'elle) : la main et la peinture vont ensemble, sans sauts.
 */
// Le trajet est un SERPENTIN continu de 4 grands passages (peinture en ~2 s, comme le live de référence : le bras ne
// peut pas suivre chaque couche, il balaie la toile en grands gestes), alternativement de gauche à droite puis de droite
// à gauche ; la hauteur glisse d'un passage au suivant (aucun saut). Les touches apparaissent là où passe le pinceau.
const PASSAGES = [0, 0.24, 0.5, 0.75, 1];                      // limites des passages (progression 0..1)
const CENTRES = [0.28, 0.68, 0.36, 0.7, 0.45];                 // hauteur au début de chaque passage (et à la fin)
export function chemin(r: number): [number, number] {
  const x = Math.min(1, Math.max(0, r));
  let k = 0; while (k < PASSAGES.length - 2 && x > PASSAGES[k + 1]) k++;
  const w = (x - PASSAGES[k]) / (PASSAGES[k + 1] - PASSAGES[k]);
  const e = w * w * (3 - 2 * w) * 0.35 + w * 0.65;                 // ralentit à chaque demi-tour
  const u = 0.12 + 0.76 * (k % 2 === 0 ? e : 1 - e);
  const v = CENTRES[k] + (CENTRES[k + 1] - CENTRES[k]) * e + 0.16 * Math.sin(Math.PI * 2 * e);
  return [u, Math.min(0.93, Math.max(0.07, v))];
}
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
      layer.push({x, y, a: (r() - 0.5) * Math.PI, l: C.l[0] + r() * (C.l[1] - C.l[0]), w: C.w[0] + r() * (C.w[1] - C.w[0]), couche: ci, t: 0});
    }
    // chaque touche apparaît quand le pinceau passe au plus près d'elle pendant le temps de sa couche
    const a0 = PARTS.slice(0, ci).reduce((p, q) => p + q, 0), N = 200;
    const pts = Array.from({length: N + 1}, (_, k) => {const tt = a0 + PARTS[ci] * (k / N) * 0.9999; return [tt, ...chemin(tt)];});
    for (const tc of layer) {
      let best = 1e9, bt = a0;
      for (const [tt, u, v] of pts) {const d = (u - tc.x) ** 2 + (v - tc.y) ** 2; if (d < best) {best = d; bt = tt;}}
      tc.t = bt + (r() - 0.5) * PARTS[ci] / N;
    }
    layer.sort((p, q) => p.t - q.t);
    out.push(...layer);
  });
  if (cache.size > 20) cache.delete(cache.keys().next().value!);
  cache.set(seed, out);
  return out;
}
/** nombre de touches posées pour une progression 0..1 (chaque couche a sa part du temps) */
export function posees(reveal: number, seed = 1): number {
  const T = touches(seed);
  if (reveal >= 0.9999) return T.length;                 // tout (sans erreur d'arrondi des parts)
  let lo = 0, hi = T.length;                             // touches triées par instant de passage du pinceau
  while (lo < hi) {const m = (lo + hi) >> 1; if (T[m].t <= reveal) lo = m + 1; else hi = m;}
  return lo;
}
/** position (0..1) du pinceau sur la toile pour cette progression */
export function pinceauUV(reveal: number, _seed?: number): [number, number] {return chemin(reveal);}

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
  const st = useRef({cle: '', faites: 0, effacees: 0, E: null as Echantillon | null, photo: null as HTMLCanvasElement | null, brosse: null as HTMLCanvasElement | null, glace: 0, uni: 0});
  const R = 2;   // résolution interne ×2 : net même si la scène est affichée plus grande
  const T = useMemo(() => touches(seed), [seed]);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const x = cv.getContext('2d')!; const S = size * R;
    const s = st.current;
    if (s.cle !== cle || reveal < 0.0001 && s.faites > 0) {
      s.cle = cle; s.faites = 0; s.effacees = 0; s.E = source ? echantillonner(source) : null; s.glace = GLACIS; s.uni = 0;
      // la photo à la taille de la toile (couleurs à peine ravivées) : c'est elle que le glacis révèle
      s.photo = null;
      if (source) {
        const p = document.createElement('canvas'); p.width = p.height = S;
        const px = p.getContext('2d')!; px.imageSmoothingQuality = 'high'; px.filter = 'saturate(1.08) contrast(1.04)';
        px.drawImage(source, 0, 0, S, S); s.photo = p;
        const D = Math.round(S * 0.4), b = document.createElement('canvas'); b.width = b.height = D; s.brosse = b;
      }
      x.fillStyle = PAPIER; x.fillRect(0, 0, S, S);
      // grain de la toile
      const g = rng(seed);
      for (let i = 0; i < 260; i++) {x.fillStyle = `rgba(120,95,60,${0.03 + g() * 0.05})`; x.fillRect(g() * S, g() * S, 1 + g() * 3, 1 + g() * 3);}
    }
    if (!s.E) return;
    const cible = Math.min(T.length, posees(reveal, seed));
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
    // glacis : touches larges et douces de la VRAIE photo, le long du trajet du pinceau, puis un voile uniforme à la fin
    if (s.photo && s.brosse && reveal > GLACIS && erase === 0) {
      const D = s.brosse.width, b = s.brosse.getContext('2d')!;
      for (let r = s.glace; r < Math.min(1, reveal); r += 0.003) {
        const [u, v] = chemin(r), cx = u * S, cy = v * S;
        b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, D, D);
        b.drawImage(s.photo, cx - D / 2, cy - D / 2, D, D, 0, 0, D, D);
        const g = b.createRadialGradient(D / 2, D / 2, D * 0.18, D / 2, D / 2, D / 2);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        b.globalCompositeOperation = 'destination-in'; b.fillStyle = g; b.fillRect(0, 0, D, D);
        x.globalAlpha = 0.13; x.drawImage(s.brosse, cx - D / 2, cy - D / 2);
      }
      s.glace = Math.max(s.glace, Math.min(1, reveal));
      const W = 0.72 * clamp01((reveal - 0.93) / 0.07);           // voile final : la photo partout (bords compris)
      if (W > s.uni + 0.004) {x.globalAlpha = (W - s.uni) / (1 - s.uni); x.drawImage(s.photo, 0, 0, S, S); s.uni = W;}
    }
    x.globalAlpha = 1;
    if (last && onCouleur) onCouleur(last);
    if (n !== null && s.faites >= T.length && reveal >= 0.999 && erase === 0 && !tableaux.has(n)) {   // après le glacis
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
