// « Mes personal shoppers » — hook : bas Division 60 € + vestes 50 €/u (prix annoncés par l'utilisateur), 2 contacts WeChat floutés
// (pseudo, photo, ID, région, chaîne), explication du personal shopper, CTA groupe. DA pixel nuit étoilée, ~17,4 s.
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';

const F = "'Silkscreen', monospace";
const C = {green: '#3ee06a', red: '#ff4b55', yellow: '#ffd23f', white: '#f4f7ff', blue: '#3a7bff', ink: '#050a18', violet: '#a54cff', grey: '#9fb0d6', wc: '#2bc46a', orange: '#ff8a5c'};
const W = 1080, FLOOR = 1640;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const pop = (t: number, at: number, d = 0.28) => (t < at ? 0 : interpolate(t, [at, at + d * 0.6, at + d], [0, 1.18, 1], clamp));
const ease = (t: number, a: number, d: number, from: number, to: number, e = Easing.out(Easing.cubic)) => interpolate(t, [a, a + d], [from, to], {...clamp, easing: e});

// Timings (s) — projects/shoppers/audio/words.json
export const T = {div: 1.02, p60: 1.74, vestes: 3.12, p50: 3.6, shop: 5.16, what: 6.28, cherche: 8.12, sites: 9.58, envoie: 10.98,
  miens: 11.92, wc: 12.92, grp: 14.76, bio: 15.54};
const SCENES = [0, T.what, T.miens, 13.74, 99];
const WORDS: [number, number][] = [[0, 5.9], [6.28, 11.6], [11.92, 13.3], [13.74, 16.1]];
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
  let pose = sc === 1 ? 'think' : 'point_r';
  if ((t >= T.wc && t < T.wc + 0.8) || (t >= T.bio && t < T.bio + 0.8)) pose = 'cheer';
  const closed: Record<string, string> = {cheer: 'cheer_c', point_r: 'point_r_c'};
  let p = pose;
  if (!talk && closed[p]) p = closed[p];
  const hopAt = [T.wc, T.bio].find((a) => t >= a && t < a + 0.4);
  const hop = hopAt !== undefined ? Math.sin(((t - hopAt) / 0.4) * Math.PI) * 50 : 0;
  const bob = Math.floor(frame / 8) % 2 === 0 ? 0 : 5;
  const s = 0.72, w = 280 * s, h = 400 * s;
  return <div style={{position: 'absolute', left: 70, top: FLOOR - h + 6 + bob - hop, width: w, height: h}}>
    <Img src={staticFile(`shoppers/char_${p}.png`)} style={{width: w, height: h, imageRendering: 'pixelated'}} />
  </div>;
};

const Phone: React.FC<{src: string; w: number; h: number; glow?: string}> = ({src, w, h, glow}) => (
  <div style={{width: w, height: h, padding: 9, background: '#111', borderRadius: 30, border: `6px solid ${C.ink}`, boxShadow: `9px 9px 0 ${C.ink}${glow ? `, 0 0 44px 6px ${glow}` : ''}`}}>
    <div style={{width: '100%', height: '100%', borderRadius: 22, overflow: 'hidden'}}>
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top'}} />
    </div>
  </div>
);

