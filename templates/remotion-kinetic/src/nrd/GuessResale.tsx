// « Devine la revente » — 4 pièces, prix d'achat → roulette → vrai prix de revente (chiffres réels fournis par l'utilisateur).
// DA pixel nuit étoilée. Rétention : pièce + prix + question dès la frame 0, compteur 1/4, bénéfice croissant, pièce 4 = « la plus dure ».
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';

const F = "'Silkscreen', monospace";
const C = {green: '#3ee06a', red: '#ff4b55', yellow: '#ffd23f', white: '#f4f7ff', blue: '#3a7bff', ink: '#050a18', violet: '#a54cff', grey: '#9fb0d6'};
const W = 1080, FLOOR = 1640;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const pop = (t: number, at: number, d = 0.28) => (t < at ? 0 : interpolate(t, [at, at + d * 0.6, at + d], [0, 1.18, 1], clamp));
const ease = (t: number, a: number, d: number, from: number, to: number, e = Easing.out(Easing.cubic)) => interpolate(t, [a, a + d], [from, to], {...clamp, easing: e});
const count = (t: number, at: number, v: number, d = 0.7) => Math.round(v * ease(t, at, d, 0, 1));

// Timings (s) — voix Kevin + pauses de suspense insérées avant chaque prix (projects/guess-resale/audio/words.json)
export const ITEMS = [
  {src: 'thermavest/full_auth.jpg', name: 'GILET THERMA-FIT', buy: 15, sell: 80, in: 0, paid: 0.5, spin: 1.6, land: 3.86},
  {src: 'trail/full_auth.jpg', name: 'NIKE TRAIL', buy: 15, sell: 110, in: 4.98, paid: 5.76, spin: 6.78, land: 8.15},
  {src: 'phenomtokyo/full_auth.jpg', name: 'PHENOM TOKYO', buy: 30, sell: 150, in: 9.22, paid: 10.87, spin: 10.95, land: 12.22},
  {src: 'nrdstorm/full_auth.jpg', name: 'NRD STORM-FIT', buy: 45, sell: 200, in: 13.3, paid: 14.84, spin: 15.0, land: 18.61},
];
export const T = {warn: 16.06, recap: 19.7, inv: 20.41, sold: 21.75, ask: 23.05, comm: 24.07, grp: 25.22, priv: 27.41, bio: 28.15};
const WORDS: [number, number][] = [[0, 3.0], [3.86, 4.6], [5.12, 6.4], [6.78, 7.4], [8.15, 8.9], [9.37, 11.0], [12.22, 12.85], [13.3, 15.5],
  [16.06, 16.6], [18.61, 19.4], [19.73, 22.9], [23.11, 24.6], [25.29, 28.7]];
export const SPIN_STEPS = 22;
/** instant du k-ième cran de roulette (décélération quadratique) — repris à l'identique par sfx_plan.py */
export const stepTime = (it: typeof ITEMS[number], k: number) => it.spin + (it.land - it.spin) * (1 - Math.sqrt(1 - k / SPIN_STEPS));

const Txt: React.FC<{children: React.ReactNode; size: number; color?: string; style?: React.CSSProperties}> = ({children, size, color = C.white, style}) => (
  <div style={{fontFamily: F, fontWeight: 700, fontSize: size, color, letterSpacing: 2, lineHeight: 1.05, textAlign: 'center',
    textShadow: `${size / 14}px ${size / 14}px 0 ${C.ink}, 0 0 ${size / 3}px rgba(0,0,0,.45)`, ...style}}>{children}</div>
);
const Chip: React.FC<{label: string; bg: string; fg?: string; size?: number}> = ({label, bg, fg = C.ink, size = 30}) => (
  <div style={{fontFamily: F, fontWeight: 700, fontSize: size, color: fg, background: bg, padding: `${size * 0.22}px ${size * 0.5}px`,
    border: `4px solid ${C.ink}`, borderRadius: 6, boxShadow: `4px 4px 0 ${C.ink}`, whiteSpace: 'nowrap'}}>{label}</div>
);
const Center: React.FC<{top: number; children: React.ReactNode; s?: number; rot?: number; op?: number}> = ({top, children, s = 1, rot = 0, op = 1}) => (
  <div style={{position: 'absolute', left: 0, width: W, top, display: 'flex', justifyContent: 'center', transform: `scale(${s}) rotate(${rot}deg)`, opacity: op}}>{children}</div>
);
const Typed: React.FC<{text: string; at: number; t: number; size: number; color?: string; top: number; cps?: number; left?: number}> = ({text, at, t, size, color, top, cps = 34, left = 30}) => {
  if (t < at) return null;
  const n = Math.floor((t - at) * cps);
  return <Txt size={size} color={color} style={{position: 'absolute', left, width: W - left - 30, top}}>{text.slice(0, n)}{n < text.length ? '_' : ''}</Txt>;
};

