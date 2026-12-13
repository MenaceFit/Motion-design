// « La Tour des 10 000 » (jeu séparé, serveur lancé avec --scene tour) : chaque spectateur qui écrit « moi » pose sa
// brique avec son nom ; un nouvel abonné pose une brique DORÉE (merci public) ; les likes font avancer la grue qui
// pose un étage bonus. La tour est gardée d'un live à l'autre. Repères : Tower Bridge, Big Ben, London Eye…
import React, {useEffect, useRef} from 'react';
import {useLive, useClock, nowFrame, currentFps, FPS, type Brique, type Fx} from '../LiveApp';
import {sound} from '../sound';
import {Feux, lancerFeux, feuxActifs} from '../londres/Feux';
import '../londres/londres.css';

const BW = 400, BH = 70, SOL = 1230, HAUT_VISE = 890, CX = 540;
const FONT = '"Archivo Black", "Noto Color Emoji", sans-serif', SERIF = 'Georgia, "Times New Roman", serif', SANS = 'system-ui, sans-serif';
const BRIQUES = ['#c8553d', '#d9783f', '#b8433a', '#e08e45', '#a64b3c', '#cf6a4c', '#b65f32', '#d4654a'];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const backOut = (x: number) => {const c = 1.70158; const y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y;};
const court = (s: string, n = 16) => [...s].slice(0, n).join('');
const decal = (n: number) => ((n * 37) % 23) - 11;          // briques posées « à la main », pas parfaitement alignées
const fmt = (n: number) => n.toLocaleString('fr-FR').replace(/[  ]/g, ' ');

