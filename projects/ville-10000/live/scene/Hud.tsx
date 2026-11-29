// Habillage 2D du live. L'interface TikTok LIVE couvre le haut (~210 px) et le bas (chat, ~650 px) :
// toute l'information importante vit entre y = 220 et y = 1250.
//   226-352 appel « ABONNE-TOI » · 356-450 compteur + objectif du live · 456 « !moi » · 494-636 LA CORDE (polaroïds des
//   derniers peints, le portrait fini s'y envole et s'y accroche) · 642 statut · 684 « à suivre » · mur en dessous.
import React, {useRef, useState} from 'react';
import {clamp, EASE} from '../../src/lib/anim';
import type {Fx, Item, LiveState, Paint} from './LiveApp';
import {nowFrame, panelScreen} from './LiveApp';
import {sound} from './sound';

const FONT = '"Archivo Black", "Noto Color Emoji", sans-serif';
const CX = 540;
const shadow = '0 5px 0 rgba(4,6,22,0.6), 0 0 26px rgba(4,6,22,0.85)';
const fmt = (n: number) => n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' '); // espaces insécables -> espace simple
const debug = new URLSearchParams(location.search).has('zones');
const showFps = new URLSearchParams(location.search).has('fps');
const line = (top: number, children: React.ReactNode, style: React.CSSProperties = {}) => (
  <div style={{position: 'absolute', top, width: 1080, textAlign: 'center', textShadow: shadow, ...style}}>{children}</div>
);