/** étape du schéma « personal shopper » */
const Step: React.FC<{t: number; at: number; icon: string; label: string; top: number; color: string}> = ({t, at, icon, label, top, color}) => {
  if (t < at) return null;
  return <div style={{position: 'absolute', left: 230, width: W - 300, top, display: 'flex', alignItems: 'center', gap: 22,
    transform: `translateX(${ease(t, at, 0.3, 700, 0, Easing.out(Easing.back(1.3)))}px)`}}>
    <div style={{width: 130, height: 130, borderRadius: 24, background: color, border: `6px solid ${C.ink}`, boxShadow: `6px 6px 0 ${C.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 74}}>{icon}</div>
    <Txt size={44} style={{textAlign: 'left'}}>{label}</Txt>
  </div>;
};

export const PersonalShoppers: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const sc = SCENES.findIndex((a, i) => t >= a && t < SCENES[i + 1]);
  const cuts = SCENES.slice(1, 4);
  const cut = cuts.find((a) => t >= a && t < a + 0.3);
  const punch = cut !== undefined ? ease(t, cut, 0.3, 1.06, 1) : 1;
  const hits = [T.p60, T.p50, T.shop, T.wc];
  const flash = [...hits, ...cuts].reduce((m, a) => Math.max(m, t >= a && t < a + 0.1 ? 1 - (t - a) / 0.1 : 0), 0);
  const shake = [0.06, 0.45, T.p60, T.p50, T.shop].some((a) => t >= a && t < a + 0.2) ? (random(frame) - 0.5) * 18 : 0;

  return (
    <AbsoluteFill style={{background: '#04071c', transform: `translate(${shake}px,${shake * 0.6}px) scale(${punch})`}}>
      <Stars gold={sc === 3 && t >= T.grp ? 0.5 : 0} />

      {/* 1 — hook : les 2 trouvailles + prix, puis slam des 2 contacts WeChat */}
      {sc === 0 && <>
        <Center top={30} s={ease(t, 0, 0.18, 1.3, 1)}><Txt size={64} color={C.yellow}>J'AI TROUVÉ ÇA 👀</Txt></Center>
        <div style={{position: 'absolute', left: 30, top: 150, transform: `rotate(-3deg) scale(${ease(t, 0, 0.3, 1.15, 1) * (t >= T.div && t < T.div + 0.25 ? ease(t, T.div, 0.25, 1.05, 1) : 1)}) translateY(0px)`}}>
          <Photo src="shoppers/division.jpg" w={500} h={680} />
          <div style={{position: 'absolute', left: 0, width: 500, top: -28, display: 'flex', justifyContent: 'center'}}><Chip label="BAS DIVISION" bg="#dfe8ff" size={34} /></div>
          <div style={{position: 'absolute', left: -10, top: 420, transform: `scale(${t >= T.p60 && t < T.p60 + 0.3 ? ease(t, T.p60, 0.3, 1.3, 1) : 1})`, transformOrigin: 'top left'}}>
            <Tag t={t} at={0.06} v="60€" x={0} y={0} rot={-8} /></div>
        </div>
        <div style={{position: 'absolute', left: 545, top: 250, transform: `rotate(3deg) translateX(${ease(t, 0, 0.3, 500, 0, Easing.out(Easing.back(1.2)))}px) scale(${t >= T.vestes && t < T.vestes + 0.25 ? ease(t, T.vestes, 0.25, 1.06, 1) : 1}) translateY(0px)`}}>
          <Photo src="shoppers/vestes.jpg" w={505} h={672} />
          <div style={{position: 'absolute', left: 0, width: 505, top: -28, display: 'flex', justifyContent: 'center'}}><Chip label="VESTES NIKE" bg="#dfe8ff" size={34} /></div>
          {t >= T.p50 - 0.25 && <div style={{position: 'absolute', left: 20, top: 440}}><Tag t={t} at={T.p50 - 0.25} v="50€" x={0} y={0} rot={7} bg={C.orange} />
            <div style={{position: 'absolute', left: 250, top: 150, transform: `scale(${pop(t, T.p50 + 0.1)})`}}><Chip label="/UNITÉ" bg={C.white} size={30} /></div></div>}
        </div>
        {[0, 1].map((k) => <div key={k} style={{position: 'absolute', left: k ? 580 : 60, top: 1000, transform: `translateY(${ease(t, 0.2 + k * 0.15, 0.28, 900, 0, Easing.out(Easing.back(1.4)))}px) rotate(${k ? 6 : -6}deg) scale(${t >= T.shop && t < T.shop + 0.3 ? ease(t, T.shop, 0.3, 1.12, 1) : 1})`}}>
          <Phone src={k ? 'shoppers/contact2.jpg' : 'shoppers/contact1.jpg'} w={420} h={540} glow={t >= T.shop ? C.wc : undefined} />
          <div style={{position: 'absolute', left: 0, width: 420, top: -26, display: 'flex', justifyContent: 'center'}}><Chip label={`WECHAT ${k + 1}`} bg={C.wc} size={30} /></div></div>)}
        {t >= T.shop + 0.3 && <Center top={1450} s={pop(t, T.shop, 0.35)} rot={-3}><Chip label="📱 MES PERSONAL SHOPPERS" bg={C.yellow} size={50} /></Center>}
      </>}

      {/* 2 — un personal shopper, c'est quoi ? */}
      {sc === 1 && <>
        <Typed text="UN PERSONAL SHOPPER" at={T.what} t={t} size={58} top={150} color={C.yellow} />
        <Typed text="C'EST QUOI ?" at={T.what + 0.4} t={t} size={80} top={240} />
        <Step t={t} at={7.56} icon="🧑" label={'QUELQU\'UN\nLÀ-BAS'} top={430} color={C.wc} />
        <Step t={t} at={T.cherche} icon="🔍" label="CHERCHE DES RUNNINGS POUR TOI" top={630} color={C.yellow} />
        <Step t={t} at={T.sites} icon="🌐" label="SUR LES SITES D'OCCASION DE SON PAYS" top={830} color="#dfe8ff" />
        <Step t={t} at={T.envoie} icon="📦" label="ET TE LES ENVOIE" top={1030} color={C.orange} />
        {[7.56, T.cherche, T.sites].map((a, k) => t >= a + 0.3 ? <div key={k} style={{position: 'absolute', left: 285, top: 575 + k * 200, width: 20, height: 46 * ease(t, a + 0.3, 0.3, 0, 1),
          background: `repeating-linear-gradient(180deg, ${C.white} 0 10px, transparent 10px 18px)`}} /> : null)}
      </>}

      {/* 3 — les miens : contacts WeChat */}
      {sc === 2 && <>
        <Typed text="LES MIENS ?" at={T.miens} t={t} size={86} top={170} color={C.yellow} />
        {[0, 1].map((k) => <div key={k} style={{position: 'absolute', left: k ? 560 : 80, top: 360, transform: `scale(${pop(t, T.miens + 0.15 + k * 0.12, 0.35)}) rotate(${k ? 4 : -4}deg)`}}>
          <Phone src={k ? 'shoppers/contact2.jpg' : 'shoppers/contact1.jpg'} w={440} h={600} glow={t >= T.wc ? C.wc : undefined} /></div>)}
        {t >= T.wc && <Center top={1050} s={pop(t, T.wc, 0.35)} rot={-3}><Chip label="💬 DES CONTACTS WECHAT" bg={C.wc} size={58} /></Center>}
      </>}

      {/* 4 — CTA : tous dans le groupe */}
      {sc === 3 && <>
        <Typed text="JE LES AI TOUS MIS" at={13.74} t={t} size={60} top={200} />
        <div style={{position: 'absolute', left: W / 2 - 250, top: 330, display: 'flex', gap: 20, transform: `scale(${ease(t, 13.74, 0.6, 1, 0.55)})`, transformOrigin: 'top center',
          opacity: ease(t, T.grp - 0.1, 0.3, 1, 0)}}>
          {[1, 2].map((k) => <Phone key={k} src={`shoppers/contact${k}.jpg`} w={240} h={320} />)}</div>
        {t >= T.grp - 0.15 && <Center top={380} s={pop(t, T.grp - 0.15, 0.35)} rot={-3}><Chip label="🔒 DANS MON GROUPE PRIVÉ" bg={C.violet} fg="#fff" size={54} /></Center>}
        {t >= T.bio && <>
          <Center top={600} s={pop(t, T.bio, 0.35)}>
            <div style={{padding: '22px 56px', borderRadius: 40, background: 'linear-gradient(135deg,#5b6cff,#c13cff)', border: `6px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}, 0 0 60px rgba(150,90,255,.7)`}}>
              <Txt size={96} style={{whiteSpace: 'nowrap'}}>LIEN EN BIO</Txt></div></Center>
          <Center top={820} s={1 + 0.08 * Math.sin(frame / 4)}><Txt size={100} color={C.yellow}>▲ ▲ ▲</Txt></Center>
        </>}
      </>}

      {sc > 0 && <Character t={t} sc={sc} />}
      <div style={{position: 'absolute', left: 0, top: 0, height: 10, width: (W * frame) / durationInFrames, background: C.yellow, boxShadow: `0 0 14px ${C.yellow}`}} />
      {cuts.map((a, i) => t >= a - 0.1 && t < a + 0.28 ? (
        <div key={i} style={{position: 'absolute', top: 0, height: 1920, width: 260, left: interpolate(t, [a - 0.1, a + 0.28], [W + 40, -320]),
          transform: 'skewX(-14deg)', background: `linear-gradient(90deg,transparent,${C.yellow}cc,#fff,${C.yellow}cc,transparent)`, opacity: 0.45}} />) : null)}
      <AbsoluteFill style={{pointerEvents: 'none', backgroundImage: 'repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0 2px,transparent 2px 5px)', boxShadow: 'inset 0 0 240px rgba(0,0,0,.55)'}} />
      {flash > 0 && <AbsoluteFill style={{background: '#fff', opacity: flash * 0.4}} />}
    </AbsoluteFill>
  );
};