type Chute = {bloc: Brique; tPose: number};   // instant (s, horloge de la page) où la brique se pose
export const TourApp: React.FC = () => {
  useClock();
  const t = performance.now() / 1000;
  const {state, fx, online, send} = useLive();
  const T = state?.tour ?? null;
  useEffect(() => sound.init(), []);
  const sendRef = useRef(send); sendRef.current = send;
  useEffect(() => {
    const id = setInterval(() => {
      const k = (window as unknown as {__stage?: () => {k: number}}).__stage?.().k ?? 1, d = devicePixelRatio || 1;
      sendRef.current({cmd: 'ecran', fps: currentFps(), qualite: 'haute', auto: false, cadre: [Math.round(1080 * k * d), Math.round(1920 * k * d)]});
    }, 2000);
    return () => clearInterval(id);
  }, []);

  // ---------------------------------------------------------------- briques qui tombent de la grue (une à la fois)
  const chutes = useRef(new Map<number, Chute>());
  const derniere = useRef(0), vus = useRef(new Set<string>()), poses = useRef(new Set<number>());
  const evts = useRef<{texte: string; sous: string; at: number; dore: boolean}[]>([]);
  const secousse = useRef(-10), dernierBloc = useRef(t);
  useEffect(() => {
    for (const x of fx) {
      const id = `${x.kind}:${x.at}:${x.bloc?.n ?? ''}`;
      if (vus.current.has(id)) continue;
      vus.current.add(id);
      if (x.kind === 'tour-bloc' && x.bloc) {
        const tPose = Math.max(t + 0.75, derniere.current + 0.45);
        derniere.current = tPose;
        chutes.current.set(x.bloc.n, {bloc: x.bloc, tPose});
        sound.play('whoosh_long', 0.25);
        if (x.repere) setTimeout(() => {evts.current.push({texte: `🎉 LA TOUR DÉPASSE ${x.repere!.nom.toUpperCase()} !`, sous: `${x.repere!.icone} ${fmt(x.repere!.m)} m`, at: performance.now() / 1000, dore: true});
          lancerFeux(12); sound.bell?.(0.6, 110); setTimeout(() => sound.play('shimmer', 1), 300);}, (tPose - t) * 1000);
      }
      if (x.kind === 'tour-dore' && x.bloc) {evts.current.push({texte: `✨ MERCI ${court(x.bloc.pseudo, 14).toUpperCase()} !`, sous: `sa brique n°${x.bloc.n} devient dorée`, at: t, dore: true}); lancerFeux(4); sound.play('shimmer', 0.9);}
      if (x.kind === 'objectif') {evts.current.push({texte: `🎯 OBJECTIF ATTEINT : ${x.atteint} ABONNÉS !`, sous: 'le toit doré est posé · merci à tous', at: t, dore: true}); lancerFeux(14); sound.bell?.(0.6, 98);}
      if (x.kind === 'likes-objectif') lancerFeux(8);
      if (x.kind === 'gift') {lancerFeux(Math.min(4, 1 + Math.floor((x.count ?? 1) / 3))); sound.play('shimmer', 0.6);}
    }
  });
  // atterrissages : son, poussière, secousse, merci pour une brique dorée
  for (const [n, c] of chutes.current) {
    if (t >= c.tPose && !poses.current.has(n)) {
      poses.current.add(n); secousse.current = t; dernierBloc.current = t;
      sound.play(c.bloc.type === 'abonne' ? 'boing' : 'pop', c.bloc.type === 'abonne' ? 0.8 : 0.6);
      if (c.bloc.type === 'abonne') {evts.current.push({texte: `❤️ MERCI ${court(c.bloc.pseudo, 14).toUpperCase()} !`, sous: `nouvel abonné · brique dorée n°${fmt(n)}`, at: t, dore: true}); lancerFeux(5);}
    }
    if (t - c.tPose > 3) chutes.current.delete(n);
  }
  while (evts.current.length && t - evts.current[0].at > 4.2) evts.current.shift();

  // ---------------------------------------------------------------- caméra : suit le haut de la tour ; visite quand c'est calme
  const total = T?.total ?? 0;
  const enChute = [...chutes.current.values()].filter((c) => t < c.tPose);
  const posees = total - enChute.length;
  const cam = useRef({v: 0, vit: 0, t});
  const calme = t - dernierBloc.current > 25 && total > 12;
  const visite = calme ? ((t - dernierBloc.current - 25) % 20) / 20 : 0;          // 0..1 : descend puis remonte
  const haut = Math.max(0, total * BH - (SOL - HAUT_VISE));
  const but = calme ? haut * (1 - Math.sin(Math.PI * clamp(visite / 0.9))) : haut;
  {const c = cam.current, dt = clamp(t - c.t, 0, 0.1); c.t = t; const w = calme ? 1.6 : 3.5;
    for (let i = 0; i < 4; i++) {c.vit += (w * w * (but - c.v) - 2 * w * c.vit) * dt / 4; c.v += c.vit * dt / 4;}}
  const choc = t - secousse.current < 0.25 ? 6 * Math.sin((t - secousse.current) * 80) * (1 - (t - secousse.current) / 0.25) : 0;
  const camY = cam.current.v + choc;
  const yBas = (i: number) => SOL + camY - (i - 1) * BH;                 // bas de la brique n°i à l'écran
  // le vent : les likes récents font balancer la tour
  const likesRecents = fx.filter((x) => x.kind === 'likes' && nowFrame() - x.at < 90).reduce((a, x) => a + (x.count ?? 0), 0);
  const sway = (0.25 + Math.min(1.6, likesRecents / 40)) * Math.sin(t * 1.3);

  const blocs = T?.haut ?? [];
  const premierConnu = blocs[0]?.n ?? total + 1;
  const visibles: React.ReactNode[] = [];
  // briques sans nom connu (bas de la tour) : motif de briques, dessiné en un seul bloc
  const yHautAnonyme = yBas(premierConnu - 1) - BH;
  if (premierConnu > 1 && yHautAnonyme < 1920) {
    const top = Math.max(-40, yHautAnonyme), bas = Math.min(1960, SOL + camY);
    if (bas > top) visibles.push(<div key="anon" style={{position: 'absolute', left: CX - BW / 2, top, width: BW, height: bas - top,
      background: 'repeating-linear-gradient(0deg, #8f3f2e 0 4px, #b4553c 4px 70px), #b4553c', opacity: 0.95, borderLeft: '6px solid #7a3324', borderRight: '6px solid #7a3324'}} />);
  }
  for (const b of blocs) {
    const c = chutes.current.get(b.n);
    if (c && t < c.tPose) continue;                                       // pas encore posée : elle tombe
    const y = yBas(b.n) - BH;
    if (y > 1960 || y < -BH * 2) continue;
    const a = c ? t - c.tPose : 9;
    visibles.push(<BriqueVue key={b.n} b={b} x={CX - BW / 2 + decal(b.n)} y={y} squash={a < 0.3 ? 1 - 0.18 * Math.sin(a / 0.3 * Math.PI) : 1} t={t} />);
  }
  // grue au sommet (le crochet lâche la brique)
  const sommet = yBas(total + 1) - BH;
  const grueY = sommet - 175;                 // haut du mât de la grue, posée sur le sommet de la tour
  const crochet = grueY + 38 + 8 * Math.sin(t * 1.7);
  const prochaine = enChute.sort((p, q) => p.tPose - q.tPose)[0];
  const toitDore = (state?.session?.atteints ?? 0) > 0;

  window.__live = {decor: 'tour', online, tour: {total, posees, enChute: enChute.length, cam: Math.round(camY), visite: calme, hauteur: T?.hauteur ?? 0},
    feux: feuxActifs(), fps: currentFps(), sounds: sound.loaded(), phase: 'tour'} as unknown as typeof window.__live;

  const se = state?.session;
  const ciel = clamp((T?.hauteur ?? 0) / 3000);
  return (
    <div style={{position: 'absolute', inset: 0, width: 1080, height: 1920, overflow: 'hidden', fontFamily: SANS,
      background: `linear-gradient(${mix('#0b1030', '#02030b', ciel)}, ${mix('#3b2a6b', '#0b1640', ciel)} 70%, ${mix('#6a3f6e', '#1b2a5c', ciel)})`}}>
      <Ciel t={t} camY={camY} />
      <Ville camY={camY} />
      <Feux />
      <div style={{position: 'absolute', inset: 0, transformOrigin: `${CX}px ${SOL + camY}px`, transform: `rotate(${sway}deg)`}}>
        {visibles}
        {toitDore && total > 0 && <div data-testid="toit" style={{position: 'absolute', left: CX - BW / 2 - 20, top: sommet - 70 + (prochaine ? 0 : 0), width: BW + 40, height: 72,
          clipPath: 'polygon(50% 0, 100% 100%, 0 100%)', background: 'linear-gradient(#ffe08a, #e2a72e)', filter: 'drop-shadow(0 0 18px rgba(255,200,61,0.8))'}} />}
        {/* la grue, posée sur le sommet : la prochaine brique pend au crochet, puis tombe */}
        <svg data-testid="grue-dessin" width={1080} height={420} style={{position: 'absolute', left: 0, top: grueY - 60, overflow: 'visible', pointerEvents: 'none'}}>
          <g transform="translate(0 60)">
            <rect x={CX + BW / 2 - 52} y={0} width={22} height={175} fill="#ffc83d" stroke="#b07d12" strokeWidth={3} />
            {Array.from({length: 5}, (_, i) => <line key={i} x1={CX + BW / 2 - 52} y1={i * 31} x2={CX + BW / 2 - 30} y2={i * 31 + 31} stroke="#b07d12" strokeWidth={3} />)}
            <g transform={`rotate(${1.5 * Math.sin(t * 0.8)} ${CX + BW / 2 - 41} 0)`}>
              <rect x={CX - 230} y={-12} width={BW / 2 + 290} height={16} rx={4} fill="#ffc83d" stroke="#b07d12" strokeWidth={3} />
              <path d={`M${CX - 230} -12 L${CX + BW / 2 - 41} -50 L${CX + BW / 2 + 60} -12`} stroke="#e0a21f" strokeWidth={5} fill="none" />
              <rect x={CX + BW / 2 + 20} y={-4} width={46} height={34} fill="#6b7aa0" />
              <line x1={CX} y1={4} x2={CX} y2={crochet - grueY} stroke="#e8e8f0" strokeWidth={3} />
              <path d={`M${CX - 12} ${crochet - grueY} q 12 22 24 0`} stroke="#e8e8f0" strokeWidth={6} fill="none" />
            </g>
          </g>
        </svg>
        {/* briques en train de tomber */}
        {enChute.map((c) => {
          const k = clamp(1 - (c.tPose - t) / 0.75), yFin = yBas(c.bloc.n) - BH, y0 = crochet + 16;
          if (t < c.tPose - 0.75) return <BriqueVue key={`h${c.bloc.n}`} b={c.bloc} x={CX - BW / 2 + 6 * Math.sin(t * 2.2)} y={y0} t={t} squash={1} accroche />;
          return <BriqueVue key={`c${c.bloc.n}`} b={c.bloc} x={CX - BW / 2 + decal(c.bloc.n) * k} y={y0 + (yFin - y0) * k * k} t={t} squash={1} />;
        })}
        {poussiere(t, chutes.current, yBas)}
      </div>
      {/* --------------------------------------------------------- textes et jauges */}
      <Titre t={t} total={total} />
      <Jauge y={392} testid="objectif-tour" couleur="linear-gradient(90deg, #ff4f8b, #ffc83d)" k={se ? clamp((se.abonnes - se.base) / Math.max(1, se.objectif - se.base)) : 0}
        texte={se ? `🎯 Objectif du live : ${fmt(se.abonnes)} / ${fmt(se.objectif)} abonnés → toit doré & feu d'artifice` : '🎯 Objectif du live'} t={t} />
      <Jauge y={446} testid="grue" couleur="linear-gradient(90deg, #ffc83d, #ff8a3d)" k={T ? T.likes / T.palierLikes : 0}
        texte={`🏗 La grue : ${T ? Math.floor(T.likes / T.palierLikes * 100) : 0} % → +1 étage tous les ${T?.palierLikes ?? 300} likes`} t={t} />
      <Altitude t={t} T={T} />
      <Fil fx={fx} t={t} />
      {evts.current.length > 0 && (() => {const e = evts.current[evts.current.length - 1], a = t - e.at;
        return <div data-testid="tour-banniere" style={{position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', zIndex: 30, opacity: Math.min(1, a / 0.25) * Math.min(1, (4.2 - a) / 0.5),
          transform: `scale(${a < 0.4 ? 0.5 + backOut(a / 0.4) * 0.5 : 1 + 0.025 * Math.sin(a * 7)})`}}>
          <div style={{display: 'inline-block', background: e.dore ? 'linear-gradient(#ffe08a, #f0b429)' : '#fff', color: '#1d1832', borderRadius: 26, padding: '12px 34px', border: '5px solid #1d1832', boxShadow: '0 12px 30px rgba(0,0,0,0.5)'}}>
            <div style={{fontFamily: FONT, fontSize: 46}}>{e.texte}</div>
            <div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 30}}>{e.sous}</div>
          </div></div>;})()}
      {total === 0 && <div data-testid="invite-tour" style={{position: 'absolute', left: 0, right: 0, top: 820, textAlign: 'center', color: '#fff', fontFamily: FONT, fontSize: 54,
        transform: `scale(${1 + 0.04 * Math.sin(t * 3)})`, textShadow: '0 6px 0 rgba(0,0,0,0.4)'}}>POSE LA 1<sup>re</sup> BRIQUE !<div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 34, color: '#ffc83d', marginTop: 12}}>écris « moi » dans le chat</div></div>}
      {calme && <div data-testid="visite" style={{position: 'absolute', left: 0, right: 0, top: 1150, textAlign: 'center', color: '#fff', fontWeight: 800, fontSize: 26, zIndex: 8}}>
        <span style={{background: 'rgba(18,14,44,0.82)', borderRadius: 20, padding: '6px 18px'}}>🏙 Visite de la tour : {fmt(T?.batisseurs ?? 0)} bâtisseurs · écris « moi » pour ajouter ta brique</span></div>}
      <Ticker t={t} />
      {!online && <div style={{position: 'absolute', left: 24, top: 1240, fontSize: 18, color: '#ff9d9d'}}>● reconnexion…</div>}
      {sound.blocked && <div onClick={() => sound.resume()} style={{position: 'absolute', bottom: 40, left: 40, cursor: 'pointer', background: 'rgba(0,0,0,0.7)', color: '#fff', padding: '14px 22px', borderRadius: 16, fontSize: 28}}>🔈 cliquer pour activer le son</div>}
    </div>
  );
};