const Stars: React.FC<{gold?: number}> = ({gold = 0}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 30%,#14215a 0%,#0a1238 45%,#04071c 100%)'}}>
      <AbsoluteFill style={{background: 'linear-gradient(115deg, transparent 30%, rgba(120,140,255,.10) 45%, rgba(190,150,255,.08) 52%, transparent 66%)'}} />
      {gold > 0 && <AbsoluteFill style={{opacity: gold, background:
        `repeating-conic-gradient(from ${frame * 0.6}deg at 50% 34%, rgba(255,210,63,.18) 0deg 9deg, transparent 9deg 22deg)`}} />}
      {Array.from({length: 140}).map((_, i) => {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(frame / (14 + random('sp' + i) * 30) + random('ph' + i) * 6));
        const sz = random('sz' + i) < 0.85 ? 4 : 6;
        return <div key={i} style={{position: 'absolute', left: random('sx' + i) * W, top: random('sy' + i) * (FLOOR - 20), width: sz, height: sz,
          background: random('sc' + i) < 0.8 ? '#fff' : '#ffe9a8', opacity: tw}} />;
      })}
      {[0, 1].map((k) => {
        const per = 160, p = ((frame - 50 - k * 80) % per + per) % per;
        if (p > 18) return null;
        return <div key={k} style={{position: 'absolute', left: 120 + k * 520 + p * 26, top: 140 + k * 260 + p * 10, width: 160, height: 4, transform: 'rotate(21deg)',
          background: 'linear-gradient(90deg, transparent, #fff)', opacity: 1 - p / 18}} />;
      })}
      <div style={{position: 'absolute', left: 0, top: FLOOR, width: W, height: 1920 - FLOOR, background: 'linear-gradient(180deg,#0c1d4d,#050b1e)'}} />
      <div style={{position: 'absolute', left: 0, top: FLOOR - 2, width: W, height: 4, background: '#5d8dff', boxShadow: '0 0 24px 6px rgba(80,130,255,.55)'}} />
    </AbsoluteFill>
  );
};

const Coins: React.FC<{t: number; at: number; dur?: number; n?: number}> = ({t, at, dur = 1.4, n = 18}) => {
  const frame = useCurrentFrame();
  if (t < at || t > at + dur) return null;
  return <>{Array.from({length: n}).map((_, i) => {
    const y = -120 + (t - at) * (700 + random('cs' + i) * 600) + random('cy' + i) * 400;
    return <div key={i} style={{position: 'absolute', left: random('cx' + i) * W, top: y, width: 46, height: 46, borderRadius: '50%', background: C.yellow,
      border: '5px solid #b8860b', transform: `scaleX(${Math.abs(Math.cos(frame / 5 + i))})`}} />;
  })}</>;
};
const Sparkles: React.FC<{t: number; at: number; cx: number; cy: number}> = ({t, at, cx, cy}) => {
  if (t < at || t > at + 1.0) return null;
  const k = (t - at) / 1.0;
  return <>{Array.from({length: 14}).map((_, i) => {
    const a = random('sa' + i) * Math.PI * 2, r = 60 + random('sr' + i) * 300 * k;
    return <div key={i} style={{position: 'absolute', left: cx + Math.cos(a) * r, top: cy + Math.sin(a) * r, fontFamily: F, fontSize: 40, color: i % 2 ? C.yellow : C.white, opacity: 1 - k}}>+</div>;
  })}</>;
};

