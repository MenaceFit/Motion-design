// Habillage 2D du live. Zones : l'interface TikTok LIVE couvre le haut (~200 px) et le bas (chat, ~650 px) :
// toute l'information importante vit entre y = 220 et y = 1250.
import React, {useState} from 'react';
import {clamp} from '../../src/lib/anim';
import type {Fx, LiveState, Paint} from './LiveApp';
import {sound} from './sound';

const FONT = '"Archivo Black", "Noto Color Emoji", sans-serif';
const CX = 540;
const shadow = '0 6px 0 rgba(4,6,22,0.55), 0 0 30px rgba(4,6,22,0.8)';
const fmt = (n: number) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const debug = new URLSearchParams(location.search).has('zones');

export const Hud: React.FC<{frame: number; state: LiveState | null; paint: Paint | null; u: number; fx: Fx[]}> = ({frame: f, state, paint, u}) => {
  const [unlocked, setUnlocked] = useState(false);
  const total = state?.total ?? 0, goal = state?.goal ?? 10000;
  const painting = !!paint && u < 1;
  const it = paint?.item;
  const queue = state?.queue ?? [];
  const pulse = 1 + 0.04 * Math.sin(f / 5);
  const next = queue.filter((q) => q.id !== it?.id).slice(0, 3);
  const idle = !painting && queue.length === 0;
  const pct = clamp(total / goal);
  return (
    <div style={{position: 'absolute', inset: 0, width: 1080, height: 1920, pointerEvents: 'none', fontFamily: FONT, color: '#fff'}}>
      {/* vignette */}
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 85% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(2,4,18,0.6) 100%)'}} />
      {/* bandeau : la promesse du live */}
      <div style={{position: 'absolute', top: 232, width: 1080, textAlign: 'center', textShadow: shadow}}>
        <div style={{fontSize: 104, color: '#ffc24a', lineHeight: 1, transform: `scale(${pulse})`}}>ABONNE-TOI</div>
        <div style={{fontSize: 46, marginTop: 10}}>LE GRAFFEUR TE DESSINE EN DIRECT 🎨</div>
      </div>
      {/* compteur */}
      <div style={{position: 'absolute', top: 420, left: CX - 300, width: 600, background: 'rgba(8,12,36,0.66)', border: '3px solid rgba(255,194,74,0.6)',
        borderRadius: 30, padding: '12px 26px 14px', textAlign: 'center', boxShadow: '0 10px 40px rgba(0,0,0,0.45)'}}>
        <div style={{display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 12}}>
          <span style={{fontSize: 70, color: '#ffc24a'}}>{fmt(total)}</span><span style={{fontSize: 42}}>/ {fmt(goal)}</span>
          <span style={{fontSize: 26, letterSpacing: '0.2em', marginLeft: 8}}>HABITANTS</span>
        </div>
        <div style={{height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.14)', marginTop: 8, overflow: 'hidden'}}>
          <div style={{width: `${Math.max(1, pct * 100)}%`, height: '100%', background: '#ffc24a'}} />
        </div>
        {!!state?.liveFollows && <div style={{fontSize: 24, marginTop: 8, color: '#cfd6ff'}}>+{fmt(state.liveFollows)} pendant ce live — merci !</div>}
      </div>
      {/* file vide : appel direct */}
      {idle && (
        <div style={{position: 'absolute', top: 636, width: 1080, textAlign: 'center', textShadow: shadow, transform: `scale(${1 + 0.03 * Math.sin(f / 6)})`}}>
          <div style={{fontSize: 58, color: '#ffc24a'}}>LA FILE EST VIDE</div>
          <div style={{fontSize: 44}}>ABONNE-TOI : TU PASSES</div>
          <div style={{fontSize: 44}}>TOUT DE SUITE !</div>
        </div>
      )}
      {/* à suivre */}
      {!idle && (
        <div style={{position: 'absolute', top: 630, width: 1080, textAlign: 'center', textShadow: shadow}}>
          {painting && it && <div style={{fontSize: 40, color: '#ffc24a'}}>🎨 {u < 0.6 ? 'EN PEINTURE' : 'BIENVENUE'} : {it.pseudo}</div>}
          {next.length > 0 && <div style={{fontSize: 30, marginTop: 8, color: '#dfe4ff'}}>À SUIVRE : {next.map((q) => q.pseudo).join(' · ')}{queue.length > 4 ? ` (+${queue.length - 4})` : ''}</div>}
        </div>
      )}
      {/* rappel pour les anciens abonnés */}
      <div style={{position: 'absolute', top: 578, width: 1080, textAlign: 'center', fontSize: 28, color: '#cfd6ff', textShadow: shadow, opacity: 0.95}}>
        DÉJÀ ABONNÉ ? ÉCRIS <span style={{color: '#ffc24a'}}>!moi</span> DANS LE CHAT
      </div>
      {/* son : clic de déblocage hors OBS */}
      {!unlocked && sound.blocked && (
        <div onClick={() => {sound.resume(); setUnlocked(true);}} style={{position: 'absolute', bottom: 40, left: 40, pointerEvents: 'auto', cursor: 'pointer',
          background: 'rgba(0,0,0,0.7)', padding: '14px 22px', borderRadius: 16, fontSize: 28}}>🔈 cliquer pour activer le son</div>
      )}
      {state && !state.connected && state.mode !== 'manuel' && (
        <div style={{position: 'absolute', top: 1260, left: CX - 250, width: 500, textAlign: 'center', fontSize: 22, color: '#ff9d9d', opacity: 0.85}}>⚠ connexion TikTok en cours…</div>
      )}
      {debug && <>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 210, background: 'rgba(255,0,60,0.3)'}} />
        <div style={{position: 'absolute', left: 0, bottom: 0, width: 1080, height: 650, background: 'rgba(255,0,60,0.3)'}} />
      </>}
    </div>
  );
};