const mix = (a: string, b: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
};

const BriqueVue: React.FC<{b: Brique; x: number; y: number; squash: number; t: number; accroche?: boolean}> = React.memo(({b, x, y, squash, t, accroche}) => {
  const dore = b.type === 'abonne', bonus = b.type === 'bonus';
  return (
    <div data-testid={accroche ? 'brique-grue' : 'brique'} data-type={b.type} style={{position: 'absolute', left: x, top: y, width: BW, height: BH - 4, borderRadius: 8, boxSizing: 'border-box',
      transformOrigin: '50% 100%', transform: `scale(${2 - squash}, ${squash})`,
      background: dore ? 'linear-gradient(#fff1b0, #f2c14e 45%, #d69a1f)' : bonus ? 'linear-gradient(#ff8fb5, #e0457b)' : `linear-gradient(${BRIQUES[b.c % BRIQUES.length]}, ${shade(BRIQUES[b.c % BRIQUES.length])})`,
      border: dore ? '4px solid #fff6cf' : '3px solid rgba(0,0,0,0.25)', boxShadow: dore ? `0 0 ${16 + 8 * Math.sin(t * 4 + b.n)}px rgba(255,214,90,0.9)` : 'inset 0 -6px 0 rgba(0,0,0,0.18)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', color: dore ? '#4a2c00' : '#fff', fontWeight: 900}}>
      <span style={{fontSize: 26}}>{dore ? '❤️' : bonus ? '🏗' : '🧱'}</span>
      <span style={{fontSize: 30, maxWidth: 270, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textShadow: dore ? 'none' : '0 2px 0 rgba(0,0,0,0.35)'}}>{bonus ? 'étage de la grue' : court(b.pseudo)}</span>
      <span style={{fontSize: 18, opacity: 0.85}}>{dore ? '👑' : ''}n°{fmt(b.n)}</span>
    </div>
  );
});
const shade = (h: string) => mix(h, '#3a1a12', 0.35);

