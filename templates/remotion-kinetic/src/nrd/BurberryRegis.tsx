// « 70 € ou 300 € ? » — Burberry Regis (photo de l'utilisateur) + running Nike déjà trouvées. DA pixel nuit étoilée, ~21,6 s.
// Prix : achat 70 € et « 50 € sur le plan » = déclarations de l'utilisateur ; 336 € = annonce Vestiaire Collectif fournie (autre coloris, même modèle).
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';

const F = "'Silkscreen', monospace";
const C = {green: '#3ee06a', red: '#ff4b55', yellow: '#ffd23f', white: '#f4f7ff', blue: '#3a7bff', ink: '#050a18', violet: '#a54cff', grey: '#9fb0d6', beige: '#d9c19a'};
const W = 1080, FLOOR = 1640;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const pop = (t: number, at: number, d = 0.28) => (t < at ? 0 : interpolate(t, [at, at + d * 0.6, at + d], [0, 1.18, 1], clamp));
const ease = (t: number, a: number, d: number, from: number, to: number, e = Easing.out(Easing.cubic)) => interpolate(t, [a, a + d], [from, to], {...clamp, easing: e});
const count = (t: number, at: number, v: number, d = 0.7) => Math.round(v * ease(t, at, d, 0, 1));

// Timings (s) — projects/burberry-regis/audio/words.json
export const T = {p300: 1.56, same: 2.72, regis: 3.4, moi: 4.48, t70: 5.4, plan: 6.82, p50: 7.94, vc: 8.7, n300: 10.3, grp: 11.52, semi: 12.94,
  run: [14.14, 14.78, 15.6, 16.36], nike: 17.22, tout: 18.34, priv: 19.06, bio: 19.62};
