import React from 'react';
import {ClarityTheme, Word, SANS, SERIF, TRACK, ramp, mix, EO, EI, EIO, BACK, clamp01, rgba, fitSize} from './theme';
const txt = (ws: Word[]) => ws.map((w) => w.text).join(' ');
import {TypeLine, Body} from './text';
import {DecoRings, Glow, Particles, Brackets, HandEllipse, DirBlur} from './fx';
import {Icon, Person} from './icons';

export type Item = {text: string; at: number; icon?: string; filled?: boolean};
export type Card = {name: string; role?: string; quote: string; score?: string; at: number; initials?: string; color?: string};
export type SceneData = {
  type: 'title' | 'dial' | 'focus' | 'cards' | 'ring' | 'hex' | 'words' | 'serif' | 'pills' | 'punch' | 'outro';
  start: number; end: number; in?: string; out?: string;
  words: Word[]; body?: string; bodyAt?: number; symbol?: string; lead?: number; icon?: string;
  items?: Item[]; cards?: Card[]; from?: number; to?: number; max?: number; suffix?: string;
  punchAt?: number; deco?: 'thin' | 'soft' | 'none'; handle?: string; cta?: string;
};
export type SceneProps = {sc: SceneData; t: number; lt: number; dur: number; th: ClarityTheme; idx: number};

const Center: React.FC<{y: number; children: React.ReactNode; x?: number; style?: React.CSSProperties}> = ({y, x = 540, children, style}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', ...style}}>{children}</div>
);

/** mots → fausse liste de mots pour un texte non prononcé (étiquettes) : lettres réparties sur d */
export const labelWords = (text: string, at: number, d = 0.35): Word[] => {
  const parts = text.split(' ');
  const n = text.length || 1;
  let c = 0;
  return parts.map((p) => {
    const s = at + (c / n) * d; c += p.length + 1;
    return {text: p, start: s, end: at + (c / n) * d};
  });
};

// ─────────────────────────────── 1. TITRE : 1er mot flou géant → reste tapé, accent + halo + particules
export const TitleScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const zoom = mix(1.18, 0.88, EO(clamp01(lt / Math.max(dur, 0.5))));
  const acc = sc.words.find((w) => w.kind === 'accent' || w.kind === 'serif');
  const g = acc ? ramp(t, acc.start - 0.05, acc.start + 0.5) : 0;
  return (
    <>
      {sc.deco !== 'none' && <DecoRings th={th} lt={lt} dur={dur} mode="thin" />}
      <div style={{position: 'absolute', inset: 0, transform: `scale(${zoom})`}}>
        {acc && <Glow x={620} y={960} w={760} h={560} color={th.accentSoft} o={g} />}
        {acc && sc.symbol && <Particles x={640} y={920} t0={acc.start - sc.start} lt={lt} symbol={sc.symbol} color={th.accent} />}
        <Center y={960}>
          <TypeLine words={sc.words} t={t} th={th} size={fitSize(txt(sc.words), 1000, 96)} reveal="type" layout="grow" leadBlur={sc.lead ?? 1} blurScale={2.6} maxWidth={1000} />
        </Center>
      </div>
    </>
  );
};