function poussiere(t: number, chutes: Map<number, Chute>, yBas: (i: number) => number) {
  const out: React.ReactNode[] = [];
  for (const [n, c] of chutes) {
    const a = t - c.tPose; if (a < 0 || a > 0.6) continue;
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1, d = (40 + i * 18) * a / 0.6;
      out.push(<div key={`${n}-${i}`} style={{position: 'absolute', left: CX + s * (BW / 2 - 10 + d), top: yBas(n) - 14 - 30 * a + (i % 3) * 6, width: 16, height: 16, borderRadius: 8,
        background: c.bloc.type === 'abonne' ? '#ffe08a' : '#e8d3b8', opacity: 1 - a / 0.6}} />);
    }
  }
  return out;
}

const Titre: React.FC<{t: number; total: number}> = ({t, total}) => (
  <div style={{position: 'absolute', left: 0, right: 0, top: 228, textAlign: 'center', zIndex: 10}}>
    <div style={{display: 'inline-block', background: 'linear-gradient(#1b4d3e, #0f2f26)', border: '5px solid #d9a83a', borderRadius: 18, padding: '8px 30px 10px', boxShadow: '0 10px 26px rgba(0,0,0,0.5)'}}>
      <div style={{fontFamily: FONT, fontSize: 58, color: '#ffd56b', letterSpacing: 1, transform: `rotate(${-1 + Math.sin(t * 1.6)}deg)`}}>
        {[...'LA TOUR DES 10 000'].map((ch, i) => <span key={i} style={{display: 'inline-block', transform: `translateY(${4 * Math.sin(t * 3 + i * 0.5)}px)`}}>{ch === ' ' ? ' ' : ch}</span>)}</div>
      <div style={{fontFamily: SERIF, fontStyle: 'italic', fontSize: 28, color: '#f6ecd0'}}>écris « moi » : ta brique, ton nom, pour toujours · {fmt(total)} briques</div>
    </div>
  </div>
);

