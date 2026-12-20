// « 5 € / 80 € le Phenom Élite » — hook split annonce 5 € (entière, prix surligné + zoom) vs revente 80 €, Vinted (acheteur flouté),
// valeur perçue, loupe matière (tissu, cordon, swoosh), +75 € (chiffre utilisateur), rappel 2,50 €, CTA DM. ~28,5 s.
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';

// Timings (s) — projects/phenom-5/audio/words.json
export const T = {p80: 1.36, meme: 3.10, paye: 4.30, cinq: 4.90, revendu: 6.08, v80: 6.46, vinted: 7.20, jour: 7.92, secret: 8.94, plat: 10.40,
  personne: 11.06, valeur: 12.14, regarde: 12.98, tissu: 14.20, cordon: 15.36, swoosh: 16.52, bonne: 18.08, res: 19.12, p75: 19.58, benef: 20.46,
  piece: 21.56, fois: 22.52, si: 24.14, dm: 25.56, plan: 26.68};
const SCENES = [0, T.paye, T.secret, T.regarde, T.res, T.si, 99];
const WORDS: [number, number][] = [[0, 2.2], [2.68, 4.0], [4.3, 8.5], [8.94, 12.7], [12.94, 18.5], [19.12, 22.0], [22.52, 23.9], [24.14, 27.3]];
const F = "'Silkscreen', monospace";
const C = {green: '#3ee06a', red: '#ff4b55', yellow: '#ffd23f', white: '#f4f7ff', blue: '#3a7bff', ink: '#050a18', violet: '#a54cff', grey: '#9fb0d6', wc: '#2bc46a', orange: '#ff8a5c'};
const W = 1080, FLOOR = 1640;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const pop = (t: number, at: number, d = 0.28) => (t < at ? 0 : interpolate(t, [at, at + d * 0.6, at + d], [0, 1.18, 1], clamp));
const ease = (t: number, a: number, d: number, from: number, to: number, e = Easing.out(Easing.cubic)) => interpolate(t, [a, a + d], [from, to], {...clamp, easing: e});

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

