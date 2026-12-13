// Décor de Londres, de nuit, en illustration vectorielle originale (aucun élément repris d'une autre vidéo) :
// ciel étoilé, lune, nuages, Big Ben qui donne l'HEURE RÉELLE, Parlement, grande roue qui tourne, pont avec bus et taxi,
// Tamise qui scintille, péniche, oiseaux, guirlande lumineuse. Les animations en boucle sont en CSS (londres.css).
import React, {useMemo} from 'react';

const W = 1080, H = 1920;
export type SceneId = 'nuit' | 'coucher' | 'neige';
/** les scènes du live : on passe à la suivante à chaque objectif de likes atteint */
export const SCENES: {id: SceneId; nom: string; court: string; icone: string}[] = [
  {id: 'nuit', nom: 'Londres la nuit', court: 'LA NUIT', icone: '🌙'},
  {id: 'coucher', nom: 'Coucher de soleil sur Tower Bridge', court: 'TOWER BRIDGE', icone: '🌇'},
  {id: 'neige', nom: 'Londres sous la neige', court: 'LA NEIGE', icone: '❄️'},
];
const PAL = {
  nuit: {stops: [0, 0.45, 0.62, 0.7], ciel: ['#0b0d36', '#272163', '#4a3586', '#8a5c9e'], ville: '#2a2157', eau: ['#24316a', '#141b44'], sol: ['#6e4f73', '#3a2a4a'], nuage: ['#5a4a9a', '#6a58ad'], etoiles: 1,
    ampoules: ['#ffd77a', '#ff8fc8', '#8fd3ff', '#9dff9a'], reflets: ['#f2c14e', '#7f9cff']},
  coucher: {stops: [0, 0.22, 0.4, 0.55], ciel: ['#3b2a6e', '#b2527f', '#ff7f5c', '#ffc46b'], ville: '#4a2a5e', eau: ['#f08a5d', '#5b2a63'], sol: ['#8a5a6e', '#4a2f4a'], nuage: ['#ff9d8a', '#ffc39a'], etoiles: 0.18,
    ampoules: ['#ffe0a0', '#ffb36b', '#ffd77a', '#fff1c9'], reflets: ['#ffe08a', '#ffb36b']},
  neige: {stops: [0, 0.4, 0.6, 0.72], ciel: ['#07122e', '#14295a', '#26457e', '#4d6aa3'], ville: '#1b2c55', eau: ['#1d3566', '#0f1d3d'], sol: ['#d9e3f2', '#9fb0cc'], nuage: ['#8fa3c8', '#a9bbdc'], etoiles: 0.8,
    ampoules: ['#ff4b4b', '#3fd17a', '#ffd34d', '#ffffff'], reflets: ['#cfe0ff', '#ffd34d']},
} as const;
// pseudo-aléatoire déterministe : le décor est identique à chaque ouverture
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Fluidité : ce qui scintille ou glisse en continu (étoiles, nuages, neige) est dans des CALQUES à part, animés en opacité
// ou en translation : le GPU les compose sans rien redessiner. Le reste du décor est groupé (une animation par groupe
// au lieu d'une par élément) : ~40 animations au lieu de ~330, le navigateur ne recalcule presque plus de styles.
const calque: React.CSSProperties = {position: 'absolute', left: 0, top: 0, overflow: 'visible'};
const Etoiles: React.FC<{o?: number}> = ({o = 1}) => {
  const stars = useMemo(() => {const r = rng(42); return Array.from({length: 70}, () => ({x: r() * W, y: r() * 980, s: 1.2 + r() * 2.2, d: r() * 4}));}, []);
  return (
    <div style={{...calque, width: W, height: 980, opacity: o}}>
      {[0, 1, 2, 3, 4].map((g) => (
        <svg key={g} className="ldn-star" width={W} height={980} viewBox={`0 0 ${W} 980`}
          style={{...calque, willChange: 'opacity', animationDuration: `${2.4 + g * 0.7}s`, animationDelay: `${-g * 0.8}s`}}>
          {stars.map((s, i) => (i % 5 === g ? <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff" /> : null))}
        </svg>
      ))}
    </div>
  );
};

const Nuage: React.FC<{y: number; s: number; dur: number; delay: number; o: number; c?: readonly string[]}> = ({y, s, dur, delay, o, c = ['#5a4a9a', '#6a58ad']}) => (
  <svg className="ldn-cloud" width={262 * s} height={100 * s} viewBox="0 -24 262 100"
    style={{...calque, top: y - 24 * s, willChange: 'transform', animationDuration: `${dur}s`, animationDelay: `${-delay}s`}}>
    <g opacity={o}>
      <ellipse cx={120} cy={40} rx={120} ry={34} fill={c[0]} />
      <ellipse cx={70} cy={28} rx={60} ry={34} fill={c[1]} />
      <ellipse cx={150} cy={18} rx={70} ry={40} fill={c[1]} />
      <ellipse cx={200} cy={38} rx={60} ry={26} fill={c[0]} />
    </g>
  </svg>
);

/** Big Ben (Elizabeth Tower), cadran à l'heure réelle. */
const BigBen: React.FC<{now: Date}> = ({now}) => {
  const cx = 160, cy = 425, R = 86;
  const h = now.getHours() % 12, m = now.getMinutes(), s = now.getSeconds();
  const aH = (h + m / 60) * 30, aM = (m + s / 60) * 6;
  const hand = (a: number, len: number, w: number, col: string) => (
    <line x1={cx} y1={cy} x2={cx + Math.sin((a * Math.PI) / 180) * len} y2={cy - Math.cos((a * Math.PI) / 180) * len} stroke={col} strokeWidth={w} strokeLinecap="round" />
  );
  const bands = Array.from({length: 11}, (_, i) => 540 + i * 60);
  return (
    <g>
      {/* halo doré autour de la tour */}
      <ellipse cx={cx} cy={520} rx={250} ry={520} fill="url(#ldn-towerglow)" />
      {/* fût */}
      <rect x={70} y={520} width={180} height={700} fill="url(#ldn-stone)" />
      {Array.from({length: 9}, (_, i) => <line key={i} x1={70 + i * 22.5} y1={520} x2={70 + i * 22.5} y2={1220} stroke="#8a5a22" strokeWidth={i % 2 ? 1.5 : 3} opacity={0.55} />)}
      {bands.map((y) => <rect key={y} x={66} y={y} width={188} height={7} fill="#f2c14e" opacity={0.75} />)}
      {[0, 1, 2, 3].map((g) => <g key={`w${g}`} className="ldn-win" style={{animationDelay: `${-g * 2.3}s`}}>
        {bands.flatMap((y, i) => [96, 151, 206].map((x, j) => ((i * 3 + j) % 4 === g ? <rect key={`${x}-${y}`} x={x} y={y + 18} width={16} height={30} rx={8} fill="#ffd77a" opacity={0.9} /> : null)))}
      </g>)}
      {/* étage de l'horloge */}
      <rect x={50} y={330} width={220} height={192} fill="url(#ldn-stone)" stroke="#f2c14e" strokeWidth={4} />
      {[54, 250].map((x) => <rect key={x} x={x} y={286} width={16} height={60} fill="#e0a948" stroke="#f2c14e" strokeWidth={2} />)}
      {[54, 250].map((x) => <polygon key={x} points={`${x},286 ${x + 8},256 ${x + 16},286`} fill="#f2c14e" />)}
      <circle cx={cx} cy={cy} r={R + 22} fill="url(#ldn-clockglow)" />
      <circle cx={cx} cy={cy} r={R + 8} fill="#3b2a14" />
      <circle cx={cx} cy={cy} r={R} fill="#fff4d2" />
      <circle cx={cx} cy={cy} r={R - 14} fill="none" stroke="#c9a25a" strokeWidth={2} />
      {Array.from({length: 12}, (_, i) => {const a = (i * 30 * Math.PI) / 180;
        return <line key={i} x1={cx + Math.sin(a) * (R - 6)} y1={cy - Math.cos(a) * (R - 6)} x2={cx + Math.sin(a) * (R - (i % 3 ? 16 : 22))} y2={cy - Math.cos(a) * (R - (i % 3 ? 16 : 22))} stroke="#3b2a14" strokeWidth={i % 3 ? 3 : 6} />;})}
      <g data-testid="bigben-aiguilles">{hand(aH, 48, 8, '#22180c')}{hand(aM, 72, 5, '#22180c')}</g>
      <circle cx={cx} cy={cy} r={7} fill="#c9a25a" />
      {/* beffroi */}
      <rect x={62} y={226} width={196} height={106} fill="#d39a3f" stroke="#f2c14e" strokeWidth={3} />
      {[86, 138, 190].map((x) => <path key={x} d={`M${x} 320 V258 Q${x + 22} 232 ${x + 44} 258 V320 Z`} fill="#ffcf6e" className="ldn-glow" />)}
      {/* toit et flèche */}
      <polygon points="66,228 254,228 196,86 124,86" fill="#2f3a55" stroke="#f2c14e" strokeWidth={3} />
      {[100, 130, 160, 190, 220].map((x, i) => <line key={x} x1={x} y1={228} x2={124 + i * 18} y2={86} stroke="#f2c14e" strokeWidth={2} opacity={0.8} />)}
      <rect x={130} y={58} width={60} height={30} fill="#2f3a55" stroke="#f2c14e" strokeWidth={2} />
      <polygon points="136,58 184,58 160,8" fill="#2f3a55" stroke="#f2c14e" strokeWidth={2} />
      <line x1={160} y1={8} x2={160} y2={-30} stroke="#f2c14e" strokeWidth={4} />
      <circle cx={160} cy={-30} r={5} fill="#ffe27a" />
    </g>
  );
};

/** Palais de Westminster (silhouette basse derrière le peintre). */
const Parlement: React.FC = () => {
  const bays = Array.from({length: 16}, (_, i) => 250 + i * 38);
  return (
    <g>
      <rect x={230} y={1040} width={640} height={150} fill="#b9823a" />
      <rect x={230} y={1032} width={640} height={10} fill="#f2c14e" opacity={0.6} />
      {bays.map((x, i) => <polygon key={x} points={`${x - 8},1032 ${x},${1006 - (i % 4 === 0 ? 26 : 0)} ${x + 8},1032`} fill="#d39a3f" />)}
      {[0, 1, 2, 3].map((g) => <g key={`w${g}`} className="ldn-win" style={{animationDelay: `${-g * 2.6}s`}}>
        {bays.map((x, i) => (i % 4 === g ? <React.Fragment key={x}>
          <rect x={x - 6} y={1060} width={12} height={22} rx={6} fill="#ffd77a" opacity={0.85} />
          <rect x={x - 6} y={1100} width={12} height={22} rx={6} fill="#ffd77a" opacity={0.7} />
        </React.Fragment> : null))}
      </g>)}
      <rect x={660} y={940} width={70} height={250} fill="#c58f45" />
      <polygon points="660,940 695,880 730,940" fill="#2f3a55" stroke="#f2c14e" strokeWidth={2} />
    </g>
  );
};

/** Grande roue (London Eye) qui tourne lentement. */
const GrandeRoue: React.FC = () => {
  const cx = 960, cy = 860, R = 250;
  return (
    <g opacity={0.95}>
      <line x1={cx} y1={cy} x2={cx - 110} y2={1170} stroke="#aab8e8" strokeWidth={10} />
      <line x1={cx} y1={cy} x2={cx + 110} y2={1170} stroke="#aab8e8" strokeWidth={10} />
      <g className="ldn-eye">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#dbe6ff" strokeWidth={6} />
        <circle cx={cx} cy={cy} r={R - 16} fill="none" stroke="#9fb3ea" strokeWidth={3} />
        {Array.from({length: 24}, (_, i) => {const a = (i / 24) * Math.PI * 2;
          return <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * (R - 16)} y2={cy + Math.sin(a) * (R - 16)} stroke="#9fb3ea" strokeWidth={1.5} opacity={0.7} />;})}
        {Array.from({length: 32}, (_, i) => {const a = (i / 32) * Math.PI * 2;
          return <ellipse key={i} cx={cx + Math.cos(a) * (R + 6)} cy={cy + Math.sin(a) * (R + 6)} rx={11} ry={8} fill={i % 4 ? '#9fd8ff' : '#ff8fc8'} />;})}
        <circle cx={cx} cy={cy} r={18} fill="#dbe6ff" />
      </g>
    </g>
  );
};

const Bus: React.FC = () => (
  <g className="ldn-bus">
    <g transform="translate(0 1046)">
      <rect x={0} y={0} width={210} height={108} rx={14} fill="#d6262e" />
      <rect x={0} y={50} width={210} height={6} fill="#f2c14e" />
      {[14, 58, 102, 146].map((x) => <rect key={x} x={x} y={12} width={36} height={28} rx={5} fill="#ffe29a" />)}
      {[14, 58, 102, 146].map((x) => <rect key={x} x={x} y={64} width={36} height={26} rx={5} fill="#ffe29a" opacity={0.9} />)}
      <rect x={186} y={62} width={20} height={38} rx={4} fill="#3a2b4f" />
      <circle cx={46} cy={110} r={16} fill="#1b1730" /><circle cx={168} cy={110} r={16} fill="#1b1730" />
      <circle cx={46} cy={110} r={6} fill="#8d8aa8" /><circle cx={168} cy={110} r={6} fill="#8d8aa8" />
      <circle cx={210} cy={92} r={6} fill="#fff3b0" />
    </g>
  </g>
);
const Taxi: React.FC = () => (
  <g className="ldn-cab">
    <g transform="translate(0 1104)">
      <path d="M0 40 Q4 14 34 10 L60 0 H110 L136 14 Q160 18 164 40 V54 H0 Z" fill="#1d1b2a" />
      <rect x={66} y={6} width={18} height={14} rx={3} fill="#ffe29a" /><rect x={88} y={6} width={20} height={14} rx={3} fill="#ffe29a" />
      <rect x={70} y={-6} width={22} height={7} rx={2} fill="#ffcf3f" />
      <circle cx={34} cy={56} r={11} fill="#0d0c16" /><circle cx={130} cy={56} r={11} fill="#0d0c16" />
      <circle cx={0} cy={42} r={5} fill="#fff3b0" />
    </g>
  </g>
);

const Pont: React.FC = () => {
  const lamps = Array.from({length: 9}, (_, i) => 40 + i * 128);
  return (
    <g>
      <rect x={0} y={1160} width={W} height={26} fill="#3a4a6b" />
      <rect x={0} y={1150} width={W} height={12} fill="#55658c" />
      {Array.from({length: 7}, (_, i) => <path key={i} d={`M${i * 170 - 30} 1186 Q${i * 170 + 55} 1250 ${i * 170 + 140} 1186 Z`} fill="#26324f" />)}
      {lamps.map((x, i) => <g key={x}>
        <rect x={x - 3} y={1100} width={6} height={52} fill="#2a2f45" />
        <circle className="ldn-glow" cx={x} cy={1098} r={30} fill="url(#ldn-lamp)" style={{animationDelay: `${-i * 0.7}s`}} />
        <circle cx={x} cy={1098} r={8} fill="#ffe7a8" />
      </g>)}
    </g>
  );
};

const Tamise: React.FC<{reflets: readonly string[]}> = ({reflets}) => {
  const lines = useMemo(() => {const r = rng(7); return Array.from({length: 26}, () => ({x: r() * W, y: 1196 + r() * 90, w: 30 + r() * 90, c: r() < 0.5 ? 0 : 1, d: r() * 3}));}, []);
  return (
    <g>
      <rect x={0} y={1186} width={W} height={120} fill="url(#ldn-water)" />
      {[0, 1, 2, 3].map((g) => <g key={g} className="ldn-shim" style={{animationDelay: `${-g * 0.9}s`}}>
        {lines.map((l, i) => (i % 4 === g ? <rect key={i} x={l.x} y={l.y} width={l.w} height={3} rx={1.5} fill={reflets[l.c]} /> : null))}
      </g>)}
      <g className="ldn-boat"><g transform="translate(0 1252)">
        <path d="M0 18 H130 L112 36 H16 Z" fill="#2b2a44" /><rect x={30} y={2} width={64} height={16} rx={4} fill="#3d3a5c" />
        {[36, 54, 72].map((x) => <rect key={x} x={x} y={6} width={12} height={8} rx={2} fill="#ffd77a" />)}
      </g></g>
    </g>
  );
};

/** Terrasse au premier plan : balustrade, dallage, guirlande lumineuse. */
const Terrasse: React.FC<{ampoules: readonly string[]; neige?: boolean}> = ({ampoules, neige}) => {
  const bulbs = Array.from({length: 17}, (_, i) => i * 68 + 10);
  const sag = (x: number) => 1236 + 36 * Math.sin((x / W) * Math.PI);
  return (
    <g>
      <rect x={0} y={1300} width={W} height={H - 1300} fill="url(#ldn-floor)" />
      {Array.from({length: 14}, (_, i) => <line key={i} x1={540 + (i - 7) * 40} y1={1330} x2={540 + (i - 7) * 260} y2={H} stroke="#8f6a86" strokeWidth={2} opacity={0.35} />)}
      {Array.from({length: 10}, (_, i) => <line key={`h${i}`} x1={0} y1={1360 + i * i * 7 + i * 30} x2={W} y2={1360 + i * i * 7 + i * 30} stroke="#8f6a86" strokeWidth={2} opacity={0.3} />)}
      <rect x={0} y={1286} width={W} height={18} fill="#c9a6b8" />
      {Array.from({length: 28}, (_, i) => <rect key={i} x={i * 40 + 6} y={1304} width={22} height={40} rx={9} fill="#b590a6" />)}
      <rect x={0} y={1340} width={W} height={10} fill="#a8839c" />
      {neige && <path d={`M0 1290 ${Array.from({length: 28}, (_, i) => `Q${i * 40 + 20} ${1272 + (i % 3) * 3} ${i * 40 + 40} 1290`).join(' ')} L${W} 1298 L0 1298 Z`} fill="#f4f8ff" />}
      <path d={`M0 ${sag(0)} ${bulbs.map((x) => `L${x} ${sag(x)}`).join(' ')} L${W} ${sag(W)}`} stroke="#1c1830" strokeWidth={3} fill="none" />
      {[0, 1, 2, 3].map((g) => <g key={g} className="ldn-bulb" style={{animationDelay: `${-g * 0.6}s`}}>
        {bulbs.map((x, i) => (i % 4 === g ? <circle key={x} cx={x} cy={sag(x) + 9} r={8} fill={ampoules[i % 4]} /> : null))}
      </g>)}
    </g>
  );
};

const Oiseaux: React.FC = () => (
  <g className="ldn-birds">
    {[[0, 0], [34, 12], [60, -8], [18, 26], [80, 18]].map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y})`}><path className="ldn-flap" d="M0 0 Q8 -8 16 0 Q24 -8 32 0" stroke="#1b1638" strokeWidth={3} fill="none" style={{animationDelay: `${-i * 0.11}s`}} /></g>
    ))}
  </g>
);

/** Tower Bridge (silhouette originale) : deux tours gothiques, passerelle haute, chaînes de suspension. */
const TowerBridge: React.FC = () => {
  const tour = (x: number) => (
    <g key={x}>
      <rect x={x - 46} y={820} width={92} height={340} fill="#5b3a5e" />
      <rect x={x - 46} y={820} width={92} height={340} fill="url(#ldn-pierre-couchant)" opacity={0.55} />
      <polygon points={`${x - 52},822 ${x},740 ${x + 52},822`} fill="#3e2847" />
      {[-34, 34].map((d) => <g key={d}><rect x={x + d - 8} y={760} width={16} height={64} fill="#4a2f52" /><polygon points={`${x + d - 10},762 ${x + d},726 ${x + d + 10},762`} fill="#3e2847" /></g>)}
      {[870, 950, 1030].map((y) => <rect key={y} className="ldn-win" x={x - 10} y={y} width={20} height={34} rx={10} fill="#ffd58a" opacity={0.9} />)}
    </g>
  );
  return (
    <g data-testid="tower-bridge">
      <rect x={560} y={850} width={420} height={22} fill="#5d79b8" />
      <rect x={560} y={876} width={420} height={10} fill="#4a5f96" />
      <path d="M390 1120 Q520 880 610 850" stroke="#5d79b8" strokeWidth={12} fill="none" />
      <path d="M930 850 Q1010 900 1090 1120" stroke="#5d79b8" strokeWidth={12} fill="none" />
      {Array.from({length: 7}, (_, i) => <line key={i} x1={420 + i * 26} y1={1080 - i * 34} x2={420 + i * 26} y2={1150} stroke="#5d79b8" strokeWidth={3} opacity={0.7} />)}
      {tour(610)}{tour(930)}
      <rect x={560} y={1120} width={420} height={24} fill="#4a3a5e" />
    </g>
  );
};
/** soleil couchant et sa traînée dorée sur l'eau */
const Soleil: React.FC = () => (
  <g>
    <circle cx={770} cy={700} r={330} fill="url(#ldn-soleil-halo)" />
    <circle className="ldn-glow" cx={770} cy={700} r={112} fill="#ffd27a" />
    <circle cx={770} cy={700} r={94} fill="#fff0c2" />
    {[0, 1, 2, 3, 4].map((i) => <rect key={i} className="ldn-shim" x={700 - i * 18} y={1200 + i * 16} width={140 + i * 36} height={5} rx={2.5} fill="#ffe08a" opacity={0.8} style={{animationDelay: `${-i * 0.4}s`}} />)}
  </g>
);
/** neige qui tombe (CSS) + sapin de Noël illuminé */
const Neige: React.FC = () => {
  // Qualité du live : peu de flocons, plus gros et plus lents (comme la référence). Une neige fine et dense partout
  // oblige l'encodeur vidéo à tout ré-encoder à chaque image : il baisse alors la netteté de TOUTE l'image.
  const f = useMemo(() => {const r = rng(99); return Array.from({length: 44}, () => ({x: r() * W, y: r() * 1960, s: 3 + r() * 3.5, o: 0.6 + r() * 0.4}));}, []);
  // calque k : flocons d'autant plus gros qu'ils tombent vite (parallaxe)
  return (
    <div data-testid="neige" style={{...calque, width: W, height: H, overflow: 'hidden', pointerEvents: 'none'}}>
      {[0, 1].map((k) => (
        <svg key={k} className="ldn-snow" width={W} height={3920} viewBox={`0 0 ${W} 3920`}
          style={{...calque, top: -1960, willChange: 'transform', animationDuration: `${24 - k * 6}s`, animationDelay: `${-k * 4.1}s`}}>
          {f.map((p, i) => (i % 2 === k ? [0, 1960].map((dy) => <circle key={`${i}-${dy}`} cx={p.x} cy={p.y + dy} r={p.s * (0.85 + k * 0.25)} fill="#fff" opacity={p.o} />) : null))}
        </svg>
      ))}
    </div>
  );
};
const Sapin: React.FC = () => {
  const lights = Array.from({length: 22}, (_, i) => ({x: 1012 + Math.sin(i * 1.7) * (14 + i * 3.2), y: 980 + i * 13}));
  return (
    <g data-testid="sapin">
      <rect x={1004} y={1248} width={22} height={40} fill="#5b3a22" />
      {[[980, 1250, 1048, 1250, 1014, 1110], [986, 1150, 1042, 1150, 1014, 1040], [992, 1070, 1036, 1070, 1014, 970]].map((p, i) =>
        <polygon key={i} points={`${p[0] - 30},${p[1]} ${p[2] + 30},${p[3]} ${p[4]},${p[5]}`} fill={['#1f6b46', '#237a50', '#2a8a5a'][i]} />)}
      {[0, 1, 2, 3].map((g) => <g key={g} className="ldn-bulb" style={{animationDelay: `${-g * 0.6}s`}}>
        {lights.map((l, i) => (i % 4 === g ? <circle key={i} cx={l.x} cy={l.y} r={5} fill={['#ff4b4b', '#ffd34d', '#ffffff', '#3fb4ff'][i % 4]} /> : null))}
      </g>)}
      <polygon className="ldn-glow" points="1014,946 1020,962 1036,962 1023,972 1028,988 1014,978 1000,988 1005,972 992,962 1008,962" fill="#ffe27a" />
    </g>
  );
};
/** brume qui glisse sur la Tamise (la nuit) */
const Brume: React.FC = () => (
  <g opacity={0.35}>
    {[0, 1, 2].map((i) => <ellipse key={i} className="ldn-cloud" cx={200 + i * 380} cy={1180 + i * 14} rx={360} ry={26} fill="#b9a8e8" style={{animationDuration: `${90 + i * 40}s`, animationDelay: `${-i * 30}s`}} />)}
  </g>
);

// Décor : tout bouge en CSS (nuages, eau, étoiles, voitures…) ; React ne le recalcule que si l'heure (1 fois/s) ou la scène change.
// (sinon des centaines d'éléments SVG seraient comparés à chaque image : c'est le poste le plus lourd de la scène)
export const Decor = React.memo(DecorBrut, (a, b) => a.scene === b.scene && a.now.getTime() === b.now.getTime());
function DecorBrut({now, scene = 'nuit'}: {now: Date; scene?: SceneId}) {
  const P = PAL[scene];
  return (
  <div className="ldn" data-testid="decor-londres" style={{position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden'}}>
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={calque}>
    <defs>
      <linearGradient id="ldn-sky" x1="0" y1="0" x2="0" y2="1">
        {P.ciel.map((c, i) => <stop key={i} offset={P.stops[i]} stopColor={c} />)}
      </linearGradient>
      <radialGradient id="ldn-soleil-halo"><stop offset="0" stopColor="#ffd27a" stopOpacity="0.85" /><stop offset="0.5" stopColor="#ff9a6a" stopOpacity="0.35" /><stop offset="1" stopColor="#ff9a6a" stopOpacity="0" /></radialGradient>
      <linearGradient id="ldn-pierre-couchant" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffb36b" /><stop offset="1" stopColor="#5b3a5e" /></linearGradient>
      <radialGradient id="ldn-moon"><stop offset="0" stopColor="#fff6d8" stopOpacity="0.9" /><stop offset="1" stopColor="#fff6d8" stopOpacity="0" /></radialGradient>
      <radialGradient id="ldn-lamp"><stop offset="0" stopColor="#ffd77a" stopOpacity="0.9" /><stop offset="1" stopColor="#ffd77a" stopOpacity="0" /></radialGradient>
      <radialGradient id="ldn-clockglow"><stop offset="0.6" stopColor="#fff1b8" stopOpacity="0.85" /><stop offset="1" stopColor="#fff1b8" stopOpacity="0" /></radialGradient>
      <radialGradient id="ldn-towerglow"><stop offset="0" stopColor="#ffcf6e" stopOpacity="0.28" /><stop offset="1" stopColor="#ffcf6e" stopOpacity="0" /></radialGradient>
      <linearGradient id="ldn-stone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b9822f" /><stop offset="0.45" stopColor="#e9b456" /><stop offset="1" stopColor="#a8722a" /></linearGradient>
      <linearGradient id="ldn-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.eau[0]} /><stop offset="1" stopColor={P.eau[1]} /></linearGradient>
      <linearGradient id="ldn-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.sol[0]} /><stop offset="1" stopColor={P.sol[1]} /></linearGradient>
    </defs>
    <rect width={W} height={H} fill="url(#ldn-sky)" />
  </svg>
  <Etoiles o={P.etoiles} />
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={calque}>
    {scene !== 'coucher' && <>
      <g className="ldn-shoot"><line x1={900} y1={120} x2={960} y2={90} stroke="#fff" strokeWidth={3} strokeLinecap="round" /></g>
      <circle cx={930} cy={150} r={120} fill="url(#ldn-moon)" />
      <circle cx={930} cy={150} r={46} fill="#fff3cf" /><circle cx={950} cy={136} r={44} fill={P.ciel[0]} opacity={0.92} />
    </>}
    {scene === 'coucher' && <Soleil />}
  </svg>
  <Nuage y={180} s={1.2} dur={160} delay={20} o={0.55} c={P.nuage} />
  <Nuage y={520} s={0.9} dur={190} delay={110} o={0.45} c={P.nuage} />
  <Nuage y={760} s={1.5} dur={220} delay={60} o={0.35} c={P.nuage} />
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={calque}>
    {scene !== 'neige' && <Oiseaux />}
    {/* ville lointaine */}
    <path d="M0 1010 L40 1010 L40 960 L90 960 L90 990 L150 990 L150 930 L190 930 L190 1000 L260 1000 L260 950 L330 950 L330 985 L420 985 L420 940 L470 940 L470 995 L560 995 L560 955 L640 955 L640 1000 L760 1000 L760 945 L830 945 L830 990 L1080 990 L1080 1190 L0 1190 Z" fill={P.ville} />
    {scene === 'coucher' ? <TowerBridge /> : <GrandeRoue />}
    <Parlement />
    {scene === 'neige' && <g fill="#f4f8ff">
      <rect x={228} y={1024} width={644} height={12} rx={6} /><path d="M656 942 Q695 870 734 942 Z" opacity={0.9} />
      <path d="M62 230 Q160 210 258 230 L254 238 Q160 222 66 238 Z" />
    </g>}
    <g transform="translate(-46 0)"><BigBen now={now} /></g>
    <Taxi />
    <Bus />
    <Pont />
    <Tamise reflets={P.reflets} />
    {scene === 'nuit' && <Brume />}
    {scene === 'neige' && <Sapin />}
    <Terrasse ampoules={P.ampoules} neige={scene === 'neige'} />
  </svg>
  {scene === 'neige' && <Neige />}
  </div>
  );
}