const Jauge: React.FC<{y: number; k: number; texte: string; couleur: string; t: number; testid: string}> = ({y, k, texte, couleur, t, testid}) => (
  <div data-testid={testid} style={{position: 'absolute', left: 150, top: y, width: 780, height: 44, borderRadius: 22, background: 'rgba(10,10,38,0.86)', border: '3px solid #d9a83a', overflow: 'hidden', zIndex: 10}}>
    <div style={{position: 'absolute', inset: 0, width: `${clamp(k) * 100}%`, background: couleur, opacity: 0.85}} />
    <div style={{position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0 14px, transparent 14px 28px)', backgroundPosition: `${(t * 40) % 40}px 0`}} />
    <div style={{position: 'relative', textAlign: 'center', lineHeight: '38px', color: '#fff', fontWeight: 900, fontSize: 22, textShadow: '0 2px 2px rgba(0,0,0,0.6)'}}>{texte}</div>
  </div>
);

const Altitude: React.FC<{t: number; T: import('../LiveApp').TourSnap | null}> = ({t, T}) => {
  const p = T?.prochain, r = T?.repere;
  const k = p ? clamp(((T?.hauteur ?? 0) - (r?.m ?? 0)) / Math.max(1, p.m - (r?.m ?? 0))) : 1;
  return (
    <div data-testid="altitude" style={{position: 'absolute', left: 860, top: 520, width: 200, zIndex: 10, color: '#fff', textAlign: 'center'}}>
      <div style={{background: 'rgba(10,10,38,0.86)', border: '3px solid #d9a83a', borderRadius: 18, padding: '10px 8px'}}>
        <div style={{fontFamily: FONT, fontSize: 40, color: '#ffd56b'}}>{fmt(T?.hauteur ?? 0)} m</div>
        <div style={{fontSize: 18, opacity: 0.85}}>{fmt(T?.total ?? 0)} briques</div>
        {p && <>
          <div style={{margin: '10px auto 4px', width: 26, height: 220, borderRadius: 13, background: 'rgba(255,255,255,0.12)', position: 'relative', overflow: 'hidden'}}>
            <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: `${k * 100}%`, background: 'linear-gradient(#ffc83d, #ff6fb5)'}} />
          </div>
          <div style={{fontSize: 44, transform: `translateY(${4 * Math.sin(t * 2)}px)`}}>{p.icone}</div>
          <div style={{fontSize: 18, fontWeight: 800}}>prochain : {p.nom}</div>
          <div data-testid="encore" style={{fontSize: 18, color: '#ffd56b'}}>encore {fmt(T!.briquesAvantProchain)} brique{T!.briquesAvantProchain > 1 ? 's' : ''}</div>
        </>}
        {r && <div style={{fontSize: 16, opacity: 0.75, marginTop: 6}}>déjà plus haut que {r.nom} {r.icone}</div>}
      </div>
    </div>
  );
};