const Phone: React.FC<{src: string; w: number; h: number; glow?: string}> = ({src, w, h, glow}) => (
  <div style={{width: w, height: h, padding: 9, background: '#111', borderRadius: 30, border: `6px solid ${C.ink}`, boxShadow: `9px 9px 0 ${C.ink}${glow ? `, 0 0 44px 6px ${glow}` : ''}`}}>
    <div style={{width: '100%', height: '100%', borderRadius: 22, overflow: 'hidden'}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top'}} />
    </div>
  </div>
);


const PX = 40, PW = 1000, PH = 855;
/** photo du bas (cadre fin, dimensions exactes pour la loupe) */
const Pants: React.FC<{top: number; w?: number; filter?: string}> = ({top, w = PW, filter}) => (
  <div style={{position: 'absolute', left: (W - w) / 2, top, width: w, height: (w * PH) / PW, borderRadius: 14, overflow: 'hidden',
    boxShadow: `0 0 0 7px #dfe8ff, 0 0 0 12px ${C.ink}, 0 26px 60px rgba(0,0,0,.6)`}}>
    <Img src={staticFile('phenom5/pants.jpg')} style={{width: '100%', height: '100%', filter}} />
  </div>
);

const ZONES = [{at: T.tissu, fx: 0.735, fy: 0.5, label: 'TISSU GAUFRÉ'}, {at: T.cordon, fx: 0.547, fy: 0.15, label: 'CORDON SIGLÉ'},
  {at: T.swoosh, fx: 0.732, fy: 0.17, label: 'SWOOSH RÉFLÉCHISSANT'}];
const LPY = 300, R = 190, Z = 2.8;
const Loupe: React.FC<{t: number}> = ({t}) => {
  const keys: [number, number, number][] = [[T.regarde + 0.15, 1.2, 1.25], [T.tissu - 0.1, ZONES[0].fx, ZONES[0].fy]];
  ZONES.slice(1).forEach((z, i) => { keys.push([z.at - 0.4, ZONES[i].fx, ZONES[i].fy]); keys.push([z.at - 0.05, z.fx, z.fy]); });
  const ts = keys.map((k) => k[0]);
  const e = {...clamp, easing: Easing.inOut(Easing.cubic)};
  const fx = interpolate(t, ts, keys.map((k) => k[1]), e), fy = interpolate(t, ts, keys.map((k) => k[2]), e);
  const cx = PX + fx * PW, cy = LPY + fy * PH;
  const zoomHit = ZONES.find((z) => t >= z.at - 0.05 && t < z.at + 0.3);
  const s = zoomHit ? ease(t, zoomHit.at - 0.05, 0.3, 1.12, 1, Easing.out(Easing.back(2))) : 1;
  return <div style={{position: 'absolute', left: cx - R, top: cy - R, width: 2 * R, height: 2 * R, transform: `scale(${s})`}}>
    {/* manche */}
    <div style={{position: 'absolute', left: R * 1.55, top: R * 1.55, width: 70, height: 230, background: '#6b3f1f', border: `7px solid ${C.ink}`, borderRadius: 14,
      transform: 'rotate(-45deg)', transformOrigin: 'top center', boxShadow: `inset -10px 0 0 #8a5530`}} />
    <div style={{position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', border: `12px solid ${C.ink}`, boxShadow: `0 0 0 8px ${C.yellow}, 0 0 0 14px ${C.ink}, 0 0 60px 10px rgba(255,210,63,.5)`, background: '#000'}}>
      <Img src={staticFile('phenom5/pants.jpg')} style={{position: 'absolute', left: R - 12 - fx * PW * Z, top: R - 12 - fy * PH * Z, width: PW * Z, height: PH * Z,
        maxWidth: 'none', filter: 'contrast(1.25) brightness(1.15)'}} />
      <div style={{position: 'absolute', left: 40, top: 30, width: 120, height: 50, borderRadius: '50%', background: 'rgba(255,255,255,.28)', transform: 'rotate(-30deg)'}} />
    </div>
  </div>;
};

const Bar: React.FC<{t: number; at: number; label: string; val: string; pct: number; color: string; top: number}> = ({t, at, label, val, pct, color, top}) => {
  if (t < at) return null;
  return <div style={{position: 'absolute', left: 90, top, width: 900, transform: `translateX(${ease(t, at, 0.3, -1100, 0, Easing.out(Easing.back(1.2)))}px)`}}>
    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
      <Txt size={40} style={{textAlign: 'left'}}>{label}</Txt><Txt size={56} color={color}>{val}</Txt></div>
    <div style={{marginTop: 12, height: 70, border: `6px solid ${C.ink}`, background: '#0b1640', borderRadius: 10, boxShadow: `6px 6px 0 ${C.ink}`, overflow: 'hidden'}}>
      <div style={{height: '100%', width: `${Math.max(3, pct * ease(t, at + 0.15, 0.7, 0, 1) * 100)}%`, background: `repeating-linear-gradient(90deg, ${color} 0 26px, ${color}bb 26px 32px)`}} /></div>
  </div>;
};

const Stamp: React.FC<{t: number; at: number; text: string; color?: string; size?: number; rot?: number}> = ({t, at, text, color = C.red, size = 96, rot = -12}) => {
  if (t < at) return null;
  const s = ease(t, at, 0.22, 2.6, 1, Easing.in(Easing.quad));
  return <div style={{transform: `rotate(${rot}deg) scale(${s})`, opacity: ease(t, at, 0.1, 0, 1), padding: '10px 34px', border: `10px solid ${color}`, borderRadius: 14,
    background: 'rgba(255,255,255,.88)', boxShadow: `0 0 0 5px ${C.ink}, 10px 10px 0 5px ${C.ink}`}}>
    <div style={{fontFamily: F, fontWeight: 700, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap'}}>{text}</div></div>;
};

const Character: React.FC<{t: number; sc: number}> = ({t, sc}) => {
  const frame = useCurrentFrame();
  const talk = WORDS.some(([a, b]) => t >= a && t <= b) && Math.floor(frame / 4) % 2 === 0;
  let pose = sc === 2 ? (t < T.plat ? 'think' : 'point_r') : 'point_r';
  if ((t >= T.p75 && t < T.p75 + 0.9) || (t >= T.dm && t < T.dm + 0.9)) pose = 'cheer';
  const closed: Record<string, string> = {cheer: 'cheer_c', point_r: 'point_r_c', shrug: 'shrug_c'};
  let p = pose;
  if (!talk && closed[p]) p = closed[p];
  const hopAt = [T.p75, T.dm].find((a) => t >= a && t < a + 0.4);
  const hop = hopAt !== undefined ? Math.sin(((t - hopAt) / 0.4) * Math.PI) * 50 : 0;
  const bob = Math.floor(frame / 8) % 2 === 0 ? 0 : 5;
  const s = 0.72, w = 280 * s, h = 400 * s;
  return <div style={{position: 'absolute', left: 70, top: FLOOR - h + 6 + bob - hop, width: w, height: h}}>
    <Img src={staticFile(`phenom5/char_${p}.png`)} style={{width: w, height: h, imageRendering: 'pixelated'}} />
  </div>;
};

export const Phenom5: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const sc = SCENES.findIndex((a, i) => t >= a && t < SCENES[i + 1]);
  const cuts = SCENES.slice(1, 6);
  const cut = cuts.find((a) => t >= a && t < a + 0.3);
  const punch = cut !== undefined ? ease(t, cut, 0.3, 1.06, 1) : 1;
  const hits = [0.13, T.p80, T.v80, T.p75, T.dm];
  const flash = [...hits, ...cuts].reduce((m, a) => Math.max(m, t >= a && t < a + 0.1 ? 1 - (t - a) / 0.1 : 0), 0);
  const shake = [0.13, T.p80, T.v80, T.p75].some((a) => t >= a && t < a + 0.2) ? (random(frame) - 0.5) * 18 : 0;

  return (
    <AbsoluteFill style={{background: '#04071c', transform: `translate(${shake}px,${shake * 0.6}px) scale(${punch})`}}>
      <Stars gold={sc === 4 ? 0.6 : 0} />

      {/* 1 — hook split : annonce 5 € (entière) vs revendu 80 € */}
      {sc === 0 && <>
        <div style={{position: 'absolute', left: 30, top: 200, transform: `rotate(-2deg) scale(${ease(t, 0, 0.3, 1.08, 1)})`}}>
          <Phone src="phenom5/listing.jpg" w={470} h={1017} />
          <div style={{position: 'absolute', left: 10, top: 695, width: 104, height: 52, border: `6px solid ${C.yellow}`, borderRadius: 10,
            boxShadow: `0 0 0 3px ${C.ink}, 0 0 ${24 + 14 * Math.sin(frame / 3)}px ${C.yellow}`}} />
          <div style={{position: 'absolute', left: 0, width: 470, top: -28, display: 'flex', justifyContent: 'center'}}><Chip label="PAYÉ" bg={C.yellow} size={36} /></div>
        </div>
        {t >= 0.15 && <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
          <line x1={95} y1={955} x2={95 + (160 - 95) * ease(t, 0.15, 0.25, 0, 1)} y2={955 + (1270 - 955) * ease(t, 0.15, 0.25, 0, 1)}
            stroke={C.yellow} strokeWidth={8} strokeDasharray="18 12" /></svg>}
        <div style={{position: 'absolute', left: 60, top: 1270, transform: `scale(${pop(t, 0.3, 0.32)})`, transformOrigin: 'top left'}}>
          <div style={{width: 400, height: 160, borderRadius: 16, overflow: 'hidden', border: `8px solid ${C.yellow}`, boxShadow: `0 0 0 5px ${C.ink}, 8px 8px 0 5px ${C.ink}, 0 0 40px ${C.yellow}`}}>
            <Img src={staticFile('phenom5/price_crop.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'contrast(1.2) brightness(1.25)'}} /></div>
        </div>
        <div style={{position: 'absolute', left: 60, top: 470, transform: 'scale(0.72)', transformOrigin: 'top left'}}><Tag t={t} at={-0.12} v="5€" x={0} y={0} rot={-8} /></div>

        <div style={{position: 'absolute', left: 560, top: 200, transform: `rotate(2deg) scale(${ease(t, 0, 0.3, 1.08, 1)})`}}>
          <Phone src="phenom5/vinted.jpg" w={480} h={767} glow={t >= T.p80 ? C.green : undefined} />
          <div style={{position: 'absolute', left: 0, width: 480, top: -28, display: 'flex', justifyContent: 'center'}}><Chip label="REVENDU" bg={C.green} size={36} /></div>
          <div style={{position: 'absolute', left: 0, width: 480, top: 300, display: 'flex', justifyContent: 'center'}}><Stamp t={t} at={T.p80} text="VENDU 80€" size={62} /></div>
        </div>
        {t >= 1.9 && <div style={{position: 'absolute', left: 640, top: 1030, transform: `scale(${pop(t, 1.9, 0.35)}) rotate(-6deg)`}}>
          <div style={{padding: '6px 34px', background: C.green, border: `7px solid ${C.ink}`, borderRadius: 18, boxShadow: `9px 9px 0 ${C.ink}, 0 0 50px ${C.green}`}}>
            <div style={{fontFamily: F, fontWeight: 700, fontSize: 130, color: C.ink, lineHeight: 1}}>×16</div></div></div>}
        <Center top={60}><Txt size={64} color={C.yellow}>{t < T.p80 ? '5€...' : '5€ → 80€ 🤯'}</Txt></Center>
        {t >= T.meme && <Center top={1480} s={pop(t, T.meme, 0.32)} rot={-2}><Chip label="= LE MÊME PHENOM ÉLITE" bg={C.white} size={46} /></Center>}
      </>}

      {/* 2 — payé 5, revendu 80 sur Vinted en moins d'un jour */}
      {sc === 1 && <>
        <div style={{transform: `translateY(${ease(t, T.paye, 0.3, 200, 0)}px)`, opacity: ease(t, T.paye, 0.2, 0, 1)}}><Pants top={150} w={900} /></div>
        {t >= T.cinq - 0.1 && <div style={{position: 'absolute', left: 0, width: W, top: 960, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 24}}>
          <PriceBox label="PAYÉ" value="5€" color={C.grey} s={pop(t, T.cinq - 0.1)} w={360} />
          <Txt size={90} color={C.yellow} style={{opacity: ease(t, T.revendu, 0.2, 0, 1)}}>→</Txt>
          <PriceBox label="REVENDU" value="80€" color={C.green} s={pop(t, T.v80)} w={360} glow={t >= T.v80} /></div>}
        {t >= T.vinted && <Center top={1220} s={pop(t, T.vinted)} rot={2}><Chip label="📱 SUR VINTED" bg="#4ec3c9" size={52} /></Center>}
        {t >= T.jour && <Center top={1360} s={pop(t, T.jour)} rot={-2}><Chip label="⏱ EN MOINS D'UN JOUR" bg={C.yellow} size={56} /></Center>}
      </>}

      {/* 3 — le secret : valeur perçue */}
      {sc === 2 && <>
        <Center top={130} s={pop(t, T.secret, 0.3)} rot={-2}><Txt size={96}>LE SECRET ? 🤫</Txt></Center>
        {t >= T.plat && <Center top={330} s={pop(t, T.plat)}><Chip label="🌍 DES PLATEFORMES" bg={C.blue} fg="#fff" size={56} /></Center>}
        <Typed text="OÙ PERSONNE NE CONNAÎT" at={T.personne} t={t} size={48} top={470} />
        {t >= T.valeur && <Center top={550} s={pop(t, T.valeur)} rot={-3}><Chip label="SA VRAIE VALEUR" bg={C.yellow} size={60} /></Center>}
        <Bar t={t} at={T.personne} label="🌍 LÀ-BAS" val="5€" pct={0.06} color={C.red} top={730} />
        <Bar t={t} at={T.valeur} label="🇫🇷 EN FRANCE" val="80€" pct={1} color={C.green} top={910} />
      </>}

      {/* 4 — loupe sur la matière */}
      {sc === 3 && <>
        <Typed text="REGARDE LA MATIÈRE 🔍" at={T.regarde} t={t} size={62} top={150} color={C.yellow} />
        <div style={{position: 'absolute', left: 0, top: 0, width: W, height: 1920, transform: `translateY(${ease(t, T.regarde, 0.35, 120, 0)}px)`, opacity: ease(t, T.regarde, 0.2, 0, 1)}}>
          <Pants top={LPY} filter="brightness(.72)" /></div>
        <Loupe t={t} />
        {ZONES.map((z, k) => t >= z.at ? <div key={k} style={{position: 'absolute', left: 90, top: 1215 + k * 82, display: 'flex', alignItems: 'center', gap: 22,
          transform: `translateX(${ease(t, z.at, 0.3, -900, 0, Easing.out(Easing.back(1.3)))}px)`}}>
          <div style={{width: 62, height: 62, background: C.green, border: `5px solid ${C.ink}`, borderRadius: 10, boxShadow: `4px 4px 0 ${C.ink}`,
            fontFamily: F, fontWeight: 700, fontSize: 44, color: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>✓</div>
          <Txt size={44} style={{textAlign: 'left', whiteSpace: 'nowrap'}}>{z.label}</Txt></div> : null)}
        {t >= T.bonne && <Center top={1490} s={pop(t, T.bonne, 0.32)} rot={-3}><Chip label="✅ LA BONNE MATIÈRE" bg={C.green} size={58} /></Center>}
        <Sparkles t={t} at={T.bonne} cx={W / 2} cy={1530} />
      </>}

      {/* 5 — résultat +75 €, et c'est pas la première fois */}
      {sc === 4 && <>
        <Typed text="RÉSULTAT :" at={T.res} t={t} size={64} top={140} color={C.yellow} />
        {t >= T.p75 && <Center top={240} s={pop(t, T.p75, 0.35)}><Txt size={220} color={C.green} style={{textShadow: `12px 12px 0 ${C.ink}, 0 0 70px rgba(62,224,106,.8)`}}>+75€</Txt></Center>}
        {t >= T.benef && <Center top={500} s={pop(t, T.benef)} rot={-2}><Chip label="💰 DE BÉNEF" bg={C.yellow} size={56} /></Center>}
        {t >= T.piece && <Center top={630} s={pop(t, T.piece)} rot={2}><Chip label="SUR UNE SEULE PIÈCE" bg={C.white} size={50} /></Center>}
        <Coins t={t} at={T.p75} />
        {t >= T.fois && <>
          <Center top={800} s={pop(t, T.fois, 0.3)}><Txt size={50}>ET C'EST PAS LA 1ÈRE FOIS 👀</Txt></Center>
          <div style={{position: 'absolute', left: 0, top: 0, width: W, height: 1920, transform: `scale(${pop(t, T.fois + 0.15, 0.35)}) rotate(-3deg)`, transformOrigin: '50% 1150px'}}>
            <div style={{position: 'absolute', left: (W - 520) / 2, top: 920, width: 520, height: 453, borderRadius: 14, overflow: 'hidden',
              boxShadow: `0 0 0 7px #dfe8ff, 0 0 0 12px ${C.ink}, 0 26px 60px rgba(0,0,0,.6)`}}>
              <Img src={staticFile('phenom250/pants.jpg')} style={{width: '100%', height: '100%'}} /></div>
            <div style={{position: 'absolute', left: 0, width: W, top: 1330, display: 'flex', justifyContent: 'center'}}><Chip label="2,50€ → 80€" bg={C.green} size={50} /></div>
          </div>
        </>}
      </>}

      {/* 6 — CTA DM */}
      {sc === 5 && <>
        <Typed text="TU VEUX SAVOIR OÙ ?" at={T.si} t={t} size={62} top={230} color={C.yellow} />
        {t >= T.dm && <Center top={430} s={pop(t, T.dm, 0.35)}>
          <div style={{padding: '24px 50px', borderRadius: 40, background: 'linear-gradient(135deg,#5b6cff,#c13cff)', border: `6px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}, 0 0 60px rgba(150,90,255,.7)`}}>
            <Txt size={74} style={{whiteSpace: 'nowrap'}}>💬 ÉCRIS-MOI EN DM</Txt></div></Center>}
        {t >= T.plan && <Center top={660} s={pop(t, T.plan, 0.32)} rot={-2}><Chip label="📋 JE TE MONTRE MON PLAN" bg={C.yellow} size={54} /></Center>}
        <div style={{position: 'absolute', left: 0, top: 0, width: W, height: 1920, transform: `scale(${pop(t, T.si + 0.2, 0.35)}) rotate(3deg)`, transformOrigin: '50% 1050px'}}>
          <Pants top={850} w={560} />
          <div style={{position: 'absolute', left: 0, width: W, top: 1140, display: 'flex', justifyContent: 'center'}}><Chip label="5€ → 80€" bg={C.green} size={46} /></div>
        </div>
      </>}

      {(sc === 2 || sc === 4 || sc === 5) && <Character t={t} sc={sc} />}
      <div style={{position: 'absolute', left: 0, top: 0, height: 10, width: (W * frame) / durationInFrames, background: C.yellow, boxShadow: `0 0 14px ${C.yellow}`}} />
      {cuts.map((a, i) => t >= a - 0.1 && t < a + 0.28 ? (
        <div key={i} style={{position: 'absolute', top: 0, height: 1920, width: 260, left: interpolate(t, [a - 0.1, a + 0.28], [W + 40, -320]),
          transform: 'skewX(-14deg)', background: `linear-gradient(90deg,transparent,${C.yellow}cc,#fff,${C.yellow}cc,transparent)`, opacity: 0.45}} />) : null)}
      <AbsoluteFill style={{pointerEvents: 'none', backgroundImage: 'repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0 2px,transparent 2px 5px)', boxShadow: 'inset 0 0 240px rgba(0,0,0,.55)'}} />
      {flash > 0 && <AbsoluteFill style={{background: '#fff', opacity: flash * 0.4}} />}
    </AbsoluteFill>
  );
};