const SCENES = [0, T.moi, T.vc, T.grp, T.tout, 99];
const WORDS: [number, number][] = [[0, 4.2], [4.48, 8.3], [8.7, 11.1], [11.52, 13.8], [14.14, 18.0], [18.34, 20.1]];
const PAID = ['12€', '15€', '15€', '45€'];
const RUN = [['phenom/full_auth.jpg', 'PHENOM ELITE'], ['trail/full_auth.jpg', 'NIKE TRAIL'], ['burberry/thermavest_tight.jpg', 'THERMA-FIT'], ['nrdstorm/full_auth.jpg', 'STORM-FIT']] as const;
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
const Photo: React.FC<{src: string; w: number; h: number; glow?: string; filter?: string}> = ({src, w, h, glow, filter}) => (
  <div style={{position: 'relative', width: w, height: h, borderRadius: 18, padding: 12, background: 'linear-gradient(160deg,#f2f6ff,#b7c7f0)',
    border: `5px solid ${glow ?? '#dfe8ff'}`, boxShadow: `0 0 0 4px ${C.ink}, 0 24px 60px rgba(0,0,0,.6)${glow ? `, 0 0 60px 10px ${glow}` : ''}`}}>
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden', borderRadius: 10}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: "cover", filter}} />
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

/** étiquette de prix qui tombe */
const Tag: React.FC<{t: number; at: number; v: string; x: number; y: number; rot?: number; bg?: string}> = ({t, at, v, x, y, rot = -8, bg = C.yellow}) => {
  if (t < at) return null;
  const fall = ease(t, at, 0.25, -420, 0, Easing.in(Easing.quad));
  const sq = t < at + 0.25 ? 1 : ease(t, at + 0.25, 0.18, 0.8, 1, Easing.out(Easing.back(3)));
  return <div style={{position: 'absolute', left: x, top: y + fall, transform: `rotate(${rot}deg) scaleY(${sq})`, transformOrigin: 'bottom'}}>
    <div style={{padding: '10px 34px 14px', background: bg, border: `7px solid ${C.ink}`, borderRadius: 18, boxShadow: `9px 9px 0 ${C.ink}, 0 0 50px ${bg}`}}>
      <div style={{fontFamily: F, fontWeight: 700, fontSize: 150, color: C.ink, lineHeight: 1}}>{v}</div>
    </div>
  </div>;
};

const Character: React.FC<{t: number; sc: number}> = ({t, sc}) => {
  const frame = useCurrentFrame();
  const talk = WORDS.some(([a, b]) => t >= a && t <= b) && Math.floor(frame / 4) % 2 === 0;
  let pose = 'point_r';
  if ((t >= T.t70 && t < T.t70 + 0.9) || (t >= T.n300 && t < T.n300 + 1) || (t >= T.nike && t < T.tout)) pose = 'cheer';
  else if (sc === 0 && t < T.same) pose = 'think';
  else if (sc === 3) pose = 'shrug';
  const closed: Record<string, string> = {cheer: 'cheer_c', shrug: 'shrug_c', point_r: 'point_r_c'};
  let p = pose;
  if (!talk && closed[p]) p = closed[p];
  const hopAt = [T.t70, T.n300, T.nike, T.bio].find((a) => t >= a && t < a + 0.4);
  const hop = hopAt !== undefined ? Math.sin(((t - hopAt) / 0.4) * Math.PI) * 50 : 0;
  const bob = Math.floor(frame / 8) % 2 === 0 ? 0 : 5;
  const s = 0.72, w = 280 * s, h = 400 * s;
  return <div style={{position: 'absolute', left: 70, top: FLOOR - h + 6 + bob - hop, width: w, height: h}}>
    <Img src={staticFile(`burberry/char_${p}.png`)} style={{width: w, height: h, imageRendering: 'pixelated'}} />
    {sc === 0 && t < T.same && <Txt size={60} color={C.yellow} style={{position: 'absolute', left: w / 2 - 16, top: -70}}>?</Txt>}
  </div>;
};

const Stamp: React.FC<{t: number; at: number; text: string; color: string; size?: number; rot?: number}> = ({t, at, text, color, size = 56, rot = -12}) => {
  if (t < at) return null;
  const k = ease(t, at, 0.14, 1.8, 1, Easing.in(Easing.quad));
  return <div style={{transform: `scale(${k}) rotate(${rot}deg)`, opacity: ease(t, at, 0.06, 0, 1)}}>
    <div style={{fontFamily: F, fontWeight: 700, fontSize: size, color, padding: '4px 18px', border: `8px solid ${color}`, borderRadius: 12, background: 'rgba(5,10,24,.65)',
      textShadow: `3px 3px 0 ${C.ink}`, boxShadow: `0 0 30px ${color}`, whiteSpace: 'nowrap', letterSpacing: 3}}>{text}</div>
  </div>;
};

export const BurberryRegis: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const sc = SCENES.findIndex((a, i) => t >= a && t < SCENES[i + 1]);
  const cuts = SCENES.slice(1, 5);
  const cut = cuts.find((a) => t >= a && t < a + 0.3);
  const punch = cut !== undefined ? ease(t, cut, 0.3, 1.06, 1) : 1;
  const hits = [T.p300, T.t70, T.n300, T.nike];
  const flash = [...hits, ...cuts].reduce((m, a) => Math.max(m, t >= a && t < a + 0.1 ? 1 - (t - a) / 0.1 : 0), 0);
  const shake = [T.p300, T.n300].some((a) => t >= a && t < a + 0.2) ? (random(frame) - 0.5) * 18 : 0;
  const gold = sc === 2 && t >= T.n300 ? ease(t, T.n300, 0.3, 0, 0.9) : sc === 3 && t >= T.nike ? 0.6 : 0;

  return (
    <AbsoluteFill style={{background: '#04071c', transform: `translate(${shake}px,${shake * 0.6}px) scale(${punch})`}}>
      <Stars gold={gold} />

      {/* 1 — hook : 70 € ou 300 € ? (visible dès la frame 0) */}
      {sc === 0 && <>
        <div style={{position: 'absolute', left: 0, width: W, top: 110, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30}}>
          <div style={{transform: `scale(${ease(t, 0, 0.25, 1.1, 1)}) rotate(-3deg)`}}><PriceBox label="ICI" value="70€" color={C.yellow} w={380} /></div>
          <Txt size={56} style={{opacity: t >= 1.04 ? 1 : 0.3}}>OU</Txt>
          <div style={{transform: `scale(${t >= T.p300 ? pop(t, T.p300, 0.35) : 1}) rotate(3deg)`, opacity: t >= T.p300 ? 1 : 0.5}}>
            <PriceBox label="LÀ" value={t >= T.p300 ? '300€' : '???'} color={t >= T.p300 ? C.red : '#2a3a66'} fg={t >= T.p300 ? '#fff' : C.white} glow={t >= T.p300} w={380} /></div>
        </div>
        <div style={{position: 'absolute', left: W / 2 - 330, top: 400, transform: `scale(${ease(t, 0, 0.3, 1.08, 1) * (1 + 0.012 * t)}) rotate(-1.5deg)`}}>
          <Photo src="burberry/regis.jpg" w={660} h={660} />
          {t >= T.same && <div style={{position: 'absolute', left: 0, width: 660, top: 280, display: 'flex', justifyContent: 'center'}}><Stamp t={t} at={T.same} text="MÊME MODÈLE" color={C.yellow} size={58} /></div>}
        </div>
        {t >= T.regis && <Center top={1110} s={pop(t, T.regis, 0.35)} rot={-2}><Chip label="BURBERRY REGIS" bg={C.beige} size={60} /></Center>}
      </>}

      {/* 2 — touchée 70 €, plan 50 € */}
      {sc === 1 && <>
        <Typed text="MOI, JE L'AI TOUCHÉE" at={T.moi} t={t} size={56} top={110} />
        <div style={{position: 'absolute', left: W / 2 - 360, top: 230, transform: `scale(${ease(t, T.moi, 0.4, 0.92, 1)}) rotate(1.5deg)`}}>
          <Photo src="burberry/regis.jpg" w={720} h={720} glow={t >= T.t70 ? C.yellow : undefined} />
          <Tag t={t} at={T.t70 - 0.15} v="70€" x={380} y={500} />
        </div>
        {t >= T.plan && <Center top={1020} s={pop(t, T.plan, 0.35)} rot={-3}><Chip label="🤫 SUR MON PLAN" bg={C.violet} fg="#fff" size={58} /></Center>}
        {t >= T.p50 && <Center top={1140} s={pop(t, T.p50, 0.35)} rot={2}>
          <div style={{display: 'flex', alignItems: 'center', gap: 16}}><Txt size={48}>MÊME À</Txt><PriceBox label="" value="50€" color={C.green} glow w={300} /></div></Center>}
      </>}

      {/* 3 — Vestiaire Collectif : capture de l'annonce fournie par l'utilisateur */}
      {sc === 2 && <>
        <Typed text="SUR VESTIAIRE COLLECTIF ?" at={T.vc} t={t} size={44} top={140} />
        <div style={{position: 'absolute', left: W / 2 - 290, top: 240, transform: `translateY(${ease(t, T.vc, 0.35, 900, 0, Easing.out(Easing.back(1.2)))}px) rotate(-1.5deg) scale(${t >= T.n300 ? ease(t, T.n300, 0.25, 1.04, 1) : 1})`}}>
          <div style={{width: 580, height: 873, padding: 10, background: '#111', borderRadius: 34, border: `6px solid ${C.ink}`, boxShadow: `10px 10px 0 ${C.ink}${t >= T.n300 ? `, 0 0 60px 10px ${C.red}` : ''}`}}>
            <div style={{width: '100%', height: '100%', borderRadius: 24, overflow: 'hidden', position: 'relative'}}>
              <Img src={staticFile('burberry/vestiaire.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
              {/* surlignage du prix (≈ 87 % de la hauteur de la capture) */}
              {t >= T.n300 - 0.3 && <div style={{position: 'absolute', left: 8, top: 800, width: 150, height: 52, border: `6px solid ${C.red}`, borderRadius: 14,
                opacity: ease(t, T.n300 - 0.3, 0.2, 0, 1), transform: `scale(${pop(t, T.n300 - 0.3)})`}} />}
            </div>
          </div>
          {t >= T.n300 && <div style={{position: 'absolute', left: 0, width: 580, top: 900, display: 'flex', justifyContent: 'center'}}><Stamp t={t} at={T.n300} text="336 €" color={C.red} size={96} rot={-6} /></div>}
        </div>
        {t >= T.n300 + 0.15 && <div style={{position: 'absolute', left: 780, top: 200, transform: `scale(${pop(t, T.n300 + 0.15, 0.35)}) rotate(10deg)`}}>
          <div style={{width: 220, height: 220, borderRadius: '50%', background: C.yellow, border: `7px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}, 0 0 50px ${C.yellow}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={54} color={C.ink} style={{textShadow: 'none', letterSpacing: 0}}>×4,8</Txt></div></div>}
        {t >= T.n300 + 0.5 && <Center top={1350} s={pop(t, T.n300 + 0.5)}><Txt size={50} color={C.yellow}>70€ → 336€</Txt></Center>}
        <Sparkles t={t} at={T.n300} cx={W / 2} cy={880} />
      </>}

      {/* 4 — pas que du semi-luxe : running Nike */}
      {sc === 3 && <>
        <Typed text="DANS MON GROUPE" at={T.grp} t={t} size={60} top={110} />
        {t >= T.semi - 0.3 && <Center top={210} s={pop(t, T.semi - 0.3, 0.35)} rot={-2}><Chip label="PAS QUE DU SEMI-LUXE" bg={C.beige} size={52} /></Center>}
        {t < T.run[0] + 0.3 && <div style={{position: 'absolute', left: W / 2 - 260, top: 380, opacity: ease(t, T.run[0] - 0.1, 0.3, 1, 0),
          transform: `scale(${pop(t, T.grp + 0.2, 0.35)}) rotate(-3deg) translateY(${ease(t, T.run[0] - 0.1, 0.35, 0, 300, Easing.in(Easing.cubic))}px)`}}>
          <Photo src="burberry/regis.jpg" w={520} h={520} glow={C.beige} />
          <div style={{position: 'absolute', left: 0, width: 520, top: 210, display: 'flex', justifyContent: 'center'}}><Stamp t={t} at={T.semi} text="SEMI-LUXE ✔" color={C.beige} size={52} /></div></div>}
        {RUN.map(([src, name], k) => {
          const at = T.run[k]; if (t < at) return null;
          const x = 90 + (k % 2) * 470, y = 360 + Math.floor(k / 2) * 500;
          return <div key={k} style={{position: 'absolute', left: x, top: y, transform: `translateY(${ease(t, at, 0.3, -900, 0, Easing.out(Easing.back(1.3)))}px) rotate(${[-4, 3, 3, -3][k]}deg)`}}>
            <Photo src={src} w={430} h={450} />
            <div style={{position: 'absolute', left: 0, width: 430, top: -28, display: 'flex', justifyContent: 'center'}}><Chip label={name} bg="#dfe8ff" size={32} /></div>
            <div style={{position: 'absolute', left: 0, width: 430, top: 250, display: 'flex', justifyContent: 'center'}}>
              <Stamp t={t} at={at + 0.3} text={`TOUCHÉ ${PAID[k]}`} color={C.green} size={44} rot={[-10, 8, -8, 10][k]} /></div>
          </div>;
        })}
        {t >= T.nike && <div style={{position: 'absolute', left: 250, width: W - 280, top: 1340, display: 'flex', justifyContent: 'center', transform: `scale(${pop(t, T.nike, 0.35) * (1 + 0.04 * Math.sin(frame / 3))}) rotate(-3deg)`}}><Chip label="✔ RUNNING NIKE AUSSI" bg={C.green} size={38} /></div>}
      </>}

      {/* 5 — CTA */}
      {sc === 4 && <>
        <Typed text="TOUT EST DANS" at={T.tout} t={t} size={70} top={260} />
        {t >= T.priv - 0.1 && <Center top={390} s={pop(t, T.priv - 0.1, 0.35)} rot={-3}><Chip label="🔒 MON GROUPE PRIVÉ" bg={C.violet} fg="#fff" size={62} /></Center>}
        {t >= T.bio && <>
          <Center top={620} s={pop(t, T.bio, 0.35)}>
            <div style={{padding: '22px 56px', borderRadius: 40, background: 'linear-gradient(135deg,#5b6cff,#c13cff)', border: `6px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}, 0 0 60px rgba(150,90,255,.7)`}}>
              <Txt size={96} style={{whiteSpace: 'nowrap'}}>LIEN EN BIO</Txt></div></Center>
          <Center top={840} s={1 + 0.08 * Math.sin(frame / 4)}><Txt size={100} color={C.yellow}>▲ ▲ ▲</Txt></Center>
        </>}
      </>}

      <Character t={t} sc={sc} />
      <div style={{position: 'absolute', left: 0, top: 0, height: 10, width: (W * frame) / durationInFrames, background: C.yellow, boxShadow: `0 0 14px ${C.yellow}`}} />
      {cuts.map((a, i) => t >= a - 0.1 && t < a + 0.28 ? (
        <div key={i} style={{position: 'absolute', top: 0, height: 1920, width: 260, left: interpolate(t, [a - 0.1, a + 0.28], [W + 40, -320]),
          transform: 'skewX(-14deg)', background: `linear-gradient(90deg,transparent,${C.yellow}cc,#fff,${C.yellow}cc,transparent)`, opacity: 0.45}} />) : null)}
      <AbsoluteFill style={{pointerEvents: 'none', backgroundImage: 'repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0 2px,transparent 2px 5px)', boxShadow: 'inset 0 0 240px rgba(0,0,0,.55)'}} />
      {flash > 0 && <AbsoluteFill style={{background: '#fff', opacity: flash * 0.4}} />}
    </AbsoluteFill>
  );
};