// à gauche : les dernières briques posées (le nom monte dans la pile)
const Fil: React.FC<{fx: Fx[]; t: number}> = ({fx}) => {
  const now = nowFrame();
  const l = fx.filter((x) => x.kind === 'tour-bloc' && x.bloc && x.bloc.type !== 'bonus').slice(-6).reverse();
  return (
    <div data-testid="fil" style={{position: 'absolute', left: 16, top: 520, width: 250, zIndex: 10}}>
      {l.map((x, i) => {const a = (now - x.at) / FPS, pop = i === 0 ? backOut(clamp(a / 0.35)) : 1, dore = x.bloc!.type === 'abonne';
        return <div key={`${x.at}-${x.bloc!.n}`} style={{display: 'flex', alignItems: 'center', gap: 8, height: 38, marginBottom: 6, padding: '0 14px', width: 'fit-content', maxWidth: 250,
          background: dore ? 'linear-gradient(#ffe08a, #e2a72e)' : 'rgba(30,12,20,0.84)', color: dore ? '#3a2200' : '#fff', borderRadius: 20, border: '2px solid rgba(226,177,60,0.85)',
          fontWeight: 800, fontSize: 20, opacity: (1 - i * 0.12) * pop, transform: `scale(${pop})`, transformOrigin: 'left center', whiteSpace: 'nowrap', overflow: 'hidden'}}>
          {dore ? '❤️' : '🧱'} {court(x.bloc!.pseudo, 12)} <span style={{opacity: 0.7, fontSize: 16}}>n°{fmt(x.bloc!.n)}</span></div>;})}
    </div>
  );
};

