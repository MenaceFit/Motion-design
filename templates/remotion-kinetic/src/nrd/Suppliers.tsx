// « Comment je les touche à ce prix » — fournisseurs à l'étranger / valeur perçue. DA pixel nuit étoilée, ~24 s.
// Photos fournies par l'utilisateur (Phenom Elite, Tech Fleece). Prix affichés = prix d'achat annoncés par l'utilisateur.
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';

const F = "'Silkscreen', monospace";
const C = {green: '#3ee06a', red: '#ff4b55', yellow: '#ffd23f', white: '#f4f7ff', blue: '#3a7bff', ink: '#050a18', violet: '#a54cff', grey: '#9fb0d6', pink: '#ff5fa8'};
const W = 1080, FLOOR = 1640;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const pop = (t: number, at: number, d = 0.28) => (t < at ? 0 : interpolate(t, [at, at + d * 0.6, at + d], [0, 1.18, 1], clamp));
const ease = (t: number, a: number, d: number, from: number, to: number, e = Easing.out(Easing.cubic)) => interpolate(t, [a, a + d], [from, to], {...clamp, easing: e});

// Timings (s) — projects/suppliers/audio/words.json (pauses insérées : +0,45 s à 4,6 s, +0,7 s à 17,55 s)
export const T = {p12: 0.98, tf: 1.96, p10: 2.72, expl: 3.68, fourn: 5.37, etr: 6.05, lot: 7.75, labas: 8.41, valeur: 10.61,
  chez: 11.23, phen: 11.91, bas: 13.23, nous: 14.37, outil: 15.19, babies: 16.61, classe: 17.55, four: 18.4, ici: 19.88, grp: 20.46, priv: 20.96, bio: 21.72};
const SCENES = [0, T.expl, T.fourn, T.labas, T.chez, T.nous, T.four, T.grp, 99];
const WORDS: [number, number][] = [[0, 3.3], [3.68, 4.5], [5.37, 8.15], [8.41, 10.85], [11.23, 14.05], [14.37, 17.85], [18.4, 20.1], [20.46, 22.2]];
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


const Character: React.FC<{t: number; sc: number}> = ({t, sc}) => {
  const frame = useCurrentFrame();
  const talk = WORDS.some(([a, b]) => t >= a && t <= b) && Math.floor(frame / 4) % 2 === 0;
  let pose = 'point_r';
  if (sc === 1 || sc === 6) pose = 'think';
  else if (t >= T.babies && t < T.four) pose = 'cheer';
  else if (sc === 4) pose = 'shrug';
  const closed: Record<string, string> = {cheer: 'cheer_c', shrug: 'shrug_c', point_r: 'point_r_c'};
  let p = pose;
  if (!talk && closed[p]) p = closed[p];
  const hopAt = [T.p12, T.p10, T.babies, T.bio].find((a) => t >= a && t < a + 0.4);
  const hop = hopAt !== undefined ? Math.sin(((t - hopAt) / 0.4) * Math.PI) * 50 : 0;
  const bob = Math.floor(frame / 8) % 2 === 0 ? 0 : 5;
  const s = 0.72, w = 280 * s, h = 400 * s;
  return <div style={{position: 'absolute', left: 70, top: FLOOR - h + 6 + bob - hop, width: w, height: h}}>
    <Img src={staticFile(`suppliers/char_${p}.png`)} style={{width: w, height: h, imageRendering: 'pixelated'}} />
  </div>;
};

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

const Hearts: React.FC<{t: number; at: number}> = ({t, at}) => {
  if (t < at) return null;
  return <>{Array.from({length: 16}).map((_, i) => {
    const life = (t - at - random('hd' + i) * 0.8);
    if (life < 0) return null;
    const y = 1500 - life * (380 + random('hs' + i) * 260), x = 80 + random('hx' + i) * (W - 160) + Math.sin(life * 4 + i) * 30;
    return <div key={i} style={{position: 'absolute', left: x, top: y, fontSize: 44 + random('hz' + i) * 30, opacity: Math.max(0, 1 - life / 2.2)}}>{i % 3 ? '💗' : '💘'}</div>;
  })}</>;
};