// ─────────────────────────────── 2. CADRAN : très gros plan d'aiguille, caméra qui roule, aiguille par crans
export const DialScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const C = {x: 20, y: 1620}; const R = 1560;
  const roll = mix(-13, 5, EIO(clamp01(lt / Math.max(dur, 0.5))));
  const zoom = mix(1.2, 1.0, EO(clamp01(lt / Math.max(dur, 0.5))));
  const step = Math.floor(lt / 0.5);
  const within = lt - step * 0.5;
  const kick = within < 0.18 ? BACK(clamp01(within / 0.18)) : 1;
  const hand = 22 + (step - 1 + kick) * 3.2;
  const ticks: React.ReactNode[] = [];
  for (let a = -46; a <= 84; a += 1.5) {
    const major = Math.abs(a / 7.5 - Math.round(a / 7.5)) < 1e-6;
    const r0 = major ? R - 150 : R - 45, r1 = major ? R - 220 : R - 85;
    const rad = ((a - 90) * Math.PI) / 180;
    ticks.push(<line key={a} x1={C.x + Math.cos(rad) * r0} y1={C.y + Math.sin(rad) * r0} x2={C.x + Math.cos(rad) * r1} y2={C.y + Math.sin(rad) * r1}
      stroke={major ? th.ink : '#C9C9C9'} strokeWidth={major ? 7 : 3.5} strokeLinecap="round" />);
  }
  const marks: React.ReactNode[] = [];
  for (let a = -45; a <= 85; a += 9) {
    const rad = ((a - 90) * Math.PI) / 180;
    marks.push(<circle key={a} cx={C.x + Math.cos(rad) * R} cy={C.y + Math.sin(rad) * R} r={14} fill={th.bg} stroke={th.accentDeep} strokeWidth={7} />);
  }
  const HandShape = ({fill}: {fill: string}) => (
    <g>
      <path d="M-38 0 L-12 -760 L12 -760 L38 0 Z" fill={fill} />
      <path d="M0 -770 L48 -885 L0 -1000 L-48 -885 Z" fill="none" stroke={fill} strokeWidth={20} strokeLinejoin="round" />
      <path d="M-7 -995 L-4 -1260 L4 -1260 L7 -995 Z" fill={fill} />
    </g>
  );
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform={`rotate(${roll} 540 960) translate(540 960) scale(${zoom}) translate(-540 -960)`}>
          <circle cx={C.x} cy={C.y} r={R} fill="none" stroke={th.accent} strokeWidth={9} />
          {ticks}{marks}
          <g transform={`translate(${C.x + 26} ${C.y + 20}) rotate(${hand})`} opacity={0.13} style={{filter: 'blur(9px)'}}><HandShape fill="#000" /></g>
          <g transform={`translate(${C.x} ${C.y}) rotate(${hand})`}>
            <HandShape fill={th.ink} />
            <rect x={-20} y={-600} width={40} height={30} rx={5} fill={th.accentDeep} />
            <circle cx={0} cy={0} r={40} fill={th.ink} /><circle cx={0} cy={0} r={20} fill={th.accent} />
          </g>
        </g>
      </svg>
      <div style={{position: 'absolute', left: 330, top: 1230, width: 700, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
        <TypeLine words={sc.words} t={t} th={th} size={64} reveal="word" layout="fixed" maxWidth={700} serifScale={1.3} />
        <Body text={sc.body || ''} t={t} at={sc.bodyAt ?? sc.start + 0.35} th={th} size={28} width={480} />
      </div>
    </>
  );
};

