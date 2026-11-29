// Habillage 2D du live. L'interface TikTok LIVE couvre le haut (~210 px) et le bas (chat, ~650 px) :
// toute l'information importante vit entre y = 220 et y = 1250.
import React, {useState} from 'react';
import {clamp} from '../../src/lib/anim';
import type {Fx, LiveState, Paint} from './LiveApp';
import {nowFrame} from './LiveApp';
import {sound} from './sound';

const FONT = '"Archivo Black", "Noto Color Emoji", sans-serif';
const CX = 540;
const shadow = '0 6px 0 rgba(4,6,22,0.6), 0 0 30px rgba(4,6,22,0.85)';
const fmt = (n: number) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const debug = new URLSearchParams(location.search).has('zones');
const showFps = new URLSearchParams(location.search).has('fps');
const line = (top: number, children: React.ReactNode, style: React.CSSProperties = {}) => (
  <div style={{position: 'absolute', top, width: 1080, textAlign: 'center', textShadow: shadow, ...style}}>{children}</div>
);

export const Hud: React.FC<{frame: number; state: LiveState | null; paint: Paint | null; phase: string | null; online: boolean; fx?: Fx[]; demoVisible?: boolean}> =
  ({frame: f, state, paint, phase, online, fx = [], demoVisible = false}) => {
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
    const status: Record<string, React.ReactNode> = {
      approche: <>AU TOUR DE : <span style={{color: '#ffc24a'}}>{it?.pseudo}</span></>,
      peinture: <>🎨 EN PEINTURE : <span style={{color: '#ffc24a'}}>{it?.pseudo}</span></>,
      pose: <>BIENVENUE <span style={{color: '#ffc24a'}}>{it?.pseudo}</span> !</>,
      effacement: <>MERCI <span style={{color: '#ffc24a'}}>{it?.pseudo}</span> 👋 AU SUIVANT !</>,
    };
    return (
      <div data-testid="hud" style={{position: 'absolute', inset: 0, width: 1080, height: 1920, pointerEvents: 'none', fontFamily: FONT, color: '#fff'}}>
        <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 85% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(2,4,18,0.6) 100%)'}} />
        {party ? line(226, <div data-testid="objectif-atteint" style={{transform: `scale(${pk < 0.08 ? 0.6 + 5 * pk : 1 + 0.03 * Math.sin(f / 3)})`}}>
          <div style={{fontSize: 60, color: '#7dff8a', lineHeight: 1.1, whiteSpace: 'nowrap'}}>🎉 OBJECTIF ATTEINT{'\u00a0'}!</div>
          <div style={{fontSize: 34, marginTop: 10, whiteSpace: 'nowrap'}}>{fmt(party.atteint ?? 0)} ABONNÉS PENDANT CE LIVE</div>
          <div style={{fontSize: 30, color: '#ffc24a', whiteSpace: 'nowrap'}}>PROCHAIN OBJECTIF{'\u00a0'}: {fmt(party.prochain ?? 0)}</div>
        </div>) : line(232, <>
          <div style={{fontSize: 96, color: '#ffc24a', lineHeight: 1, transform: `scale(${1 + 0.04 * Math.sin(f / 5)})`}}>ABONNE-TOI</div>
          <div style={{fontSize: 38, marginTop: 8}}>LE GRAFFEUR PEINT TA PHOTO</div>
          <div style={{fontSize: 38}}>DE PROFIL EN DIRECT 🎨</div>
        </>)}
        {/* compteur */}
        <div style={{position: 'absolute', top: 440, left: CX - 290, width: 580, background: 'rgba(8,12,36,0.7)',
          border: `3px solid ${party ? '#7dff8a' : 'rgba(255,194,74,0.6)'}`, borderRadius: 28, padding: '6px 22px 9px', textAlign: 'center',
          boxShadow: party ? `0 0 ${30 + 20 * Math.sin(f / 3)}px rgba(125,255,138,0.7)` : '0 10px 40px rgba(0,0,0,0.45)'}}>
          <div style={{display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 10}}>
            <span data-testid="total" style={{fontSize: 52, color: '#ffc24a'}}>{fmt(total)}</span><span style={{fontSize: 32}}>/ {fmt(goal)}</span>
            <span style={{fontSize: 21, letterSpacing: '0.2em', marginLeft: 6}}>HABITANTS</span>
          </div>
          <div style={{height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.14)', marginTop: 3, overflow: 'hidden'}}>
            <div style={{width: `${Math.max(1, pct * 100)}%`, height: '100%', background: '#ffc24a'}} />
          </div>
          {se && <div data-testid="objectif" style={{display: 'flex', alignItems: 'center', gap: 12, marginTop: 7}}>
            <span style={{fontSize: 19, letterSpacing: '0.08em', whiteSpace: 'nowrap'}}>🎯 OBJECTIF DU LIVE</span>
            <div style={{flex: 1, height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.14)', overflow: 'hidden'}}>
              <div style={{width: `${Math.max(2, goalPct * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #ff4f8b, #ffc24a)', transition: 'width 0.6s'}} />
            </div>
            <span style={{fontSize: 26, color: '#ff8fb5', whiteSpace: 'nowrap'}}>{fmt(se.abonnes)}<span style={{fontSize: 20, color: '#fff'}}> / {fmt(se.objectif)}</span></span>
          </div>}
        </div>
        {line(574, <span style={{fontSize: 26, color: '#cfd6ff'}}>DÉJÀ ABONNÉ ? ÉCRIS <span style={{color: '#ffc24a'}}>!moi</span> DANS LE CHAT</span>)}
        {phase && it && line(612, <span data-testid="status" style={{fontSize: 38}}>{status[phase]}</span>)}
        {queue.length > 0 && line(660, <span data-testid="next" style={{fontSize: 27, color: '#dfe4ff'}}>
          À SUIVRE : {queue.slice(0, 3).map((q) => q.pseudo).join(' · ')}{queue.length > 3 ? ` (+${queue.length - 3})` : ''}</span>)}
        {/* file vide : l'appel s'affiche sur le mur vide */}
        {/* pendant l'invitation peinte, c'est le mur qui parle : le texte s'efface */}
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
