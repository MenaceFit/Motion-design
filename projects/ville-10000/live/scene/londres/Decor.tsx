// Décor de Londres, de nuit, en illustration vectorielle originale (aucun élément repris d'une autre vidéo) :
// ciel étoilé, lune, nuages, Big Ben qui donne l'HEURE RÉELLE, Parlement, grande roue qui tourne, pont avec bus et taxi,
// Tamise qui scintille, péniche, oiseaux, guirlande lumineuse. Les animations en boucle sont en CSS (londres.css).
import React, {useMemo} from 'react';

const W = 1080, H = 1920;
// pseudo-aléatoire déterministe : le décor est identique à chaque ouverture
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const Etoiles: React.FC = () => {
  const stars = useMemo(() => {const r = rng(42); return Array.from({length: 110}, () => ({x: r() * W, y: r() * 980, s: 0.8 + r() * 2.2, d: r() * 4}));}, []);
  return <g>{stars.map((s, i) => <circle key={i} className="ldn-star" cx={s.x} cy={s.y} r={s.s} fill="#fff" style={{animationDelay: `${-s.d}s`, animationDuration: `${2.4 + (i % 5) * 0.7}s`}} />)}</g>;
};

const Nuage: React.FC<{y: number; s: number; dur: number; delay: number; o: number}> = ({y, s, dur, delay, o}) => (
  <g className="ldn-cloud" style={{animationDuration: `${dur}s`, animationDelay: `${-delay}s`}}>
    <g transform={`translate(0 ${y}) scale(${s})`} opacity={o}>
      <ellipse cx={120} cy={40} rx={120} ry={34} fill="#5a4a9a" />
      <ellipse cx={70} cy={28} rx={60} ry={34} fill="#6a58ad" />
      <ellipse cx={150} cy={18} rx={70} ry={40} fill="#6a58ad" />
      <ellipse cx={200} cy={38} rx={60} ry={26} fill="#5a4a9a" />
    </g>
  </g>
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
      {bands.map((y, i) => <g key={y}>
        <rect x={66} y={y} width={188} height={7} fill="#f2c14e" opacity={0.75} />
        {[96, 151, 206].map((x, j) => <rect key={x} className="ldn-win" x={x} y={y + 18} width={16} height={30} rx={8} fill="#ffd77a" opacity={0.9} style={{animationDelay: `${-(i * 3 + j) * 1.7}s`}} />)}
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
      {bays.map((x, i) => <g key={x}>
        <polygon points={`${x - 8},1032 ${x},${1006 - (i % 4 === 0 ? 26 : 0)} ${x + 8},1032`} fill="#d39a3f" />
        <rect className="ldn-win" x={x - 6} y={1060} width={12} height={22} rx={6} fill="#ffd77a" opacity={0.85} style={{animationDelay: `${-i * 2.3}s`}} />
        <rect className="ldn-win" x={x - 6} y={1100} width={12} height={22} rx={6} fill="#ffd77a" opacity={0.7} style={{animationDelay: `${-i * 3.1}s`}} />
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

const Tamise: React.FC = () => {
  const lines = useMemo(() => {const r = rng(7); return Array.from({length: 26}, () => ({x: r() * W, y: 1196 + r() * 90, w: 30 + r() * 90, c: r() < 0.5 ? '#f2c14e' : '#7f9cff', d: r() * 3}));}, []);
  return (
    <g>
      <rect x={0} y={1186} width={W} height={120} fill="url(#ldn-water)" />
      {lines.map((l, i) => <rect key={i} className="ldn-shim" x={l.x} y={l.y} width={l.w} height={3} rx={1.5} fill={l.c} style={{animationDelay: `${-l.d}s`}} />)}
      <g className="ldn-boat"><g transform="translate(0 1252)">
        <path d="M0 18 H130 L112 36 H16 Z" fill="#2b2a44" /><rect x={30} y={2} width={64} height={16} rx={4} fill="#3d3a5c" />
        {[36, 54, 72].map((x) => <rect key={x} x={x} y={6} width={12} height={8} rx={2} fill="#ffd77a" />)}
      </g></g>
    </g>
  );
};

/** Terrasse au premier plan : balustrade, dallage, guirlande lumineuse. */
const Terrasse: React.FC = () => {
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
      <path d={`M0 ${sag(0)} ${bulbs.map((x) => `L${x} ${sag(x)}`).join(' ')} L${W} ${sag(W)}`} stroke="#1c1830" strokeWidth={3} fill="none" />
      {bulbs.map((x, i) => <circle key={x} className="ldn-bulb" cx={x} cy={sag(x) + 9} r={8} fill={['#ffd77a', '#ff8fc8', '#8fd3ff', '#9dff9a'][i % 4]} style={{animationDelay: `${-i * 0.37}s`}} />)}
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

export const Decor: React.FC<{now: Date}> = ({now}) => (
  <svg className="ldn" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}} data-testid="decor-londres">
    <defs>
      <linearGradient id="ldn-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0b0d36" /><stop offset="0.45" stopColor="#272163" /><stop offset="0.62" stopColor="#4a3586" /><stop offset="0.7" stopColor="#8a5c9e" />
      </linearGradient>
      <radialGradient id="ldn-moon"><stop offset="0" stopColor="#fff6d8" stopOpacity="0.9" /><stop offset="1" stopColor="#fff6d8" stopOpacity="0" /></radialGradient>
      <radialGradient id="ldn-lamp"><stop offset="0" stopColor="#ffd77a" stopOpacity="0.9" /><stop offset="1" stopColor="#ffd77a" stopOpacity="0" /></radialGradient>
      <radialGradient id="ldn-clockglow"><stop offset="0.6" stopColor="#fff1b8" stopOpacity="0.85" /><stop offset="1" stopColor="#fff1b8" stopOpacity="0" /></radialGradient>
      <radialGradient id="ldn-towerglow"><stop offset="0" stopColor="#ffcf6e" stopOpacity="0.28" /><stop offset="1" stopColor="#ffcf6e" stopOpacity="0" /></radialGradient>
      <linearGradient id="ldn-stone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b9822f" /><stop offset="0.45" stopColor="#e9b456" /><stop offset="1" stopColor="#a8722a" /></linearGradient>
      <linearGradient id="ldn-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#24316a" /><stop offset="1" stopColor="#141b44" /></linearGradient>
      <linearGradient id="ldn-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6e4f73" /><stop offset="1" stopColor="#3a2a4a" /></linearGradient>
    </defs>
    <rect width={W} height={H} fill="url(#ldn-sky)" />
    <Etoiles />
    <g className="ldn-shoot"><line x1={900} y1={120} x2={960} y2={90} stroke="#fff" strokeWidth={3} strokeLinecap="round" /></g>
    <circle cx={930} cy={150} r={120} fill="url(#ldn-moon)" />
    <circle cx={930} cy={150} r={46} fill="#fff3cf" /><circle cx={950} cy={136} r={44} fill="#1c1a52" opacity={0.92} />
    <Nuage y={180} s={1.2} dur={160} delay={20} o={0.55} />
    <Nuage y={520} s={0.9} dur={190} delay={110} o={0.45} />
    <Nuage y={760} s={1.5} dur={220} delay={60} o={0.35} />
    <Oiseaux />
    {/* ville lointaine */}
    <path d="M0 1010 L40 1010 L40 960 L90 960 L90 990 L150 990 L150 930 L190 930 L190 1000 L260 1000 L260 950 L330 950 L330 985 L420 985 L420 940 L470 940 L470 995 L560 995 L560 955 L640 955 L640 1000 L760 1000 L760 945 L830 945 L830 990 L1080 990 L1080 1190 L0 1190 Z" fill="#2a2157" />
    <GrandeRoue />
    <Parlement />
    <BigBen now={now} />
    <Taxi />
    <Bus />
    <Pont />
    <Tamise />
    <Terrasse />
  </svg>
);