const Ticker: React.FC<{t: number}> = ({t}) => {
  const msgs = ['💬 Écris « moi » : ta brique avec ton nom sur la tour', '❤️ Abonne-toi pour voir la tour grandir à chaque live',
    '👍 Les likes font avancer la grue : +1 étage', '🔁 Partage le live : plus on est, plus elle monte', '🏆 Objectif : 10 000 briques, jusqu’à la stratosphère'];
  const P = 6, i = Math.floor(t / P) % msgs.length, k = (t % P) / P, op = k < 0.06 ? k / 0.06 : k > 0.94 ? (1 - k) / 0.06 : 1;
  return <div data-testid="ticker" style={{position: 'absolute', left: 0, right: 0, top: 500, textAlign: 'center', zIndex: 10}}>
    <span style={{display: 'inline-block', opacity: op, background: 'rgba(18,14,44,0.82)', color: '#fff', borderRadius: 22, padding: '4px 20px', fontWeight: 800, fontSize: 23, border: '3px solid rgba(255,200,61,0.8)'}}>{msgs[i]}</span></div>;
};

// ciel : étoiles qui défilent avec la hauteur, lune, nuages quand la tour devient très haute
const ETOILES = Array.from({length: 90}, (_, i) => [(i * 137) % 1080, (i * 263) % 1900, 1 + (i % 3)]);
const Ciel: React.FC<{t: number; camY: number}> = ({t, camY}) => (
  <>
    {ETOILES.map(([x, y, r], i) => <div key={i} style={{position: 'absolute', left: x, top: ((y + camY * 0.15) % 1920 + 1920) % 1920, width: r * 2, height: r * 2, borderRadius: r,
      background: '#fff', opacity: 0.35 + 0.35 * Math.sin(t * 2 + i)}} />)}
    <div style={{position: 'absolute', left: 840, top: 160 + camY * 0.02, width: 120, height: 120, borderRadius: 60, background: 'radial-gradient(circle at 40% 40%, #fffbe6, #f3dfa0)', boxShadow: '0 0 60px rgba(255,240,180,0.6)'}} />
    {[0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', left: ((i * 420 + t * (14 + i * 6)) % 1500) - 300, top: 700 + i * 180 + (camY * 0.3) % 600, width: 340, height: 70, borderRadius: 40,
      background: 'rgba(255,255,255,0.10)', filter: 'blur(4px)'}} />)}
  </>
);
// la ville au pied de la tour (descend quand la tour monte)
const Ville: React.FC<{camY: number}> = ({camY}) => {
  const y = SOL + camY;
  if (y > 2100) return null;
  return (
    <svg width={1080} height={700} style={{position: 'absolute', left: 0, top: y - 260}}>
      <path d="M0 220 L0 150 L60 150 L60 110 L120 110 L120 170 L170 170 L170 90 L180 60 L190 90 L190 170 L260 170 L260 130 L330 130 L330 180 L740 180 L740 120 L800 120 L800 160 L860 160 L860 70 L875 40 L890 70 L890 160 L960 160 L960 120 L1080 120 L1080 220 Z" fill="#1a1440" />
      <rect x={0} y={258} width={1080} height={442} fill="#2a2150" />
      <rect x={0} y={258} width={1080} height={10} fill="#d9a83a" opacity={0.6} />
      {Array.from({length: 26}, (_, i) => <rect key={i} x={20 + i * 41} y={140 + (i % 4) * 12} width={8} height={10} fill="#ffd56b" opacity={0.5} />)}
    </svg>
  );
};
