// Éléments graphiques des promos « Le peintre de Londres » — DA de l'atelier : bordeaux, or, crème, nuit ;
// titres en Playfair Display 900 (affiche victorienne), textes d'appel en Anton (condensé, très lisible).
import React from 'react';
import {random, spring, interpolate, Easing} from 'remotion';
import '@fontsource/anton/400.css';
import '@fontsource/playfair-display/900.css';
import '@fontsource/playfair-display/900-italic.css';
import '@fontsource/playfair-display/700-italic.css';

export const FPS = 30;
export const C = {
  bordeaux: '#7a1428', bordeauxF: '#4a0b18', bordeauxC: '#a51d38', nuit: '#16112e', or: '#f2c14e', orC: '#fff1b8', orF: '#b9821a',
  creme: '#fff8ea', rouge: '#ff2d55', rougeF: '#c8002c', encre: '#1e030a', bleu: '#2b5fd9',
};
export const TITRE = '"Playfair Display", Georgia, serif';
export const AFFICHE = 'Anton, Impact, sans-serif';
const DEGRADES: Record<string, string> = {
  or: 'linear-gradient(180deg, #fffbe9 0%, #ffe28c 30%, #f4b93a 56%, #c98a1b 78%, #f8d987 100%)',
  creme: 'linear-gradient(180deg, #ffffff 0%, #fff8ea 60%, #f1e2c4 100%)',
  rouge: 'linear-gradient(180deg, #ff8a9c 0%, #ff2d55 45%, #c8002c 100%)',
  bleu: 'linear-gradient(180deg, #cfe0ff 0%, #6f9bff 45%, #2b5fd9 100%)',
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
// largeur réelle d'un texte (canvas, sans cache : les polices sont chargées avant le rendu) -> taille qui tient dans `max` px
let ctx: CanvasRenderingContext2D | null = null;
export function ajuste(texte: string, taille: number, max = 860, police = TITRE, poids = 900, italique = false) {
  ctx ??= document.createElement('canvas').getContext('2d');
  if (!ctx) return taille;
  ctx.font = `${italique ? 'italic ' : ''}${poids} 100px ${police}`;
  const w = (ctx.measureText(texte).width / 100) * taille * 1.03 + taille * 0.16;   // + contour et relief
  return w > max ? Math.floor((taille * max) / w) : taille;
}
// ressort en secondes (le temps global est en secondes partout dans les promos)
export const ressort = (dt: number, cfg: {damping?: number; stiffness?: number; mass?: number} = {}) =>
  dt <= 0 ? 0 : spring({frame: dt * FPS, fps: FPS, config: {damping: cfg.damping ?? 12, stiffness: cfg.stiffness ?? 170, mass: cfg.mass ?? 0.7}});
// sortie rapide (dernières 0,16 s de la fenêtre)
export const sortie = (t: number, a: number, d = 0.16) => clamp01((t - (a - d)) / d);

// Texte « en relief » : contour encre + extrusion bordeaux (copie du dessous) et remplissage en dégradé (copie du dessus)
export const Relief: React.FC<{
  texte: string; taille: number; police?: string; fond?: string; contour?: number; relief?: number; italique?: boolean;
  espacement?: number; poids?: number; style?: React.CSSProperties;
}> = ({texte, taille, police = TITRE, fond = 'or', contour, relief = 7, italique, espacement = 0, poids = 900, style}) => {
  const k = contour ?? Math.max(6, taille * 0.075);
  const pas = Math.max(1.5, taille * 0.011);
  const ombres = [
    ...Array.from({length: relief}, (_, i) => `0 ${((i + 1) * pas).toFixed(1)}px 0 ${C.bordeauxF}`),
    `0 ${(relief * pas + taille * 0.05).toFixed(1)}px ${(taille * 0.12).toFixed(1)}px rgba(0,0,0,0.55)`,
  ].join(',');
  const base: React.CSSProperties = {
    fontFamily: police, fontSize: taille, fontWeight: poids, lineHeight: 1.02, whiteSpace: 'pre', letterSpacing: espacement,
    fontStyle: italique ? 'italic' : 'normal', display: 'inline-block',
  };
  const rempli: React.CSSProperties = DEGRADES[fond]
    ? {backgroundImage: DEGRADES[fond], WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}
    : {color: fond};
  return (
    <span style={{position: 'relative', display: 'inline-block', ...style}}>
      <span style={{...base, color: C.encre, WebkitTextStroke: `${k}px ${C.encre}`, textShadow: ombres}}>{texte}</span>
      <span style={{...base, position: 'absolute', left: 0, top: '-0.3em', paddingTop: '0.3em', paddingBottom: '0.25em', ...rempli}}>{texte}</span>
    </span>
  );
};

// Soleil de rayons qui tourne derrière un titre (or / bordeaux), apparaît d'un coup
export const Rayons: React.FC<{t: number; de: number; a: number; x: number; y: number; r?: number}> = ({t, de, a, x, y, r = 900}) => {
  if (t < de || t > a) return null;
  const s = ressort(t - de, {damping: 14, stiffness: 120});
  const o = 1 - sortie(t, a, 0.2);
  const n = 22;
  return (
    <svg width={2 * r} height={2 * r} viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`}
      style={{position: 'absolute', left: x - r, top: y - r, opacity: 0.85 * o, transform: `scale(${s}) rotate(${(t - de) * 28}deg)`}}>
      <defs>
        <radialGradient id="rayFondu"><stop offset="0.15" stopColor="#fff" stopOpacity="1" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <mask id="rayMasque"><circle r={r} fill="url(#rayFondu)" /></mask>
      </defs>
      <g mask="url(#rayMasque)">
        {Array.from({length: n}, (_, i) => {
          const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 0.5) / n) * 2 * Math.PI;
          return <path key={i} d={`M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} L${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`}
            fill={i % 2 ? 'rgba(242,193,78,0.75)' : 'rgba(165,29,56,0.7)'} />;
        })}
      </g>
    </svg>
  );
};

// Titre qui « claque » : lettres qui tombent de très près (×3) avec rebond, décalées, légère rotation
export const Slam: React.FC<{
  t: number; de: number; a: number; lignes: string[]; temps?: number[]; y: number; x?: number; taille?: number | number[];
  rot?: number; fond?: string | string[]; police?: string; italique?: boolean; rayons?: boolean;
}> = ({t, de, a, lignes, temps, y, x = 490, taille = 200, rot = -5, fond = 'or', police = TITRE, italique, rayons}) => {
  if (t < de - 0.01 || t > a) return null;
  const out = sortie(t, a);
  const tailles = Array.isArray(taille) ? taille : lignes.map(() => taille);
  return (
    <>
      {rayons ? <Rayons t={t} de={de} a={a} x={x} y={y + (tailles[0] ?? 200) * 0.4} /> : null}
      <div style={{position: 'absolute', left: x - 560, width: 1120, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center',
        transform: `rotate(${rot}deg) scale(${1 + 0.3 * out})`, opacity: 1 - out, gap: 6}}>
        {lignes.map((l, i) => {
          const t0 = temps?.[i] ?? de + i * 0.35;
          const lettres = Array.from(l);
          const tl = ajuste(l, tailles[i] ?? 200, 880, police, 900, italique);
          const f = Array.isArray(fond) ? fond[i] ?? 'or' : fond;
          return (
            <div key={i} style={{display: 'flex', justifyContent: 'center', height: tl * 1.08}}>
              {lettres.map((ch, j) => {
                const dt = t - (t0 + j * 0.03);
                if (dt < 0) return <span key={j} style={{display: 'inline-block', width: ch === ' ' ? tl * 0.25 : undefined, opacity: 0}}>{ch === ' ' ? '' : ''}</span>;
                if (ch === ' ') return <span key={j} style={{display: 'inline-block', width: tl * 0.25}} />;
                const s = ressort(dt, {damping: 10, stiffness: 210, mass: 0.6});
                const sc = interpolate(s, [0, 1], [3.2, 1]);
                const rr = (random(`r${i}${j}${l}`) - 0.5) * 50 * (1 - Math.min(1, s));
                return (
                  <span key={j} style={{display: 'inline-block', transform: `translateY(${(1 - s) * -tl * 0.4}px) scale(${sc}) rotate(${rr}deg)`,
                    opacity: clamp01(dt * 14)}}>
                    <Relief texte={ch} taille={tl} fond={f} police={police} italique={italique} />
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );
};

// Sous-titres révélés mot à mot (karaoké) : le mot en cours passe en or et grossit
export const Karaoke: React.FC<{
  t: number; de: number; a: number; mots: [string, number][]; y: number; taille?: number; or?: string[]; x?: number; largeur?: number;
}> = ({t, de, a, mots, y, taille = 96, or = [], x = 490, largeur = 880}) => {
  if (t < de || t > a) return null;
  const out = sortie(t, a, 0.14);
  let actif = -1;
  mots.forEach(([, wt], i) => {if (t >= wt) actif = i;});
  return (
    <div style={{position: 'absolute', left: x - largeur / 2, width: largeur, top: y, display: 'flex', flexWrap: 'wrap', justifyContent: 'center',
      columnGap: taille * 0.32, rowGap: taille * 0.06, opacity: 1 - out, transform: `translateY(${out * 40}px)`}}>
      {mots.map(([m, wt], i) => {
        const dt = t - wt;
        if (dt < 0) return null;
        const s = ressort(dt, {damping: 14, stiffness: 260, mass: 0.5});
        const cle = or.includes(m.replace(/[^\p{L}\p{N}«»]/gu, ''));
        const enCours = i === actif;
        // le mot en cours passe en or et saute légèrement (sans grossir : il ne touche jamais ses voisins)
        const saut = enCours ? -10 * Math.exp(-dt / 0.18) - 3 : 0;
        return (
          <span key={i} style={{display: 'inline-block', transformOrigin: '50% 100%', transform: `translateY(${(1 - s) * 34 + saut}px) scale(${0.6 + 0.4 * s})`}}>
            <Relief texte={m} taille={taille} police={AFFICHE} poids={400} fond={enCours || cle ? 'or' : 'creme'} relief={5} espacement={1} />
          </span>
        );
      })}
    </div>
  );
};

// Étape numérotée : médaillon doré qui pivote + texte qui arrive mot à mot + trait de pinceau doré dessous
export const Etape: React.FC<{t: number; de: number; a: number; n: number; texte: string; y: number; or?: string[]}> = ({t, de, a, n, texte, y, or = []}) => {
  if (t < de || t > a) return null;
  const out = sortie(t, a);
  const s = ressort(t - de, {damping: 12, stiffness: 150});
  const mots = texte.split(' ');
  const brille = ((t - de) * 0.8) % 1.6;
  return (
    <div style={{position: 'absolute', left: 40, top: y, width: 890, display: 'flex', alignItems: 'center', gap: 24, padding: '18px 26px 26px 18px',
      opacity: 1 - out, transform: `translateX(${-out * 140}px)`}}>
      <div style={{position: 'absolute', inset: 0, borderRadius: 30, background: 'linear-gradient(180deg, rgba(30,10,40,0.92), rgba(16,8,30,0.92))',
        border: `4px solid ${C.or}`, boxShadow: '0 14px 40px rgba(0,0,0,0.55), inset 0 0 0 3px rgba(122,20,40,0.9)',
        transform: `scaleX(${Math.min(1, 0.2 + 0.8 * s)})`, transformOrigin: 'left center'}} />
      <div style={{width: 160, height: 160, flex: '0 0 160px', position: 'relative', transform: `perspective(700px) rotateY(${(1 - s) * 200}deg) scale(${0.3 + 0.7 * s})`}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff6cc 0%, #f4c14a 35%, #b77d16 75%, #7a4e08 100%)',
          boxShadow: '0 10px 0 #4a0b18, 0 16px 30px rgba(0,0,0,0.55)', border: `6px solid ${C.encre}`}} />
        <div style={{position: 'absolute', inset: 22, borderRadius: '50%', background: `radial-gradient(circle at 40% 35%, ${C.bordeauxC}, ${C.bordeauxF})`,
          border: '4px solid #ffe7a1', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
          <Relief texte={String(n)} taille={84} fond="or" relief={3} />
          <div style={{position: 'absolute', top: -40, bottom: -40, width: 40, left: -60 + brille * 160, background: 'rgba(255,255,255,0.35)', transform: 'rotate(20deg)'}} />
        </div>
      </div>
      <div style={{flex: 1, position: 'relative'}}>
        <svg width={660} height={60} style={{position: 'absolute', left: -10, bottom: -34}}>
          <path d="M8 34 C 170 18, 400 44, 650 22" stroke={C.or} strokeWidth={20} strokeLinecap="round" fill="none" opacity={0.9}
            pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - clamp01((t - de - 0.25) / 0.35)} />
        </svg>
        <div style={{display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 0, position: 'relative'}}>
          {mots.map((m, i) => {
            const dt = t - de - 0.12 - i * 0.07;
            if (dt < 0) return null;
            const sm = ressort(dt, {damping: 11, stiffness: 240, mass: 0.5});
            return <span key={i} style={{display: 'inline-block', transform: `translateX(${(1 - sm) * 90}px) scale(${0.6 + 0.4 * sm})`, opacity: clamp01(dt * 10)}}>
              <Relief texte={m} taille={76} police={AFFICHE} poids={400} fond={or.includes(m.replace(/[^\p{L}\p{N}«»]/gu, '')) ? 'or' : 'creme'} relief={5} />
            </span>;
          })}
        </div>
      </div>
    </div>
  );
};

// Ruban bordeaux à bords dorés qui se déroule depuis le centre
export const Ruban: React.FC<{t: number; de: number; a: number; texte: string; y: number; x?: number; largeur?: number; taille?: number; rot?: number}> =
  ({t, de, a, texte, y, x = 490, largeur = 820, taille = 78, rot = -3}) => {
    if (t < de || t > a) return null;
    const s = ressort(t - de, {damping: 15, stiffness: 140});
    const out = sortie(t, a);
    const h = taille * 1.75, L = largeur;
    const ondule = Math.sin((t - de) * 5) * 1.2;
    return (
      <div style={{position: 'absolute', left: x - L / 2 - 70, top: y, width: L + 140, height: h + 40,
        clipPath: `inset(0 ${50 * (1 - Math.min(1, s))}% 0 ${50 * (1 - Math.min(1, s))}%)`, opacity: 1 - out,
        transform: `rotate(${rot + ondule}deg) scale(${1 + 0.2 * out})`}}>
        <svg width={L + 140} height={h + 40} style={{position: 'absolute', left: 0, top: 0}}>
          <defs>
            <linearGradient id="rubanG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b8243f" /><stop offset="0.55" stopColor={C.bordeaux} /><stop offset="1" stopColor="#4d0a19" /></linearGradient>
          </defs>
          {/* queues d'aronde */}
          <path d={`M0 22 L80 22 L80 ${h + 22} L0 ${h + 22} L32 ${h / 2 + 22} Z`} fill="#5a0c1d" stroke={C.or} strokeWidth={4} />
          <path d={`M${L + 140} 22 L${L + 60} 22 L${L + 60} ${h + 22} L${L + 140} ${h + 22} L${L + 108} ${h / 2 + 22} Z`} fill="#5a0c1d" stroke={C.or} strokeWidth={4} />
          <rect x={60} y={8} width={L + 20} height={h} rx={6} fill="url(#rubanG)" stroke={C.encre} strokeWidth={5} />
          <rect x={72} y={18} width={L - 4} height={h - 20} rx={4} fill="none" stroke={C.or} strokeWidth={4} strokeDasharray="2 0" />
          <rect x={84} y={28} width={L - 28} height={h - 40} rx={3} fill="none" stroke="#ffe7a1" strokeOpacity={0.5} strokeWidth={2} />
        </svg>
        <div style={{position: 'absolute', left: 60, top: 8, width: L + 20, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Relief texte={texte} taille={ajuste(texte, taille, L - 40, TITRE, 900, true)} fond="creme" italique relief={3} contour={5} />
        </div>
      </div>
    );
  };

// Badge LIVE rouge qui pulse, avec ondes
export const Live: React.FC<{t: number; de: number; a: number; x: number; y: number; taille?: number; texte?: string; enLigne?: boolean}> =
  ({t, de, a, x, y, taille = 86, texte = 'LIVE', enLigne}) => {
    if (t < de || t > a) return null;
    const s = ressort(t - de, {damping: 9, stiffness: 200, mass: 0.6});
    const out = sortie(t, a);
    const pouls = 0.5 + 0.5 * Math.cos((t - de) * 2 * Math.PI * 1.4);
    const badge = (
      <div style={{position: 'relative', display: 'inline-flex', alignItems: 'center', gap: taille * 0.28, padding: `${taille * 0.12}px ${taille * 0.42}px`,
        borderRadius: 999, background: 'linear-gradient(180deg, #ff5b7a, #ff2d55 45%, #c8002c)', border: `${taille * 0.07}px solid #fff`,
        boxShadow: `0 ${taille * 0.1}px 0 #7a0019, 0 ${taille * 0.18}px ${taille * 0.4}px rgba(0,0,0,0.5)`}}>
        {[0, 0.5].map((ph) => {
          const p = ((t - de) * 1.1 + ph) % 1;
          return <div key={ph} style={{position: 'absolute', inset: -taille * 0.07, borderRadius: 999, border: `${taille * 0.06}px solid #ff2d55`,
            transform: `scale(${1 + p * 0.5}, ${1 + p * 0.9})`, opacity: (1 - p) * 0.8}} />;
        })}
        <div style={{width: taille * 0.32, height: taille * 0.32, borderRadius: '50%', background: '#fff', opacity: 0.45 + 0.55 * pouls,
          boxShadow: `0 0 ${taille * 0.3 * pouls}px #fff`}} />
        <span style={{fontFamily: AFFICHE, fontSize: taille, color: '#fff', lineHeight: 1.05, letterSpacing: 2, textShadow: '0 3px 0 #7a0019'}}>{texte}</span>
      </div>
    );
    if (enLigne) return <div style={{transform: `scale(${s * (1 + 0.04 * pouls)})`, opacity: 1 - out}}>{badge}</div>;
    return (
      <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) rotate(${-4 - 10 * (1 - s)}deg) scale(${s * (1 + 0.04 * pouls) * (1 + 0.3 * out)})`, opacity: 1 - out}}>
        {badge}
      </div>
    );
  };

// Champ de commentaire (générique, sans marque) : on tape « moi », on envoie, la bulle s'envole
export const ChampMoi: React.FC<{t: number; de: number; a: number; y: number; mot?: string}> = ({t, de, a, y, mot = 'moi'}) => {
  if (t < de || t > a) return null;
  const s = ressort(t - de, {damping: 14, stiffness: 160});
  const out = sortie(t, a);
  const lettres = Math.min(mot.length, Math.max(0, Math.floor((t - de - 0.25) / 0.11) + 1));
  const envoi = de + 0.25 + mot.length * 0.11 + 0.15;
  const dtEnv = t - envoi;
  const tape = dtEnv < 0 ? mot.slice(0, lettres) : '';
  const caret = Math.floor((t - de) * 3) % 2 === 0;
  const bulle = dtEnv >= 0 ? ressort(dtEnv, {damping: 13, stiffness: 150}) : 0;
  return (
    <div style={{position: 'absolute', left: 70, top: y, width: 840, height: 300, opacity: 1 - out, transform: `translateY(${(1 - s) * 200}px)`}}>
      {dtEnv >= 0 ? (
        <div style={{position: 'absolute', left: 30, top: 60 - bulle * 170, transform: `scale(${0.4 + 0.6 * bulle})`, transformOrigin: 'left bottom',
          background: '#fff', borderRadius: 40, padding: '18px 40px', boxShadow: '0 10px 30px rgba(0,0,0,0.45)', border: `5px solid ${C.or}`,
          fontFamily: AFFICHE, fontSize: 84, color: C.bordeaux, lineHeight: 1}}>
          {mot} <span style={{fontSize: 70}}>🙋</span>
        </div>
      ) : null}
      <div style={{position: 'absolute', left: 0, top: 170, width: 840, height: 118, borderRadius: 59, background: 'rgba(255,255,255,0.96)',
        boxShadow: '0 12px 34px rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', padding: '0 34px', gap: 20, border: `5px solid ${C.encre}`}}>
        <span style={{fontSize: 52}}>💬</span>
        <span style={{fontFamily: '"Inter", Arial, sans-serif', fontWeight: 600, fontSize: tape ? 54 : 44, color: tape ? '#111' : '#999', flex: 1, whiteSpace: 'nowrap'}}>
          {tape || (dtEnv >= 0 ? 'Ajoute un commentaire…' : '')}{dtEnv < 0 && caret ? <span style={{color: C.rouge}}>|</span> : null}
        </span>
        <div style={{width: 86, height: 86, borderRadius: '50%', background: dtEnv >= 0 && dtEnv < 0.25 ? C.or : C.rouge, display: 'flex', alignItems: 'center',
          justifyContent: 'center', transform: `scale(${dtEnv >= 0 && dtEnv < 0.2 ? 0.82 : 1})`}}>
          <svg width={46} height={46} viewBox="0 0 24 24"><path d="M3 12 L21 3 L14 21 L11 13 Z" fill="#fff" /></svg>
        </div>
      </div>
    </div>
  );
};

// Flèche dessinée au pinceau doré (tracé qui se dessine), pointe vers (x2, y2)
export const Fleche: React.FC<{t: number; de: number; a: number; x1: number; y1: number; x2: number; y2: number; courbe?: number}> =
  ({t, de, a, x1, y1, x2, y2, courbe = 0.3}) => {
    if (t < de || t > a) return null;
    const p = Easing.out(Easing.cubic)(clamp01((t - de) / 0.35));
    const out = sortie(t, a);
    const mx = (x1 + x2) / 2 - (y2 - y1) * courbe, my = (y1 + y2) / 2 + (x2 - x1) * courbe;
    const ang = Math.atan2(y2 - my, x2 - mx);
    const tete = (d: number, s: number) => `${x2 - 70 * Math.cos(ang + s * d)} ${y2 - 70 * Math.sin(ang + s * d)}`;
    const vib = Math.sin((t - de) * 14) * 6 * clamp01((t - de - 0.35) / 0.2);
    return (
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: 1 - out, transform: `translate(${vib * Math.cos(ang)}px, ${vib * Math.sin(ang)}px)`}}>
        <path d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`} stroke={C.encre} strokeWidth={34} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
        <path d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`} stroke={C.or} strokeWidth={20} fill="none" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
        {p > 0.95 ? (
          <>
            <path d={`M${tete(0.5, 1)} L${x2} ${y2} L${tete(0.5, -1)}`} stroke={C.encre} strokeWidth={34} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d={`M${tete(0.5, 1)} L${x2} ${y2} L${tete(0.5, -1)}`} stroke={C.or} strokeWidth={20} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : null}
      </svg>
    );
  };

// Chrono circulaire doré (3… 2… 1…)
export const Chrono: React.FC<{t: number; de: number; a: number; x: number; y: number; secondes: number}> = ({t, de, a, x, y, secondes}) => {
  if (t < de || t > a) return null;
  const s = ressort(t - de, {damping: 10, stiffness: 180});
  const out = sortie(t, a);
  const reste = Math.max(0, secondes - (t - de));
  const n = Math.ceil(reste);
  const frac = reste - Math.floor(reste);
  const tic = ressort(1 - frac, {damping: 8, stiffness: 300, mass: 0.4});
  const R = 120;
  return (
    <div style={{position: 'absolute', left: x - 150, top: y - 150, width: 300, height: 300, transform: `scale(${s * (1 + 0.08 * (1 - tic)) * (1 + 0.3 * out)})`, opacity: 1 - out}}>
      <svg width={300} height={300}>
        <circle cx={150} cy={150} r={R + 18} fill={C.bordeauxF} stroke={C.encre} strokeWidth={8} />
        <circle cx={150} cy={150} r={R} fill="none" stroke="#3a0812" strokeWidth={26} />
        <circle cx={150} cy={150} r={R} fill="none" stroke={n <= 1 ? C.rouge : C.or} strokeWidth={26} strokeLinecap="round"
          transform="rotate(-90 150 150)" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - reste / secondes} />
      </svg>
      <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${0.7 + 0.3 * tic})`}}>
        <Relief texte={n > 0 ? String(n) : '!'} taille={150} fond={n <= 1 ? 'rouge' : 'or'} relief={4} />
      </div>
    </div>
  );
};

