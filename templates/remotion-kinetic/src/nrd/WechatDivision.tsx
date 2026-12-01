// « Division à 60 € sur WeChat » — capture du contact (pseudo, photo et ID floutés), seconde main, valeur perçue, 60 € → 180 €.
// Prix et provenance = déclarations de l'utilisateur. Photo du bas : Division araignée authentique de la vidéo legit check (illustration du modèle).
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';

const F = "'Silkscreen', monospace";
const C = {green: '#3ee06a', red: '#ff4b55', yellow: '#ffd23f', white: '#f4f7ff', blue: '#3a7bff', ink: '#050a18', violet: '#a54cff', grey: '#9fb0d6', wc: '#2bc46a'};
const W = 1080, FLOOR = 1640;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const pop = (t: number, at: number, d = 0.28) => (t < at ? 0 : interpolate(t, [at, at + d * 0.6, at + d], [0, 1.18, 1], clamp));
const ease = (t: number, a: number, d: number, from: number, to: number, e = Easing.out(Easing.cubic)) => interpolate(t, [a, a + d], [from, to], {...clamp, easing: e});
const count = (t: number, at: number, v: number, d = 0.7) => Math.round(v * ease(t, at, d, 0, 1));

// Timings (s) — projects/wechat-division/audio/words.json
export const T = {div: 0.78, p60: 2.06, wc: 3.74, msg: 4.9, priv: 6.14, chin: 6.44, labas: 7.1, shop: 7.84, sec: 9.7, chez: 10.42, occ: 11.86,
  fr: 12.56, p180: 14.18, ben: 15.32, cont: 16.82, ici: 18.28, grp: 18.82, priv2: 19.38, bio: 19.98};
const SCENES = [0, T.msg, T.labas, T.fr, T.cont, T.grp, 99];
const WORDS: [number, number][] = [[0, 2.9], [3.18, 4.4], [4.9, 6.8], [7.1, 10.2], [10.42, 12.3], [12.56, 16.6], [16.82, 18.5], [18.82, 20.4]];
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