// ─────────────────────────────── 3. VISEUR : crochets de cadrage, rangée de pictos, focus sur le centre
export const FocusScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const push = mix(1, 1.3, EIO(clamp01(lt / Math.max(dur, 0.5))));
  const bk = ramp(lt, 0, 0.45);
  const xs = [-330, -170, 0, 170, 330];
  const ss = [0.72, 0.98, 1.22, 0.98, 0.72];
  const order = [2, 1, 3, 0, 4];
  const serifW = sc.words.filter((w) => w.kind === 'serif');
  const mainW = sc.words.filter((w) => w.kind !== 'serif');
  return (
    <div style={{position: 'absolute', inset: 0, transform: `scale(${push})`}}>
      <Brackets x={mix(40, 110, bk)} y={mix(330, 440, bk)} w={mix(1000, 860, bk)} h={mix(1260, 1060, bk)} color={th.accent} o={bk} len={110} sw={6} />
      <Center y={640}><TypeLine words={mainW} t={t} th={th} size={fitSize(txt(mainW), 820, 84)} reveal="type" layout="fixed" maxWidth={900} /></Center>
      {serifW.length > 0 && <Center y={745}><TypeLine words={serifW} t={t} th={th} size={84} reveal="blur" layout="fixed" serifScale={1.25} blurScale={1.15} /></Center>}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {xs.map((x, i) => {
          const k = ramp(lt, 0.15 + order.indexOf(i) * 0.08, 0.5 + order.indexOf(i) * 0.08, BACK);
          const col = i === 2 ? th.ink : (i === 0 || i === 4) ? th.accentLight : th.accent;
          const blur = i === 2 ? 0 : (i === 0 || i === 4) ? 4 : 2;
          return <g key={i} opacity={clamp01(k * 1.5)} style={{filter: blur ? `blur(${blur}px)` : undefined}}>
            <Person x={540 + x} y={1030 + (1 - k) * 40} s={ss[i] * k} color={col} />
          </g>;
        })}
      </svg>
      <Brackets x={440} y={890} w={200} h={200} len={30} sw={5} color={th.accent} o={ramp(lt, 0.45, 0.8)} />
      <Center y={1240}><Body text={sc.body || ''} t={t} at={sc.bodyAt ?? sc.start + 0.5} th={th} size={32} width={620} /></Center>
    </div>
  );
};

// ─────────────────────────────── 4. CARTES : phrase tapée + « ? » contour qui montent + cartes flottantes floues
const CardView: React.FC<{c: Card; th: ClarityTheme; w: number}> = ({c, th, w}) => (
  <div style={{width: w, background: '#fff', borderRadius: 30, border: '3px solid #ECECF3', boxShadow: '0 14px 40px rgba(20,20,40,0.07)', padding: '24px 24px 20px', fontFamily: SANS}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
      <div style={{width: 58, height: 58, borderRadius: 29, background: c.color || th.accentSoft, color: th.accentDeep, fontWeight: 700, fontSize: 22,
        display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{c.initials || c.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</div>
      <div><div style={{fontWeight: 700, fontSize: 22, color: '#222'}}>{c.name}</div>
        {c.role && <div style={{fontWeight: 500, fontSize: 16, color: '#A0A0A8'}}>{c.role}</div>}</div>
    </div>
    <div style={{marginTop: 16, fontSize: 22, lineHeight: 1.36, color: '#2A2A2A', fontWeight: 500}}>« {c.quote} »</div>
    {c.score !== undefined && <div style={{marginTop: 14, display: 'flex', alignItems: 'center', gap: 6, color: th.accent, fontSize: 24}}>
      {'★★★★★'}<span style={{color: '#333', fontSize: 17, fontWeight: 600, marginLeft: 8}}>{c.score}</span></div>}
  </div>
);
export const CardsScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const slots = [{x: 70, y: 330, w: 340, d: 0}, {x: 680, y: 540, w: 330, d: 1.5}, {x: 190, y: 1220, w: 340, d: 3}];
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {[300, 540, 780].map((x, i) => {
          const k = ramp(lt, -0.1 + i * 0.08, 0.5 + i * 0.08);
          return <text key={i} x={x} y={1010 + (1 - k) * 90 + Math.sin(lt * 2.4 + i * 2) * 10} textAnchor="middle" fontFamily={SANS} fontWeight={700} fontSize={330}
            fill="none" stroke={th.accentLight} strokeWidth={5} opacity={0.42 * k}>?</text>;
        })}
      </svg>
      {(sc.cards || []).slice(0, 3).map((c, i) => {
        const s = slots[i];
        const k = ramp(t, c.at, c.at + 0.45, BACK);
        if (t < c.at - 0.02) return null;
        const fy = Math.sin((lt + s.d) * 2.2) * 16;
        const fx = Math.cos((lt + s.d) * 1.7) * 8;
        return <div key={i} style={{position: 'absolute', left: s.x + fx, top: s.y + fy, opacity: clamp01(k * 1.6), transform: `scale(${mix(0.7, 1, k)})`,
          transformOrigin: 'center', filter: `blur(${(1 - clamp01(k)) * 10 + 0.6}px)`}}><CardView c={c} th={th} w={s.w} /></div>;
      })}
      <Center y={960}>
        <TypeLine words={sc.words} t={t} th={th} size={fitSize(txt(sc.words), 1000, 92)} reveal="type" layout="fixed" maxWidth={1000} />
      </Center>
    </>
  );
};

// ─────────────────────────────── 5. ANNEAU COMPTEUR : arrive du bas avec flou, compte, arc d'accent lumineux
export const RingScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const k = ramp(lt, 0, 0.45, EO);
  const y = mix(1560, 900, k);
  const from = sc.from ?? 0, to = sc.to ?? 10, max = sc.max ?? Math.max(to, 1);
  const cnt = ramp(lt, 0.1, Math.max(0.4, dur - 0.25), EIO);
  const val = Math.round(mix(from, to, cnt));
  const frac = clamp01(mix(from, to, cnt) / max);
  const r = 160, sw = 18, circ = 2 * Math.PI * r;
  return (
    <DirBlur id={`ringblur${Math.round(sc.start * 100)}`} bx={0} by={(1 - k) * 40}>
      <div style={{position: 'absolute', left: 540 - 220, top: y - 220, width: 440, height: 440, transform: `scale(${mix(0.8, 1, k)})`}}>
        <svg width={440} height={440} style={{position: 'absolute', overflow: 'visible'}}>
          <circle cx={220} cy={220} r={r} fill="none" stroke={th.line} strokeWidth={sw} />
          <circle cx={220} cy={220} r={r} fill="none" stroke={th.accent} strokeWidth={sw} strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={circ * (1 - frac)} transform="rotate(-90 220 220)"
            style={{filter: `drop-shadow(0 0 16px ${rgba(th.accent, 0.55)})`}} />
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 600,
          fontSize: 128, letterSpacing: TRACK, color: th.ink, fontVariantNumeric: 'tabular-nums'}}>{val}{sc.suffix || ''}</div>
      </div>
      <Center y={y + 255}><TypeLine words={sc.words} t={t} th={th} size={fitSize(txt(sc.words), 1000, 58)} weight={500} reveal="type" layout="grow" maxWidth={1000} /></Center>
    </DirBlur>
  );
};