/** Photo encadrée */
const Photo: React.FC<{src: string; w: number; h: number; glow?: string}> = ({src, w, h, glow}) => (
  <div style={{position: 'relative', width: w, height: h, borderRadius: 18, padding: 12, background: 'linear-gradient(160deg,#f2f6ff,#b7c7f0)',
    border: `5px solid ${glow ?? '#dfe8ff'}`, boxShadow: `0 0 0 4px ${C.ink}, 0 24px 60px rgba(0,0,0,.6)${glow ? `, 0 0 60px 10px ${glow}` : ''}`}}>
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden', borderRadius: 10}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    </div>
  </div>
);

/** boîte de prix (ACHAT / REVENTE) */
const PriceBox: React.FC<{label: string; value: string; color: string; fg?: string; s?: number; glow?: boolean; w?: number}> = ({label, value, color, fg = C.ink, s = 1, glow, w = 410}) => (
  <div style={{width: w, transform: `scale(${s})`, padding: '14px 0 18px', background: color, border: `6px solid ${C.ink}`, borderRadius: 16, textAlign: 'center',
    boxShadow: `8px 8px 0 ${C.ink}${glow ? `, 0 0 50px 8px ${color}` : ''}`}}>
    <div style={{fontFamily: F, fontWeight: 700, fontSize: 30, color: fg, letterSpacing: 3, opacity: 0.85}}>{label}</div>
    <div style={{fontFamily: F, fontWeight: 700, fontSize: 92, color: fg, lineHeight: 1}}>{value}</div>
  </div>
);

const Character: React.FC<{t: number}> = ({t}) => {
  const frame = useCurrentFrame();
  const talk = WORDS.some(([a, b]) => t >= a && t <= b) && Math.floor(frame / 4) % 2 === 0;
  const spinning = ITEMS.some((it) => t >= it.spin && t < it.land);
  const landed = ITEMS.some((it) => t >= it.land && t < it.land + 0.9) || (t >= T.sold && t < T.sold + 0.9);
  let pose = 'point_r';
  if (landed) pose = 'cheer';
  else if (spinning) pose = 'think';
  else if (t >= T.ask && t < T.grp) pose = 'shrug';
  const closed: Record<string, string> = {cheer: 'cheer_c', shrug: 'shrug_c', point_r: 'point_r_c'};
  let p = pose;
  if (!talk && closed[p]) p = closed[p];
  const hopAt = [...ITEMS.map((it) => it.land), T.sold, T.bio].find((a) => t >= a && t < a + 0.4);
  const hop = hopAt !== undefined ? Math.sin(((t - hopAt) / 0.4) * Math.PI) * 60 : 0;
  const bob = Math.floor(frame / 8) % 2 === 0 ? 0 : 5;
  const s = 0.72, w = 280 * s, h = 400 * s;
  return <div style={{position: 'absolute', left: 70, top: FLOOR - h + 6 + bob - hop, width: w, height: h}}>
    <Img src={staticFile(`nrdstorm/char_${p}.png`)} style={{width: w, height: h, imageRendering: 'pixelated'}} />
    {spinning && <Txt size={60} color={C.yellow} style={{position: 'absolute', left: w / 2 - 16, top: -70}}>?</Txt>}
  </div>;
};

const CARD_W = 600, CARD_H = 800, CARD_Y = 200;