/** jauge pixel horizontale */
const Gauge: React.FC<{t: number; at: number; label: string; v: number; color: string; top: number}> = ({t, at, label, v, color, top}) => {
  if (t < at) return null;
  const k = ease(t, at, 0.7, 0, v, Easing.out(Easing.back(1.6)));
  const cells = 12, on = Math.round(k * cells);
  return <div style={{position: 'absolute', left: 120, width: W - 240, top, opacity: ease(t, at, 0.12, 0, 1)}}>
    <div style={{fontFamily: F, fontWeight: 700, fontSize: 40, color: C.white, letterSpacing: 2, textShadow: `3px 3px 0 ${C.ink}`, marginBottom: 12}}>{label}</div>
    <div style={{display: 'flex', gap: 8, padding: 10, background: 'rgba(5,10,24,.7)', border: `5px solid ${C.ink}`, borderRadius: 10, boxShadow: `6px 6px 0 ${C.ink}`}}>
      {Array.from({length: cells}).map((_, i) => <div key={i} style={{flex: 1, height: 56, borderRadius: 3, background: i < on ? color : '#1d2a52',
        boxShadow: i < on ? `0 0 14px ${color}` : 'none'}} />)}
    </div>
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

const Character: React.FC<{t: number; sc: number}> = ({t, sc}) => {
  const frame = useCurrentFrame();
  const talk = WORDS.some(([a, b]) => t >= a && t <= b) && Math.floor(frame / 4) % 2 === 0;
  let pose = 'point_r';
  if ((t >= T.p60 && t < T.p60 + 0.8) || (t >= T.ben && t < T.cont)) pose = 'cheer';
  else if (sc === 1 || sc === 4) pose = 'think';
  else if (t >= T.chez && t < T.fr) pose = 'shrug';
  const closed: Record<string, string> = {cheer: 'cheer_c', shrug: 'shrug_c', point_r: 'point_r_c'};
  let p = pose;
  if (!talk && closed[p]) p = closed[p];
  const hopAt = [T.p60, T.p180, T.ben, T.bio].find((a) => t >= a && t < a + 0.4);
  const hop = hopAt !== undefined ? Math.sin(((t - hopAt) / 0.4) * Math.PI) * 50 : 0;
  const bob = Math.floor(frame / 8) % 2 === 0 ? 0 : 5;
  const s = 0.72, w = 280 * s, h = 400 * s;
  return <div style={{position: 'absolute', left: 70, top: FLOOR - h + 6 + bob - hop, width: w, height: h}}>
    <Img src={staticFile(`wechat/char_${p}.png`)} style={{width: w, height: h, imageRendering: 'pixelated'}} />
  </div>;
};

const Phone: React.FC<{w: number; h: number; glow?: string}> = ({w, h, glow}) => (
  <div style={{width: w, height: h, padding: 10, background: '#111', borderRadius: 34, border: `6px solid ${C.ink}`, boxShadow: `10px 10px 0 ${C.ink}${glow ? `, 0 0 50px 8px ${glow}` : ''}`}}>
    <div style={{width: '100%', height: '100%', borderRadius: 24, overflow: 'hidden'}}>
      <Img src={staticFile('wechat/contact.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top'}} />
    </div>
  </div>
);

export const WechatDivision: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const sc = SCENES.findIndex((a, i) => t >= a && t < SCENES[i + 1]);
  const cuts = SCENES.slice(1, 6);
  const cut = cuts.find((a) => t >= a && t < a + 0.3);
  const punch = cut !== undefined ? ease(t, cut, 0.3, 1.06, 1) : 1;
  const hits = [T.p60, T.p180, T.ben, T.ici];
  const flash = [...hits, ...cuts].reduce((m, a) => Math.max(m, t >= a && t < a + 0.1 ? 1 - (t - a) / 0.1 : 0), 0);
  const shake = [0.08, T.p60, 3.4, T.ben].some((a) => t >= a && t < a + 0.2) ? (random(frame) - 0.5) * 18 : 0;
  const gold = sc === 3 && t >= T.ben ? ease(t, T.ben, 0.3, 0, 0.9) : 0;

  return (
    <AbsoluteFill style={{background: '#04071c', transform: `translate(${shake}px,${shake * 0.6}px) scale(${punch})`}}>
      <Stars gold={gold} />

      {/* 1 — hook « cash » : photo plein cadre + 60 € dès la frame 0, teaser 180 €, slam de la capture WeChat */}
      {sc === 0 && <>
        <Center top={34} s={ease(t, 0, 0.18, 1.3, 1)}><Txt size={72} color={C.yellow}>LE DIVISION 🕸</Txt></Center>
        <div style={{position: 'absolute', left: W / 2 - 460, top: 150, transform: `rotate(-2deg) scale(${ease(t, 0, 0.3, 1.18, 1) * (t >= T.div && t < T.div + 0.25 ? ease(t, T.div, 0.25, 1.05, 1) : 1)}) translateY(${t >= 3.18 ? ease(t, 3.18, 0.3, 0, -40) : 0}px)`}}>
          <Photo src="wechat/division.jpg" w={920} h={1180} />
          <div style={{position: 'absolute', left: -30, top: 20, transform: `scale(${1.2 * (t >= T.p60 && t < T.p60 + 0.3 ? ease(t, T.p60, 0.3, 1.3, 1) : 1)})`, transformOrigin: 'top left'}}>
            <Tag t={t} at={0.05} v="60€" x={0} y={0} rot={-8} /></div>
          </div>
        {t >= T.p60 && <div style={{position: 'absolute', left: 30, top: 1370, transform: `scale(${pop(t, T.p60 + 0.1, 0.35)}) rotate(-4deg)`}}><Chip label="🇫🇷 REVENTE 180€" bg={C.green} size={46} /></div>}
        {t >= 3.18 && <div style={{position: 'absolute', left: 640, top: 1040, transform: `translateY(${ease(t, 3.18, 0.28, 900, 0, Easing.out(Easing.back(1.4)))}px) rotate(6deg)`}}>
          <Phone w={400} h={520} glow={C.wc} />
          <div style={{position: 'absolute', left: 0, width: 400, top: -26, display: 'flex', justifyContent: 'center'}}><Chip label="📱 SUR WECHAT" bg={C.wc} size={34} /></div>
        </div>}
      </>}

      {/* 2 — WeChat = messagerie privée chinoise */}
      {sc === 1 && <>
        <Typed text="WECHAT, C'EST" at={T.msg} t={t} size={70} top={220} />
        <Center top={360} s={pop(t, T.msg + 0.3, 0.4)}>
          <div style={{position: 'relative', width: 360, height: 300}}>
            <div style={{position: 'absolute', left: 0, top: 0, width: 260, height: 190, borderRadius: 100, background: C.wc, border: `7px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}`}}>
              <div style={{position: 'absolute', left: 70, top: 72, width: 24, height: 24, borderRadius: 12, background: C.ink}} />
              <div style={{position: 'absolute', left: 150, top: 72, width: 24, height: 24, borderRadius: 12, background: C.ink}} /></div>
            <div style={{position: 'absolute', left: 130, top: 110, width: 220, height: 160, borderRadius: 90, background: '#e9f8ee', border: `7px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}`}}>
              <div style={{position: 'absolute', left: 60, top: 60, width: 20, height: 20, borderRadius: 10, background: C.ink}} />
              <div style={{position: 'absolute', left: 130, top: 60, width: 20, height: 20, borderRadius: 10, background: C.ink}} /></div>
          </div>
        </Center>
        {t >= T.msg + 0.6 && <Center top={720} s={pop(t, T.msg + 0.6, 0.35)} rot={-2}><Chip label="💬 UNE MESSAGERIE" bg="#dfe8ff" size={56} /></Center>}
        {t >= T.priv && <Center top={850} s={pop(t, T.priv, 0.35)} rot={2}><Chip label="🔒 PRIVÉE" bg={C.violet} fg="#fff" size={60} /></Center>}
        {t >= T.chin && <Center top={985} s={pop(t, T.chin, 0.35)} rot={-2}><Chip label="🇨🇳 CHINOISE" bg={C.red} fg="#fff" size={60} /></Center>}
      </>}

      {/* 3 — personal shopper, seconde main, valeur perçue */}
      {sc === 2 && <>
        <Typed text="LÀ-BAS, J'AI UN" at={T.labas} t={t} size={60} top={110} />
        {t >= T.shop && <Center top={200} s={pop(t, T.shop, 0.35)} rot={-2}><Chip label="🛍 PERSONAL SHOPPER" bg={C.wc} size={54} /></Center>}
        <div style={{position: 'absolute', left: W / 2 - 240, top: 340, transform: `rotate(-2deg) scale(${pop(t, T.shop + 0.2, 0.35)})`}}>
          <Photo src="wechat/division.jpg" w={480} h={600} filter={t >= T.chez ? `grayscale(${ease(t, T.chez, 0.4, 0, 0.85)})` : undefined} />
          <div style={{position: 'absolute', left: 0, width: 480, top: 250, display: 'flex', justifyContent: 'center'}}><Stamp t={t} at={T.sec} text="SECONDE MAIN" color={C.yellow} size={50} /></div>
        </div>
        {t >= T.chez && <Gauge t={t} at={T.chez + 0.2} label="🇨🇳 CHEZ LUI" v={0.2} color={C.red} top={1000} />}
        {t >= T.occ && <div style={{position: 'absolute', left: 250, width: W - 290, top: 1230, display: 'flex', justifyContent: 'center', transform: `scale(${pop(t, T.occ, 0.35)}) rotate(-2deg)`}}>
          <Chip label="UN BAS D'OCCASION 🥱" bg="#9fb0d6" size={40} /></div>}
      </>}

      {/* 4 — en France : 180 €, +120 € */}
      {sc === 3 && <>
        <Typed text="EN FRANCE ?" at={T.fr} t={t} size={90} top={140} color={C.yellow} />
        <div style={{position: 'absolute', left: W / 2 - 230, top: 300, transform: `rotate(2deg) scale(${pop(t, T.fr + 0.1, 0.35)})`}}>
          <Photo src="wechat/division.jpg" w={460} h={580} glow={t >= T.p180 ? C.green : undefined} /></div>
        <Gauge t={t} at={T.fr + 0.5} label="🇫🇷 CHEZ NOUS" v={1} color={C.green} top={930} />
        <div style={{position: 'absolute', left: 0, width: W, top: 1130, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26}}>
          <PriceBox label="PAYÉ" value="60€" color="#dfe8ff" w={300} />
          <Txt size={64} color={C.yellow}>→</Txt>
          <PriceBox label="REVENTE" value={t >= T.p180 - 0.3 ? `${count(t, T.p180 - 0.3, 180, 0.5)}€` : '???'} color={t >= T.p180 ? C.green : '#2a3a66'} fg={t >= T.p180 ? C.ink : C.white} glow={t >= T.p180} w={340} />
        </div>
        {t >= T.ben && <div style={{position: 'absolute', left: 0, width: W, top: 560, display: 'flex', justifyContent: 'center'}}><Stamp t={t} at={T.ben} text="+120€ DE BÉNEF" color={C.green} size={76} rot={-8} /></div>}
        <Coins t={t} at={T.ben} dur={1.4} n={22} />
      </>}

      {/* 5 — contact : pas ici */}
      {sc === 4 && <>
        <Typed text="SON CONTACT" at={T.cont} t={t} size={76} top={230} />
        <div style={{position: 'absolute', left: W / 2 - 200, top: 380, transform: `rotate(-3deg) scale(${pop(t, T.cont + 0.2, 0.35)})`, filter: t >= T.ici ? 'blur(6px) brightness(.6)' : 'none'}}>
          <Phone w={400} h={500} /></div>
        {t >= T.ici && <Center top={520} s={pop(t, T.ici, 0.3)}><Txt size={170}>🔒</Txt></Center>}
        {t >= T.ici && <Center top={960} s={pop(t, T.ici + 0.1, 0.3)} rot={-4}><Chip label="❌ PAS ICI" bg={C.red} fg="#fff" size={70} /></Center>}
      </>}

      {/* 6 — CTA */}
      {sc === 5 && <>
        <Typed text="IL EST DANS" at={T.grp} t={t} size={70} top={260} />
        {t >= T.priv2 - 0.15 && <Center top={390} s={pop(t, T.priv2 - 0.15, 0.35)} rot={-3}><Chip label="🔒 MON GROUPE PRIVÉ" bg={C.violet} fg="#fff" size={62} /></Center>}
        {t >= T.bio && <>
          <Center top={620} s={pop(t, T.bio, 0.35)}>
            <div style={{padding: '22px 56px', borderRadius: 40, background: 'linear-gradient(135deg,#5b6cff,#c13cff)', border: `6px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}, 0 0 60px rgba(150,90,255,.7)`}}>
              <Txt size={96} style={{whiteSpace: 'nowrap'}}>LIEN EN BIO</Txt></div></Center>
          <Center top={840} s={1 + 0.08 * Math.sin(frame / 4)}><Txt size={100} color={C.yellow}>▲ ▲ ▲</Txt></Center>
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