// ─────────────────────────────── 6. RÉSEAU D'HEXAGONES : nids d'abeille + connecteurs coudés + étiquettes, caméra qui suit
const HEXPOS = [[-0.5, 0], [0.5, 0], [0, 1], [-1, 1], [1, 1], [-0.5, 2]];
export const HexScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const r = 150, w = Math.sqrt(3) * r, gap = 22;
  const items = (sc.items || []).slice(0, 6);
  const pos = items.map((_, i) => ({x: HEXPOS[i][0] * (w + gap), y: HEXPOS[i][1] * (1.5 * r + gap * 0.87), u: HEXPOS[i][0], v: HEXPOS[i][1]}));
  let sx = 0, sy = 0, sk = 0;
  items.forEach((it, i) => { const k = ramp(t, it.at - 0.1, it.at + 0.55, EIO); sx += pos[i].x * k; sy += pos[i].y * k; sk += k; });
  const cx = sk > 0 ? sx / sk : pos[0]?.x || 0, cy = sk > 0 ? sy / sk : pos[0]?.y || 0;
  const zoom = mix(1.22, 1.0, clamp01((sk - 1) / 2)) * mix(1, 1.04, clamp01(lt / Math.max(dur, 1)));
  const hexPts = Array.from({length: 6}).map((_, i) => { const a = (Math.PI / 3) * i - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const corner = (vi: number) => {
    const V = hexPts[vi], A = hexPts[(vi + 5) % 6], B = hexPts[(vi + 1) % 6];
    const o = 1.075, L = 0.3;
    const p = (P: number[]) => [(V[0] + (P[0] - V[0]) * L) * o, (V[1] + (P[1] - V[1]) * L) * o];
    const a = p(A), b = p(B);
    return `M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${(V[0] * o).toFixed(1)} ${(V[1] * o).toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  };
  return (
    <div style={{position: 'absolute', inset: 0, transform: `translate(${540 - cx}px, ${900 - cy}px) scale(${zoom})`, transformOrigin: `${cx}px ${cy}px`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        {items.map((it, i) => {
          const k = Math.max(0.12, ramp(t, it.at, it.at + 0.42, BACK)); // naît « graine » visible dès la 1re image (ref09)
          if (t < it.at - 0.03) return null;
          const P = pos[i];
          const top = P.v === 0;
          const side = P.u < 0 ? -1 : P.u > 0 ? 1 : (i % 2 ? 1 : -1);
          const vy = top ? P.y - r : P.y + r;
          const ly = top ? vy - 105 : vy + 105;
          const ex = P.x + side * 125, ey = top ? ly - 105 : ly + 105;
          const len = 105 + Math.hypot(125, 105);
          const kc = ramp(t, it.at + 0.12, it.at + 0.45, EIO);
          return (
            <g key={i}>
              <path d={`M${P.x} ${vy} L${P.x} ${ly} L${ex} ${ey}`} fill="none" stroke={th.ink} strokeWidth={4.5} strokeDasharray={len} strokeDashoffset={len * (1 - kc)} />
              <g transform={`translate(${P.x} ${P.y}) scale(${mix(0.25, 1, k)})`} opacity={clamp01(k * 2)} style={{filter: k < 0.95 ? `blur(${(1 - clamp01(k)) * 10}px)` : undefined}}>
                <polygon points={hexPts.map((p) => p.join(',')).join(' ')} fill={th.accent} />
                {[0, 2, 4].map((vi) => <path key={vi} d={corner(vi)} fill="none" stroke={th.ink} strokeWidth={10} strokeLinejoin="miter" />)}
                <Icon name={it.icon || 'check'} size={150} color={th.onAccent} sw={5.5} />
              </g>
              <foreignObject x={ex - 260} y={top ? ey - 70 : ey + 6} width={520} height={70}>
                <div style={{display: 'flex', justifyContent: 'center'}}>
                  <TypeLine words={labelWords(it.text, it.at + 0.3, 0.35)} t={t} th={th} size={40} weight={500} reveal="type" layout="fixed" maxWidth={520} />
                </div>
              </foreignObject>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// ─────────────────────────────── 7. MOTS SEULS : un mot à la fois, couleur d'accent, halo doux
export const WordsScene: React.FC<SceneProps> = ({sc, t, th}) => {
  const ws = sc.words;
  let cur = 0;
  ws.forEach((w, i) => { if (t >= w.start - 0.02) cur = i; });
  const w = ws[cur];
  if (!w) return null;
  const k = ramp(t, w.start - 0.02, w.start + 0.14);
  return (
    <>
      <Glow x={540} y={960} w={520} h={300} color={th.accentSoft} o={0.95} />
      <Center y={960}>
        <div style={{fontFamily: w.kind === 'serif' ? SERIF : SANS, fontStyle: w.kind === 'serif' ? 'italic' : 'normal', fontWeight: w.kind === 'serif' ? 400 : 600,
          fontSize: fitSize(w.text, 980, w.kind === 'serif' ? 118 : 96), letterSpacing: TRACK, color: th.accent, transform: `scale(${mix(1.1, 1, k)})`, opacity: mix(0.3, 1, k),
          filter: k < 1 ? `blur(${(1 - k) * 4}px)` : undefined, whiteSpace: 'nowrap'}}>{w.text}</div>
      </Center>
    </>
  );
};

// ─────────────────────────────── 8. SERIF : phrase italique serif noire, lettres floues→nettes, puis rétrécit
export const SerifScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const shrink = ramp(lt, dur - 0.4, dur, EI);
  return (
    <>
      <DecoRings th={th} lt={Math.max(0, lt - (dur - 0.5))} dur={2} mode="soft" seed={2} />
      <Center y={960} style={{transform: `translate(-50%, -50%) scale(${mix(1, 0.42, shrink)})`}}>
        <TypeLine words={sc.words.map((w) => ({...w, kind: w.kind === 'accent' ? 'accent' : 'normal'}))} t={t} th={th} size={fitSize(txt(sc.words), 1000, 124, 1, 0.4)} weight={400}
          fontFamily={SERIF} italic reveal="type" layout="grow" charBlur maxWidth={1000} />
      </Center>
    </>
  );
};

// ─────────────────────────────── 9. PASTILLES : nuage de tags plein/contour qui glissent de la droite avec flou
const PILL_PATTERN = [true, false, false, true, true, false];
export const PillsScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const items = sc.items || [];
  return (
    <>
      <DecoRings th={th} lt={lt + 0.6} dur={dur} mode="soft" seed={2} />
      <div style={{position: 'absolute', left: 60, top: 760 - 60 * clamp01(lt / Math.max(dur, 1)), width: 960, display: 'flex', flexWrap: 'wrap', gap: '30px 22px', justifyContent: 'flex-start'}}>
        {items.map((it, i) => {
          const filled = it.filled ?? PILL_PATTERN[i % 6];
          const k = ramp(t, it.at - 0.04, it.at + 0.36, EO);
          const vis = t >= it.at - 0.04;
          return (
            <div key={i} style={{height: 92, padding: '0 40px', borderRadius: 46, display: 'flex', alignItems: 'center', fontFamily: SANS,
              fontWeight: 500, fontSize: 42, letterSpacing: TRACK, whiteSpace: 'nowrap', boxSizing: 'border-box',
              background: filled ? th.accent : th.bg, color: filled ? th.onAccent : th.ink, border: filled ? `3px solid ${th.accent}` : `3.5px solid ${th.ink}`,
              boxShadow: filled ? `0 0 22px ${rgba(th.accent, 0.25)}` : undefined,
              marginLeft: i % 4 === 3 ? 70 : 0, opacity: vis ? clamp01(k * 1.4) : 0,
              transform: `translateX(${(1 - k) * 190}px)`, filter: k < 0.98 ? `blur(${(1 - k) * 12}px)` : undefined}}>
              {it.icon && <svg width={44} height={44} style={{marginRight: 12}}><Icon name={it.icon} size={44} color={filled ? th.onAccent : th.ink} sw={8} x={22} y={22} /></svg>}
              {it.text}
            </div>
          );
        })}
      </div>
    </>
  );
};

// ─────────────────────────────── 10. PUNCHLINE : phrase tapée → panoramique, ancien texte grisé, ellipse dessinée + halo
export const PunchScene: React.FC<SceneProps> = ({sc, t, lt, dur, th}) => {
  const p = Math.max(1, Math.min(sc.words.length - 1, sc.punchAt ?? sc.words.length - 2));
  const A = sc.words.slice(0, p), B = sc.words.slice(p);
  const tb = B[0].start;
  const sw = ramp(t, tb - 0.1, tb + 0.25, EIO);
  const bText = B.map((w) => w.text).join(' ');
  const bSize = fitSize(bText, 760, 88);
  const bw = Math.min(900, bText.length * bSize * 0.5 + 40);
  const ek = ramp(t, tb + 0.3, tb + 0.85, EIO);
  return (
    <>
      {sw < 1 && (
        <DirBlur id={`pa${Math.round(sc.start * 100)}`} bx={Math.sin(Math.PI * sw) * 40} by={0} style={{opacity: 1 - sw}}>
          <Center y={960} x={540 - sw * 380}><TypeLine words={A} t={t} th={th} size={fitSize(txt(A), 1000, 62)} weight={500} reveal="type" layout="grow" maxWidth={1040} /></Center>
        </DirBlur>
      )}
      {sw > 0 && (
        <DirBlur id={`pb${Math.round(sc.start * 100)}`} bx={Math.sin(Math.PI * sw) * 40} by={0} style={{opacity: sw}}>
          {ek > 0 && <HandEllipse cx={540} cy={962} rx={(bw / 2 + 60) * (1 + 0.02 * Math.sin(lt * 3))} ry={92 * (1 + 0.03 * Math.sin(lt * 3 + 1))} k={ek} color={th.accent} soft={th.accentSoft} />}
          <div style={{position: 'absolute', left: 0, right: 0, top: 960 - 60, height: 120, display: 'flex', alignItems: 'center', transform: `translateX(${(1 - sw) * 380}px)`}}>
            <div style={{flex: '1 1 0', minWidth: 0, display: 'flex', justifyContent: 'flex-end', overflow: 'visible', whiteSpace: 'nowrap', paddingRight: 26}}>
              <span style={{fontFamily: SANS, fontWeight: 500, fontSize: 62, letterSpacing: TRACK, color: '#9C9C9C'}}>{A.map((w) => w.text).join(' ')}</span>
            </div>
            <div style={{flex: '0 0 auto'}}>
              <TypeLine words={B} t={t} th={th} size={bSize} weight={600} reveal="blur" layout="fixed" maxWidth={bw} blurScale={1.2} />
            </div>
            <div style={{flex: '1 1 0', minWidth: 0}} />
          </div>
        </DirBlur>
      )}
    </>
  );
};

// ─────────────────────────────── 11. OUTRO : monogramme + pseudo + appel à l'action
export const OutroScene: React.FC<SceneProps> = ({sc, t, lt, th}) => {
  const k = ramp(lt, 0, 0.5, EO);
  const k2 = ramp(lt, 0.35, 0.8, EO);
  const handle = sc.handle || '@toncompte';
  const mono = handle.replace('@', '').slice(0, 2).toUpperCase();
  return (
    <Center y={930}>
      <div style={{width: 150, height: 150, borderRadius: 40, background: th.accent, display: 'flex', alignItems: 'center', justifyContent: 'center',
        transform: `scale(${mix(1.6, 1, k)}) rotate(${(1 - k) * -20}deg)`, opacity: k, filter: k < 1 ? `blur(${(1 - k) * 14}px)` : undefined,
        fontFamily: SANS, fontWeight: 700, fontSize: 64, color: th.onAccent, letterSpacing: '-0.04em', boxShadow: `0 0 40px ${rgba(th.accent, 0.35)}`}}>{mono}</div>
      <div style={{marginTop: 34, fontFamily: SANS, fontWeight: 600, fontSize: 46, color: th.ink, letterSpacing: TRACK, opacity: k2, transform: `translateY(${(1 - k2) * 16}px)`}}>{handle}</div>
      {sc.cta && <div style={{marginTop: 18, fontFamily: SERIF, fontStyle: 'italic', fontSize: 52, color: th.accent, opacity: ramp(lt, 0.6, 1.0)}}>{sc.cta}</div>}
      {sc.words.length > 0 && <div style={{marginTop: 24}}><TypeLine words={sc.words} t={t} th={th} size={44} weight={500} reveal="word" layout="fixed" /></div>}
    </Center>
  );
};

export const SCENES: Record<string, React.FC<SceneProps>> = {
  title: TitleScene, dial: DialScene, focus: FocusScene, cards: CardsScene, ring: RingScene, hex: HexScene,
  words: WordsScene, serif: SerifScene, pills: PillsScene, punch: PunchScene, outro: OutroScene,
};