const ItemScene: React.FC<{t: number; i: number}> = ({t, i}) => {
  const frame = useCurrentFrame();
  const it = ITEMS[i];
  const lt = t - it.in;
  const enter = i === 0 ? ease(t, 0, 0.25, 1.12, 1) : 1;
  const slideX = i === 0 ? 0 : ease(t, it.in, 0.3, W, 0, Easing.out(Easing.back(1.1)));
  const spinning = t >= it.spin && t < it.land;
  const landed = t >= it.land;
  const last = i === ITEMS.length - 1;
  // roulette
  let reel = '???';
  if (spinning) {
    const k = Math.floor(SPIN_STEPS * (1 - Math.pow(1 - (t - it.spin) / (it.land - it.spin), 2)));
    reel = `${5 * Math.round((20 + random(`r${i}-${k}`) * 260) / 5)}€`;
  } else if (landed) reel = `${it.sell}€`;
  const shakeCard = spinning && last ? (random(frame) - 0.5) * 6 * ((t - it.spin) / (it.land - it.spin)) : 0;
  const zoom = 1 + 0.03 * Math.max(0, lt) / 4 + (landed ? ease(t, it.land, 0.25, 0.06, 0) : 0);
  const profit = it.sell - it.buy;
  return <div style={{position: 'absolute', inset: 0, transform: `translateX(${slideX}px)`}}>
    {/* compteur */}
    <Center top={70}><div style={{display: 'flex', gap: 14, alignItems: 'center'}}>
      {ITEMS.map((_, k) => <div key={k} style={{width: 56, height: 22, borderRadius: 4, border: `4px solid ${C.ink}`,
        background: k < i ? C.green : k === i ? C.yellow : '#2a3a66'}} />)}
      <Txt size={40} style={{marginLeft: 12}}>{i + 1}/4</Txt>
    </div></Center>
    {/* carte */}
    <div style={{position: 'absolute', left: W / 2 - CARD_W / 2 + shakeCard, top: CARD_Y, transform: `scale(${enter * zoom}) rotate(${i % 2 ? 1.5 : -1.5}deg)`}}>
      <Photo src={it.src} w={CARD_W} h={CARD_H} glow={landed ? C.green : last && t >= T.warn ? C.red : undefined} />
      {/* bandeau nom */}
      <div style={{position: 'absolute', left: 0, width: CARD_W, top: -36, display: 'flex', justifyContent: 'center'}}><Chip label={it.name} bg="#dfe8ff" size={34} /></div>
      {/* sheen à l'entrée et à la révélation */}
      {[it.in + 0.1, it.land].map((a, k) => t >= a && t < a + 0.6 ? <div key={k} style={{position: 'absolute', top: -200, width: 160, height: CARD_H + 400,
        left: interpolate(t, [a, a + 0.6], [-260, CARD_W + 60]), transform: 'rotate(18deg)', background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.6),transparent)'}} /> : null)}
    </div>
    {/* badge « la plus dure » */}
    {last && t >= T.warn && <Center top={CARD_Y + CARD_H - 120} s={pop(t, T.warn, 0.35) * (1 + 0.05 * Math.sin(frame / 3))} rot={-4}>
      <Chip label="⚠ PERSONNE NE TROUVE" bg={C.red} fg="#fff" size={44} /></Center>}
    {/* prix */}
    <div style={{position: 'absolute', left: 0, width: W, top: 1060, display: 'flex', justifyContent: 'center', gap: 40, alignItems: 'center'}}>
      <div style={{opacity: t >= it.paid ? 1 : 0.35}}><PriceBox label="PAYÉ" value={t >= it.paid ? `${it.buy}€` : '?'} color="#dfe8ff" s={t >= it.paid ? pop(t, it.paid) : 1} w={380} /></div>
      <Txt size={70} color={C.yellow}>→</Txt>
      <PriceBox label={landed ? 'REVENDU' : 'REVENTE ?'} value={reel} color={landed ? C.green : spinning ? C.yellow : '#2a3a66'} fg={landed || spinning ? C.ink : C.white}
        s={landed ? pop(t, it.land, 0.3) : spinning ? 1 + 0.03 * Math.sin(frame * 1.7) : 1} glow={landed} w={410} />
    </div>
    {/* question (hook visible dès la frame 0) */}
    {!landed && (i === 0
      ? <div style={{position: 'absolute', left: 230, width: W - 260, top: 1280, display: 'flex', justifyContent: 'center', transform: `scale(${ease(t, 0, 0.2, 1.12, 1) * (1 + 0.03 * Math.sin(frame / 4))})`}}><Txt size={46} color={C.yellow} style={{whiteSpace: "nowrap"}}>DEVINE LA REVENTE 👀</Txt></div>
      : <Typed text={['', 'TU DIS COMBIEN ?', 'ET CELLE-LÀ ?', 'LA PLUS DURE…'][i]} at={it.in + 0.3} t={t} size={56} top={1280} color={C.yellow} left={230} />)}
    {/* bénéfice */}
    {landed && <div style={{position: 'absolute', left: 250, width: W - 290, top: 1290, display: 'flex', justifyContent: 'center',
      transform: `scale(${pop(t, it.land + 0.12, 0.35)}) rotate(-3deg)`}}><Chip label={`+${profit}€ DE BÉNEF`} bg={C.green} size={54} /></div>}
    <Sparkles t={t} at={it.land} cx={W / 2 + 230} cy={1150} />
    {last && <Coins t={t} at={it.land} dur={1.1} />}
  </div>;
};

export const GuessResale: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const idx = t < T.recap ? ITEMS.reduce((m, it, k) => (t >= it.in ? k : m), 0) : -1;
  const lands = ITEMS.map((it) => it.land);
  const cuts = [...ITEMS.slice(1).map((it) => it.in), T.recap, T.ask, T.grp];
  const flash = [...lands, T.sold].reduce((m, a) => Math.max(m, t >= a && t < a + 0.12 ? 1 - (t - a) / 0.12 : 0), 0);
  const shake = [...lands, T.sold].some((a) => t >= a && t < a + 0.2) ? (random(frame) - 0.5) * (t >= lands[3] && t < lands[3] + 0.2 ? 26 : 14) : 0;
  const gold = idx === 3 && t >= lands[3] ? ease(t, lands[3], 0.3, 0, 1) : t >= T.sold && t < T.ask ? 0.8 : 0;
  const recap = t >= T.recap && t < T.ask, ask = t >= T.ask && t < T.grp, grp = t >= T.grp;

  return (
    <AbsoluteFill style={{background: '#04071c', transform: `translate(${shake}px,${shake * 0.6}px)`}}>
      <Stars gold={gold} />
      {idx >= 0 && <ItemScene t={t} i={idx} />}
      {/* carte précédente qui sort à gauche */}
      {idx > 0 && t < ITEMS[idx].in + 0.3 && <div style={{position: 'absolute', inset: 0, transform: `translateX(${ease(t, ITEMS[idx].in, 0.3, 0, -W, Easing.in(Easing.cubic))}px)`}}>
        <ItemScene t={ITEMS[idx].in - 0.01} i={idx - 1} /></div>}

      {/* récap */}
      {recap && <>
        <Typed text="AU TOTAL" at={T.recap} t={t} size={80} top={110} />
        <div style={{position: 'absolute', left: 0, width: W, top: 250, display: 'flex', justifyContent: 'center', gap: 20}}>
          {ITEMS.map((it, k) => <div key={k} style={{transform: `scale(${pop(t, T.recap + 0.1 + k * 0.1)}) rotate(${[-5, 3, -3, 5][k]}deg)`}}>
            <Photo src={it.src} w={220} h={290} glow={C.green} /></div>)}
        </div>
        {t >= T.inv - 0.1 && <Center top={640} s={pop(t, T.inv - 0.1)}><PriceBox label="INVESTI" value={`${count(t, T.inv - 0.1, 105, 0.6)}€`} color="#dfe8ff" w={620} /></Center>}
        {t >= T.sold && <Center top={880} s={pop(t, T.sold, 0.35)}><PriceBox label="REVENDU" value={`${count(t, T.sold, 540, 0.8)}€`} color={C.green} glow w={620} /></Center>}
        {t >= T.sold + 0.9 && <Center top={1140} s={pop(t, T.sold + 0.9, 0.35)} rot={-3}><Chip label="+435€ DE BÉNEF" bg={C.yellow} size={60} /></Center>}
        <Coins t={t} at={T.sold} dur={1.5} n={22} />
      </>}

      {/* commentaire */}
      {ask && <>
        <Typed text="T'AVAIS DEVINÉ" at={T.ask} t={t} size={76} top={300} />
        <Typed text="COMBIEN ?" at={T.ask + 0.35} t={t} size={110} top={410} color={C.yellow} />
        {t >= T.comm && <div style={{position: 'absolute', left: 110, width: W - 220, top: 660, transform: `translateY(${ease(t, T.comm, 0.35, 260, 0, Easing.out(Easing.back(1.5)))}px)`,
          opacity: ease(t, T.comm, 0.15, 0, 1), display: 'flex', alignItems: 'center', gap: 22, padding: '24px 28px', background: 'rgba(240,244,255,.97)', borderRadius: 30,
          border: `4px solid ${C.ink}`, boxShadow: `6px 6px 0 ${C.ink}`}}>
          <div style={{width: 80, height: 80, borderRadius: 40, background: C.violet, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={42}>💬</Txt></div>
          <div style={{flex: 1}}><div style={{fontFamily: 'sans-serif', fontWeight: 800, fontSize: 34, color: C.ink}}>Dis-le en commentaire</div>
            <div style={{fontFamily: 'sans-serif', fontWeight: 600, fontSize: 30, color: '#555'}}>« J'avais dit 50 € pour la 4… »</div></div></div>}
        {t >= T.comm + 0.4 && <Center top={900} s={pop(t, T.comm + 0.4)}><Txt size={90} color={C.yellow}>{['1', '2', '3', '4'].map((n, k) => (Math.floor(frame / 6) % 4 === k ? `[${n}]` : ` ${n} `)).join(' ')}</Txt></Center>}
      </>}

      {/* groupe */}
      {grp && <>
        <Typed text="OÙ JE TROUVE" at={T.grp} t={t} size={76} top={230} />
        <Typed text="CES PIÈCES ?" at={T.grp + 0.4} t={t} size={96} top={330} color={C.yellow} />
        {t >= T.priv && <Center top={520} s={pop(t, T.priv, 0.35)} rot={-3}><Chip label="🔒 GROUPE PRIVÉ" bg={C.violet} fg="#fff" size={66} /></Center>}
        {t >= T.bio && <>
          <Center top={720} s={pop(t, T.bio, 0.35)}>
            <div style={{padding: '22px 56px', borderRadius: 40, background: 'linear-gradient(135deg,#5b6cff,#c13cff)', border: `6px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}, 0 0 60px rgba(150,90,255,.7)`}}>
              <Txt size={96} style={{whiteSpace: 'nowrap'}}>LIEN EN BIO</Txt></div></Center>
          <Center top={930} s={1 + 0.08 * Math.sin(frame / 4)}><Txt size={100} color={C.yellow}>▲ ▲ ▲</Txt></Center>
        </>}
      </>}

      <Character t={t} />
      {/* barre de progression */}
      <div style={{position: 'absolute', left: 0, top: 0, height: 10, width: (W * frame) / durationInFrames, background: C.yellow, boxShadow: `0 0 14px ${C.yellow}`}} />
      {cuts.map((a, i) => t >= a - 0.1 && t < a + 0.28 ? (
        <div key={i} style={{position: 'absolute', top: 0, height: 1920, width: 260, left: interpolate(t, [a - 0.1, a + 0.28], [W + 40, -320]),
          transform: 'skewX(-14deg)', background: `linear-gradient(90deg,transparent,${C.yellow}cc,#fff,${C.yellow}cc,transparent)`, opacity: 0.45}} />) : null)}
      <AbsoluteFill style={{pointerEvents: 'none', backgroundImage: 'repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0 2px,transparent 2px 5px)', boxShadow: 'inset 0 0 240px rgba(0,0,0,.55)'}} />
      {flash > 0 && <AbsoluteFill style={{background: '#fff', opacity: flash * 0.45}} />}
    </AbsoluteFill>
  );
};