// Affiche finale « Le peintre de Londres » : cadre doré à ampoules, éléments qui tombent sur les temps
export const Affiche: React.FC<{
  t: number; de: number; a: number; beat: number; surtitre?: string; titre?: string[]; sous?: string; appel?: string; bas?: string;
}> = ({t, de, a, beat, surtitre = '✦ EN DIRECT DE LONDRES ✦', titre = ['LE PEINTRE', 'DE LONDRES'], sous = 'peint ta photo de profil en direct', appel = 'ÉCRIS « MOI » DANS LE CHAT', bas = '⭐ Abonne-toi pour ne rater aucun live'}) => {
  if (t < de || t > a) return null;
  const lt = t - de;
  const s = ressort(lt, {damping: 11, stiffness: 120});
  const voile = clamp01(lt / 0.3);
  const el = (k: number) => ressort(lt - k * beat * 0.5, {damping: 10, stiffness: 200, mass: 0.6});
  const X = 60, Y = 300, Lw = 860, Lh = 1060;
  const ampoules: React.ReactNode[] = [];
  const per = 2 * (Lw + Lh), nA = 44;
  for (let i = 0; i < nA; i++) {
    let d = (i / nA) * per, ax: number, ay: number;
    if (d < Lw) {ax = d; ay = 0;} else if ((d -= Lw) < Lh) {ax = Lw; ay = d;} else if ((d -= Lh) < Lw) {ax = Lw - d; ay = Lh;} else {d -= Lw; ax = 0; ay = Lh - d;}
    const on = (i + Math.floor(lt * 10)) % 3 === 0;
    ampoules.push(<div key={i} style={{position: 'absolute', left: ax - 11, top: ay - 11, width: 22, height: 22, borderRadius: '50%',
      background: on ? '#fff7d1' : '#c79a3a', boxShadow: on ? '0 0 18px 6px rgba(255,220,120,0.85)' : 'none', border: '2px solid #5a3a06'}} />);
  }
  const pouls = 1 + 0.015 * Math.exp(-((lt % beat) / 0.1));
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 45%, rgba(20,8,24,${0.35 * voile}) 0%, rgba(8,2,10,${0.82 * voile}) 75%)`}} />
      <div style={{position: 'absolute', left: X, top: Y, width: Lw, height: Lh, transform: `scale(${(0.55 + 0.45 * s) * pouls}) rotate(${-7 * (1 - s) - 1.2}deg)`, opacity: clamp01(lt * 8)}}>
        <div style={{position: 'absolute', inset: -26, borderRadius: 26, background: 'linear-gradient(135deg, #fff0b3, #e2a93a 30%, #9a6a12 55%, #f2c860 80%, #b8842a)',
          boxShadow: '0 30px 60px rgba(0,0,0,0.7), inset 0 0 0 5px #5a3a06', border: `6px solid ${C.encre}`}} />
        <div style={{position: 'absolute', inset: 0, borderRadius: 14, background: `radial-gradient(ellipse at 50% 30%, #9c1d38 0%, ${C.bordeaux} 45%, #3a0712 100%)`,
          border: '4px solid #ffe7a1', overflow: 'hidden'}}>
          <div style={{position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.025) 0 14px, transparent 14px 28px)'}} />
        </div>
        {ampoules}
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 70, gap: 10}}>
          <div style={{transform: `scale(${el(1)})`, fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 44, color: C.or, letterSpacing: 2}}>{surtitre}</div>
          {titre.map((l, i) => <div key={i} style={{transform: `translateY(${(1 - el(2 + i)) * -120}px) scale(${0.5 + 0.5 * el(2 + i)})`, opacity: clamp01(el(2 + i) * 3)}}>
            <Relief texte={l} taille={ajuste(l, 104, 770)} fond="or" />
          </div>)}
          <svg width={600} height={40} style={{transform: `scaleX(${el(4)})`}}><path d="M10 20 H250 M350 20 H590" stroke={C.or} strokeWidth={4} /><path d="M300 6 L314 20 L300 34 L286 20 Z" fill={C.or} /></svg>
          <div style={{transform: `scale(${el(4)})`, fontFamily: TITRE, fontStyle: 'italic', fontWeight: 700, fontSize: 54, color: C.creme, textShadow: '0 4px 0 #3a0712'}}>{sous}</div>
          <div style={{marginTop: 30, marginBottom: 26}}><Live t={t} de={de + beat * 3} a={a + 1} x={0} y={0} taille={96} texte="EN LIVE" enLigne /></div>
          <div style={{transform: `scale(${el(7)}) rotate(${-2 + Math.sin(lt * 4) * 1.5}deg)`}}>
            {appel.split(/(«\s*\S+\s*»)/).map((p, i) => <Relief key={i} texte={p} taille={ajuste(appel, 78, 770, AFFICHE, 400)} police={AFFICHE} poids={400} fond={p.includes('«') ? 'or' : 'creme'} relief={5} />)}
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 60, width: 860, top: Y + Lh + 62, display: 'flex', justifyContent: 'center', transform: `translateY(${(1 - el(8)) * 160}px)`, opacity: clamp01(el(8) * 3)}}>
        <Relief texte={bas} taille={ajuste(bas, 58, 880, AFFICHE, 400)} police={AFFICHE} poids={400} fond="creme" relief={4} />
      </div>
    </>
  );
};