// ------------------------------------------------------------------ la corde à polaroïds
export const LINE = {slots: 8, x0: 76, dx: 126, y: 494, sag: 10, cardW: 112, cardH: 132, photo: 94};
export const slotX = (i: number) => LINE.x0 + i * LINE.dx;
export const ropeY = (x: number) => LINE.y + LINE.sag * (1 - ((x - 540) / 620) ** 2);
const monoCache = new Map<string, string>();
/** Monogramme miniature (personne sans photo exploitable). */
function miniMono(pseudo: string) {
  if (monoCache.has(pseudo)) return monoCache.get(pseudo)!;
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 160, 160); grd.addColorStop(0, '#ff4f8b'); grd.addColorStop(1, '#5fd3ff');
  g.fillStyle = grd; g.beginPath(); g.arc(80, 80, 70, 0, Math.PI * 2); g.fill();
  const letters = [...pseudo.replace(/[^\p{L}\p{N}]/gu, '')].slice(0, 2).join('').toUpperCase() || '?';
  g.font = `${letters.length > 1 ? 62 : 80}px "Archivo Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#16122a'; g.lineJoin = 'round'; g.strokeText(letters, 80, 86); g.fillStyle = '#ffc24a'; g.fillText(letters, 80, 86);
  const url = c.toDataURL(); monoCache.set(pseudo, url); return url;
}
/** Image du portrait : moitié gauche de l'atlas (médaillon en couleurs, transparent autour). */
const Photo: React.FC<{it: Item; size: number}> = ({it, size}) => it.portrait
  ? <div style={{width: size, height: size, backgroundImage: `url(${it.portrait}?v=${it.n})`, backgroundSize: '200% 100%', backgroundPosition: '0% 0%',
      filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.35))'}} />
  : <img src={miniMono(it.pseudo)} width={size} height={size} style={{display: 'block'}} />;

const Card: React.FC<{it: Item; x: number; y: number; scale?: number; rot?: number; z?: number}> = ({it, x, y, scale = 1, rot = 0, z = 1}) => (
  <div data-testid="carte" data-n={it.n} style={{position: 'absolute', left: x - LINE.cardW / 2, top: y, width: LINE.cardW, height: LINE.cardH, zIndex: z,
    transform: `scale(${scale}) rotate(${rot}deg)`, transformOrigin: '50% 0%', background: '#fbf8f0', borderRadius: 6,
    boxShadow: '0 6px 14px rgba(0,0,0,0.45)', textShadow: 'none'}}>
    <div style={{position: 'absolute', left: (LINE.cardW - LINE.photo) / 2, top: 7}}><Photo it={it} size={LINE.photo} /></div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 102, fontSize: 14, lineHeight: '16px', color: '#1d1832', textAlign: 'center',
      overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', padding: '0 4px'}}>{it.pseudo}</div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 117, fontSize: 11, color: '#7a6fa8', textAlign: 'center'}}>N°{fmt(it.n)}</div>
    {/* pince à linge */}
    <div style={{position: 'absolute', left: LINE.cardW / 2 - 7, top: -14, width: 14, height: 28, borderRadius: 3, background: 'linear-gradient(90deg,#d8b27a,#b98a50)',
      boxShadow: '0 1px 2px rgba(0,0,0,0.5)'}} />
  </div>
);

/**
 * Corde : les derniers peints (le plus récent à gauche). Pendant l'effacement, le portrait fini quitte le mur, rapetisse
 * et vient s'accrocher en première place ; les autres glissent d'un cran. Une pièce qui vient d'arriver se balance.
 */
const Corde: React.FC<{frame: number; recent: Item[]; flight: {item: Item; k: number} | null}> = ({frame: f, recent, flight}) => {
  const landed = useRef(new Map<number, number>());   // n -> image d'arrivée (balancement)
  const hung = useRef<Item | null>(null);             // arrivé à l'écran, pas encore confirmé par le serveur
  if (flight && flight.k >= 1) hung.current = flight.item;
  if (hung.current && recent.some((r) => r.n === hung.current!.n)) hung.current = null;
  let items = recent.filter((r) => !r.retire && r.n !== flight?.item.n);
  if (hung.current && !flight) items = [hung.current, ...items.filter((r) => r.n !== hung.current!.n)];
  items = items.slice(0, LINE.slots);
  const shift = flight ? EASE.sine(clamp(flight.k * 1.6)) : 0;
  for (const it of items) if (!landed.current.has(it.n)) landed.current.set(it.n, f);
  if (flight && flight.k >= 0.98 && !landed.current.has(flight.item.n)) landed.current.set(flight.item.n, f);
  const path = Array.from({length: 23}, (_, i) => {const x = -40 + i * 52.7; return `${i ? 'L' : 'M'}${x.toFixed(1)},${ropeY(x).toFixed(1)}`;}).join(' ');
  return (
    <div data-testid="corde" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <path d={path} stroke="#120e22" strokeWidth={8} fill="none" opacity={0.55} transform="translate(0,3)" />
        <path d={path} stroke="#f1dfb8" strokeWidth={4.5} fill="none" />
      </svg>
      {/* pinces libres : il reste de la place pour toi */}
      {Array.from({length: LINE.slots}, (_, i) => i).filter((i) => i >= items.length + (flight ? 1 : 0)).map((i) => {
        const x = slotX(i);
        return <div key={`p${i}`} style={{position: 'absolute', left: x - 7, top: ropeY(x) - 13, width: 14, height: 28, borderRadius: 3, opacity: 0.85,
          background: 'linear-gradient(90deg,#d8b27a,#b98a50)', boxShadow: '0 1px 2px rgba(0,0,0,0.5)', transform: `rotate(${3 * Math.sin(f / 35 + i)}deg)`}} />;
      })}
      {items.map((it, i) => {
        const x = slotX(i + shift);
        if (x > 1110) return null;
        const t = (f - (landed.current.get(it.n) ?? f)) / 30;
        const rot = 9 * Math.exp(-t / 0.7) * Math.sin(t * 9) + 1.6 * Math.sin(f / 40 + it.n);
        return <Card key={it.n} it={it} x={x} y={ropeY(x) - 2} rot={rot} />;
      })}
      {flight && (() => {
        const k = EASE.sine(clamp(flight.k));
        const startScale = (panelScreen.r * 2) / LINE.photo;      // la photo de la carte a la taille du médaillon du mur
        const x = panelScreen.x + (slotX(0) - panelScreen.x) * k;
        const y0 = panelScreen.y - (7 + LINE.photo / 2) * startScale; // le haut de la carte, photo centrée sur le médaillon
        const y = y0 + (ropeY(slotX(0)) - 2 - y0) * k;
        return <Card it={flight.item} x={x} y={y} scale={startScale + (1 - startScale) * k} rot={-6 * Math.sin(k * Math.PI)} z={5} />;
      })()}
    </div>
  );
};

const BULLES = ['TROP STYLÉ !', 'MAGNIFIQUE !', 'QUEL STYLE !', 'CHEF-D’ŒUVRE !', 'INCROYABLE !', 'BIENVENUE !'];

export const Hud: React.FC<{frame: number; state: LiveState | null; paint: Paint | null; phase: string | null; k?: number; online: boolean; fx?: Fx[];
  demoVisible?: boolean}> =
  ({frame: f, state, paint, phase, k = 0, online, fx = [], demoVisible = false}) => {
    const [unlocked, setUnlocked] = useState(false);
    const total = state?.total ?? 0, goal = state?.goal ?? 10000;
    const it = paint?.item;
    const queue = (state?.queue ?? []).filter((q) => q.n !== it?.n);
    const pct = clamp(total / goal);
    const idle = !phase && queue.length === 0;
    const toast = fx.filter((x) => x.kind === 'toast' && nowFrame() - x.at < 120).slice(-1)[0];
    // objectif du live : abonnés gagnés pendant CE live, barre du palier en cours ; célébration ~5 s quand il est atteint
    const se = state?.session;
    const party = fx.filter((x) => x.kind === 'objectif' && nowFrame() - x.at < 165).slice(-1)[0];
    const pk = party ? (nowFrame() - party.at) / 165 : 0;
    const goalPct = se ? clamp((se.abonnes - se.base) / Math.max(1, se.objectif - se.base)) : 0;
    const recent = [...(state?.recent ?? [])].reverse();
    const flight = it && phase === 'effacement' && !it.retire ? {item: it, k} : null;
    const status: Record<string, React.ReactNode> = {
      approche: <>AU TOUR DE : <span style={{color: '#ffc24a'}}>{it?.pseudo}</span></>,
      peinture: <>🎨 EN PEINTURE : <span style={{color: '#ffc24a'}}>{it?.pseudo}</span></>,
      pose: <>BIENVENUE <span style={{color: '#ffc24a'}}>{it?.pseudo}</span> !</>,
      effacement: <>MERCI <span style={{color: '#ffc24a'}}>{it?.pseudo}</span> 👋 AU SUIVANT !</>,
    };
    const bubble = it && (phase === 'pose' ? BULLES[it.n % BULLES.length] : phase === 'effacement' ? 'AU SUIVANT !' : null);
    return (
      <div data-testid="hud" style={{position: 'absolute', inset: 0, width: 1080, height: 1920, pointerEvents: 'none', fontFamily: FONT, color: '#fff'}}>
        <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 85% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(2,4,18,0.6) 100%)'}} />
        {party ? line(226, <div data-testid="objectif-atteint" style={{transform: `scale(${pk < 0.08 ? 0.6 + 5 * pk : 1 + 0.03 * Math.sin(f / 3)})`}}>
          <div style={{fontSize: 54, color: '#7dff8a', lineHeight: 1.1, whiteSpace: 'nowrap'}}>🎉 OBJECTIF ATTEINT{'\u00a0'}!</div>
          <div style={{fontSize: 28, marginTop: 4, whiteSpace: 'nowrap'}}>{fmt(party.atteint ?? 0)} ABONNÉS PENDANT CE LIVE</div>
          <div style={{fontSize: 26, color: '#ffc24a', whiteSpace: 'nowrap'}}>PROCHAIN OBJECTIF{'\u00a0'}: {fmt(party.prochain ?? 0)}</div>
        </div>) : line(228, <>
          <div style={{fontSize: 84, color: '#ffc24a', lineHeight: 1, transform: `scale(${1 + 0.04 * Math.sin(f / 5)})`}}>ABONNE-TOI</div>
          <div style={{fontSize: 31, marginTop: 8, whiteSpace: 'nowrap'}}>LE GRAFFEUR PEINT TA PHOTO DE PROFIL 🎨</div>
        </>)}
        {/* compteur + objectif du live (compacts) */}
        <div style={{position: 'absolute', top: 356, left: CX - 280, width: 560, background: 'rgba(8,12,36,0.72)',
          border: `3px solid ${party ? '#7dff8a' : 'rgba(255,194,74,0.6)'}`, borderRadius: 24, padding: '1px 20px 5px', textAlign: 'center',
          boxShadow: party ? `0 0 ${30 + 20 * Math.sin(f / 3)}px rgba(125,255,138,0.7)` : '0 10px 40px rgba(0,0,0,0.45)'}}>
          <div style={{display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 10}}>
            <span data-testid="total" style={{fontSize: 38, color: '#ffc24a'}}>{fmt(total)}</span><span style={{fontSize: 26}}>/ {fmt(goal)}</span>
            <span style={{fontSize: 18, letterSpacing: '0.2em', marginLeft: 6}}>HABITANTS</span>
          </div>
          <div style={{height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.14)', marginTop: 2, overflow: 'hidden'}}>
            <div style={{width: `${Math.max(1, pct * 100)}%`, height: '100%', background: '#ffc24a'}} />
          </div>
          {se && <div data-testid="objectif" style={{display: 'flex', alignItems: 'center', gap: 10, marginTop: 3}}>
            <span style={{fontSize: 16, letterSpacing: '0.08em', whiteSpace: 'nowrap'}}>🎯 OBJECTIF DU LIVE</span>
            <div style={{flex: 1, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.14)', overflow: 'hidden'}}>
              <div style={{width: `${Math.max(2, goalPct * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #ff4f8b, #ffc24a)', transition: 'width 0.6s'}} />
            </div>
            <span style={{fontSize: 22, color: '#ff8fb5', whiteSpace: 'nowrap'}}>{fmt(se.abonnes)}<span style={{fontSize: 17, color: '#fff'}}> / {fmt(se.objectif)}</span></span>
          </div>}
        </div>
        {line(456, <span style={{fontSize: 20, color: '#cfd6ff'}}>DÉJÀ ABONNÉ ? ÉCRIS <span style={{color: '#ffc24a'}}>!moi</span> DANS LE CHAT</span>)}
        <Corde frame={f} recent={recent} flight={flight} />
        {phase && it && line(642, <span data-testid="status" style={{fontSize: 34}}>{status[phase]}</span>)}
        {queue.length > 0 && line(684, <span data-testid="next" style={{fontSize: 23, color: '#dfe4ff'}}>
          À SUIVRE : {queue.slice(0, 3).map((q) => q.pseudo).join(' · ')}{queue.length > 3 ? ` (+${queue.length - 3})` : ''}</span>)}
        {/* bulle du graffeur */}
        {bubble && <div data-testid="bulle" style={{position: 'absolute', left: 760, top: 862, transform: `scale(${phase === 'pose' ? EASE.backOut(clamp(k * 6)) : 1})`,
          transformOrigin: '80% 100%', background: '#fff', color: '#16122a', fontSize: 28, padding: '10px 18px', borderRadius: 22, textShadow: 'none',
          boxShadow: '0 6px 0 rgba(4,6,22,0.45)', whiteSpace: 'nowrap'}}>{bubble}
          <div style={{position: 'absolute', right: 46, bottom: -16, width: 0, height: 0, borderLeft: '12px solid transparent', borderRight: '12px solid transparent', borderTop: '18px solid #fff'}} />
        </div>}
        {/* file vide : l'appel s'affiche sur le mur vide ; pendant l'invitation peinte, c'est le mur qui parle */}
        {idle && !demoVisible && line(850, <div data-testid="idle" style={{transform: `scale(${1 + 0.03 * Math.sin(f / 6)})`}}>
          <div style={{fontSize: 60, color: '#ffc24a'}}>TON PORTRAIT ICI ?</div>
          <div style={{fontSize: 44, marginTop: 8}}>ABONNE-TOI :</div>
          <div style={{fontSize: 44}}>TU PASSES TOUT DE SUITE !</div>
        </div>)}
        {toast && line(1150, <span style={{fontSize: 30, background: 'rgba(8,12,36,0.8)', padding: '10px 24px', borderRadius: 24, textShadow: 'none'}}>{toast.text}</span>)}
        {/* état technique : discret (les spectateurs le voient) ; l'état de TikTok n'est affiché que dans la régie */}
        {!online && <div data-testid="offline" style={{position: 'absolute', left: 24, top: 1240, fontSize: 18, color: '#ff9d9d', opacity: 0.7, fontFamily: 'system-ui, sans-serif'}}>● reconnexion…</div>}
        {!unlocked && sound.blocked && (
          <div onClick={() => {sound.resume(); setUnlocked(true);}} style={{position: 'absolute', bottom: 40, left: 40, pointerEvents: 'auto', cursor: 'pointer',
            background: 'rgba(0,0,0,0.7)', padding: '14px 22px', borderRadius: 16, fontSize: 28}}>🔈 cliquer pour activer le son</div>
        )}
        {showFps && <div data-testid="fps" style={{position: 'absolute', top: 10, right: 10, fontSize: 22, background: 'rgba(0,0,0,0.6)', padding: '4px 10px', borderRadius: 8, textShadow: 'none'}}>
          {String((window as unknown as {__live?: {fps?: number}}).__live?.fps ?? '…')} img/s</div>}
        {debug && <>
          <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 210, background: 'rgba(255,0,60,0.3)'}} />
          <div style={{position: 'absolute', left: 0, bottom: 0, width: 1080, height: 650, background: 'rgba(255,0,60,0.3)'}} />
        </>}
      </div>
    );
  };