export const Suppliers: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const sc = SCENES.findIndex((a, i) => t >= a && t < SCENES[i + 1]);
  const cuts = SCENES.slice(1, 8);
  const cut = cuts.find((a) => t >= a && t < a + 0.3);
  const punch = cut !== undefined ? ease(t, cut, 0.3, 1.06, 1) : 1;
  const hits = [T.p12, T.p10, T.babies, T.ici];
  const flash = [...hits, ...cuts].reduce((m, a) => Math.max(m, t >= a && t < a + 0.1 ? 1 - (t - a) / 0.1 : 0), 0);
  const shake = hits.some((a) => t >= a + 0.25 && t < a + 0.45) ? (random(frame) - 0.5) * 18 : 0;
  const gold = sc === 5 ? ease(t, T.nous, 0.3, 0, 0.9) : 0;

  return (
    <AbsoluteFill style={{background: '#04071c', transform: `translate(${shake}px,${shake * 0.6}px) scale(${punch})`}}>
      <Stars gold={gold} />

      {/* 1 — hook : les deux pièces + prix, question visible dès la frame 0 */}
      {sc === 0 && <>
        <Center top={70} s={ease(t, 0, 0.2, 1.15, 1)}><Txt size={44} color={C.yellow}>COMMENT JE LES TOUCHE</Txt></Center>
        <Center top={130} s={ease(t, 0, 0.2, 1.15, 1)}><Txt size={64} color={C.yellow}>À CE PRIX ? 👀</Txt></Center>
        <div style={{position: 'absolute', left: 50, top: 290, transform: `rotate(-4deg) translateX(${t >= T.tf ? ease(t, T.tf, 0.3, 0, -20) : 0}px) scale(${ease(t, 0, 0.25, 1.1, 1) * (t >= T.tf ? ease(t, T.tf, 0.3, 1, 0.82) : 1)})`, transformOrigin: 'top left'}}>
          <Photo src="suppliers/phenom.jpg" w={600} h={800} />
          <div style={{position: 'absolute', left: 0, width: 600, top: -30, display: 'flex', justifyContent: 'center'}}><Chip label="PHENOM ELITE" bg="#dfe8ff" size={36} /></div>
          <Tag t={t} at={T.p12} v="12€" x={-20} y={480} />
        </div>
        {t >= T.tf && <div style={{position: 'absolute', left: 500, top: 780, transform: `rotate(4deg) translateX(${ease(t, T.tf, 0.3, 700, 0, Easing.out(Easing.back(1.2)))}px)`}}>
          <Photo src="suppliers/techfleece.jpg" w={480} h={640} />
          <div style={{position: 'absolute', left: 0, width: 480, top: -30, display: 'flex', justifyContent: 'center'}}><Chip label="TECH FLEECE" bg="#dfe8ff" size={36} /></div>
          <Tag t={t} at={T.p10} v="10€" x={-40} y={470} rot={6} />
        </div>}
      </>}

      {/* 2 — je t'explique */}
      {sc === 1 && <>
        <Typed text="JE T'EXPLIQUE" at={T.expl} t={t} size={96} top={560} />
        <Center top={720} s={pop(t, T.expl + 0.35)}><Txt size={150}>🤫</Txt></Center>
      </>}

      {/* 3 — fournisseurs à l'étranger, en lot */}
      {sc === 2 && <>
        <Typed text="JE ME FOURNIS" at={T.fourn} t={t} size={64} top={160} />
        {t >= T.etr && <Center top={260} s={pop(t, T.etr, 0.35)} rot={-3}><Chip label="À L'ÉTRANGER" bg={C.yellow} size={70} /></Center>}
        {t >= T.etr && <>
          <div style={{position: 'absolute', left: 120, top: 520, fontSize: 200, transform: `rotate(${frame * 0.6}deg)`}}>🌍</div>
          <div style={{position: 'absolute', left: 760, top: 560, fontSize: 170}}>🏠</div>
          <div style={{position: 'absolute', left: 330, top: 640, width: 420, height: 8, backgroundImage: `repeating-linear-gradient(90deg, ${C.white} 0 22px, transparent 22px 40px)`, opacity: 0.7}} />
          <div style={{position: 'absolute', left: interpolate(t, [T.etr + 0.2, T.lot], [320, 680], clamp), top: 570 - Math.sin(interpolate(t, [T.etr + 0.2, T.lot], [0, Math.PI], clamp)) * 70, fontSize: 110}}>✈️</div>
        </>}
        {t >= T.lot && <>
          <Center top={880} s={pop(t, T.lot, 0.35)} rot={2}><Chip label="📦 VENTE EN LOT" bg={C.green} size={64} /></Center>
          {[0, 1, 2, 3, 4].map((k) => <div key={k} style={{position: 'absolute', left: 300 + (k % 3) * 160 + (k > 2 ? 80 : 0), top: (k > 2 ? 1060 : 1180) + 0, fontSize: 130,
            transform: `translateY(${ease(t, T.lot + 0.1 + k * 0.08, 0.3, -600, 0, Easing.out(Easing.bounce))}px)`}}>📦</div>)}
        </>}
      </>}

      {/* 4 — pas la même valeur */}
      {sc === 3 && <>
        <Typed text="LÀ-BAS, CES PIÈCES" at={T.labas} t={t} size={60} top={200} />
        <Typed text="N'ONT PAS LA MÊME" at={T.labas + 0.7} t={t} size={60} top={290} />
        {t >= T.valeur && <Center top={400} s={pop(t, T.valeur, 0.35)} rot={-2}><Chip label="VALEUR PERÇUE" bg={C.yellow} size={74} /></Center>}
        <Gauge t={t} at={T.labas + 0.4} label="🌍 LÀ-BAS" v={0.2} color={C.red} top={640} />
        <Gauge t={t} at={T.labas + 1.4} label="🏠 CHEZ NOUS" v={1} color={C.green} top={900} />
      </>}

      {/* 5 — chez eux : un bas de course comme un autre */}
      {sc === 4 && <>
        <Typed text="CHEZ EUX" at={T.chez} t={t} size={84} top={130} />
        <div style={{position: 'absolute', left: W / 2 - 270, top: 290, transform: `rotate(-2deg) scale(${ease(t, T.chez, 0.3, 0.9, 1)})`}}>
          <Photo src="suppliers/phenom.jpg" w={540} h={720} filter="grayscale(1) brightness(.75)" />
        </div>
        {t >= T.bas && <Center top={1060} s={pop(t, T.bas, 0.35)}><Chip label="UN BAS DE COURSE" bg="#9fb0d6" size={58} /></Center>}
        {t >= T.bas + 0.3 && <Center top={1170} s={pop(t, T.bas + 0.3)}><Txt size={48} color={C.grey}>…COMME UN AUTRE 🥱</Txt></Center>}
      </>}

      {/* 6 — chez nous : un outil (punchline commentaires) */}
      {sc === 5 && <>
        <Typed text="CHEZ NOUS" at={T.nous} t={t} size={84} top={110} color={C.yellow} />
        <div style={{position: 'absolute', left: W / 2 - 230, top: 250, transform: `rotate(2deg) scale(${pop(t, T.nous, 0.35) * (1 + 0.02 * Math.sin(frame / 5))})`}}>
          <Photo src="suppliers/phenom.jpg" w={460} h={613} glow={C.yellow} />
          {t >= T.nous && t < T.nous + 0.6 && <div style={{position: 'absolute', top: -200, width: 140, height: 1000, left: interpolate(t, [T.nous, T.nous + 0.6], [-200, 520]),
            transform: 'rotate(18deg)', background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.7),transparent)'}} />}
        </div>
        {t >= T.outil && <Center top={900} s={pop(t, T.outil, 0.35)} rot={-3}><Chip label="🛠 UN OUTIL À PART ENTIÈRE" bg={C.green} size={44} /></Center>}
        <Hearts t={t} at={T.babies} />
        {t >= T.babies && <>
          <Center top={1040} s={pop(t, T.babies, 0.4)}><Txt size={54}>POUR GÉRER TOUTES</Txt></Center>
          <Center top={1110} s={pop(t, T.babies + 0.25, 0.4) * (1 + 0.05 * Math.sin(frame / 3))} rot={-2}>
            <div style={{padding: '12px 30px', background: C.pink, border: `6px solid ${C.ink}`, borderRadius: 14, boxShadow: `8px 8px 0 ${C.ink}, 0 0 50px ${C.pink}`}}>
              <Txt size={64} color={C.white}>LES BABIES 💘</Txt></div></Center>
          {t >= T.classe - 0.3 && <Center top={1260} s={pop(t, T.classe - 0.3)}><Txt size={54}>DE TA CLASSE</Txt></Center>}
        </>}
      </>}

      {/* 7 — mes fournisseurs : pas ici */}
      {sc === 6 && <>
        <Typed text="MES FOURNISSEURS" at={T.four} t={t} size={70} top={300} />
        <Center top={470} s={pop(t, T.four + 0.3, 0.35)}>
          <div style={{position: 'relative', width: 300, height: 340}}>
            <div style={{position: 'absolute', left: 60, top: t >= T.ici ? ease(t, T.ici, 0.15, -40, 20, Easing.in(Easing.quad)) : -40, width: 180, height: 170, border: `30px solid ${C.grey}`, borderBottom: 'none', borderRadius: '90px 90px 0 0'}} />
            <div style={{position: 'absolute', left: 0, top: 130, width: 300, height: 210, background: C.yellow, border: `7px solid ${C.ink}`, borderRadius: 18, boxShadow: `8px 8px 0 ${C.ink}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center'}}><div style={{width: 40, height: 80, background: C.ink, borderRadius: 20}} /></div>
          </div>
        </Center>
        {t >= T.ici && <Center top={880} s={pop(t, T.ici, 0.3)} rot={-4}><Chip label="❌ PAS ICI" bg={C.red} fg="#fff" size={70} /></Center>}
      </>}

      {/* 8 — CTA */}
      {sc === 7 && <>
        <Typed text="ILS SONT DANS" at={T.grp - 0.1} t={t} size={70} top={240} />
        {t >= T.priv - 0.15 && <Center top={370} s={pop(t, T.priv - 0.15, 0.35)} rot={-3}><Chip label="🔒 MON GROUPE PRIVÉ" bg={C.violet} fg="#fff" size={62} /></Center>}
        {t >= T.bio && <>
          <Center top={600} s={pop(t, T.bio, 0.35)}>
            <div style={{padding: '22px 56px', borderRadius: 40, background: 'linear-gradient(135deg,#5b6cff,#c13cff)', border: `6px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}, 0 0 60px rgba(150,90,255,.7)`}}>
              <Txt size={96} style={{whiteSpace: 'nowrap'}}>LIEN EN BIO</Txt></div></Center>
          <Center top={820} s={1 + 0.08 * Math.sin(frame / 4)}><Txt size={100} color={C.yellow}>▲ ▲ ▲</Txt></Center>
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
