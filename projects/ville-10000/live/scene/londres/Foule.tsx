// La petite foule de l'atelier : chaque personne qui commente devient un petit Londonien (sa photo en visage, un
// chapeau melon ou un haut-de-forme) qui arrive en marchant près du gentleman et lève une bulle. La bulle dit « moi ! »
// pour ceux qui entrent dans la file, sinon un emoji : JAMAIS le texte du commentaire (rien d'insultant à l'écran).
import React, {useRef} from 'react';
import type {Fx, Item} from '../LiveApp';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const MANTEAUX = ['#7c1d2c', '#1e2752', '#2f5d4a', '#6b4a2b', '#4a2f6b', '#8a5a1e', '#1f4f6b', '#5a1f4a'];
const EMOJIS = ['👏', '✨', '😍', '🎨', '🔥', '❤️'];
type Perso = {cle: string; pseudo: string; n: number | null; arrive: number; bulle: string; bulleAt: number; slot: number};
// places sur la terrasse, à gauche du gentleman (du fond vers l'avant)
const SLOTS: [number, number, number][] = [[38, 1585, 0.82], [104, 1572, 0.8], [168, 1590, 0.84], [62, 1650, 0.95], [132, 1662, 0.97], [16, 1712, 1.05], [92, 1726, 1.08], [166, 1740, 1.1], [222, 1660, 0.95]];

export const Foule: React.FC<{fx: Fx[]; t: number; items: Item[]; mot?: string}> = ({fx, t, items, mot = 'moi !'}) => {
  const st = useRef<{vus: Set<string>; persos: Perso[]}>({vus: new Set(), persos: []});
  const s = st.current;
  for (const x of fx) {
    if (x.kind !== 'comment' && x.kind !== 'place') continue;
    const id = `${x.kind}:${x.at}:${x.pseudo}`;
    if (s.vus.has(id)) continue;
    s.vus.add(id); if (s.vus.size > 400) s.vus.clear();
    const cle = (x.pseudo ?? '').toLowerCase();
    if (!cle) continue;
    const bulle = x.kind === 'place' ? mot : EMOJIS[(x.at + cle.length) % EMOJIS.length];
    const p = s.persos.find((q) => q.cle === cle);
    if (p) {p.bulle = bulle; p.bulleAt = t; if (x.n) p.n = x.n; continue;}
    const libres = SLOTS.map((_, i) => i).filter((i) => !s.persos.some((q) => q.slot === i));
    let slot = libres[0];
    if (slot === undefined) {const vieux = s.persos.sort((a, b) => a.bulleAt - b.bulleAt).shift()!; slot = vieux.slot;}   // le plus ancien laisse sa place
    s.persos.push({cle, pseudo: x.pseudo ?? '', n: x.n ?? null, arrive: t, bulle, bulleAt: t, slot});
  }
  return (
    <div data-testid="foule" style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4}}>
      {[...s.persos].sort((a, b) => SLOTS[a.slot][1] - SLOTS[b.slot][1]).map((p) => {
        const [sx, sy, sc] = SLOTS[p.slot];
        const a = t - p.arrive, k = clamp(a / 1.2), marche = k < 1;
        const x = -120 + (sx + 120) * (1 - Math.pow(1 - k, 2));
        const pas = marche ? Math.abs(Math.sin(a * 11)) * 8 : Math.abs(Math.sin(t * 2.2 + p.slot)) * 2;
        const ab = t - p.bulleAt, bo = ab < 3.2 ? Math.min(1, ab / 0.15) * Math.min(1, (3.2 - ab) / 0.4) : 0;
        const photo = p.n !== null ? items.find((it) => it.n === p.n)?.peinture : undefined;
        const c = MANTEAUX[(p.cle.charCodeAt(0) + p.cle.length) % MANTEAUX.length];
        const melon = p.cle.length % 2 === 0;
        return (
          <div key={p.cle} data-testid="spectateur" style={{position: 'absolute', left: x, top: sy - 150 * sc - pas, width: 70, height: 160, transform: `scale(${sc})`, transformOrigin: '50% 100%'}}>
            {/* bulle */}
            {bo > 0 && <div style={{position: 'absolute', left: 8, top: -52, opacity: bo, transform: `scale(${0.6 + 0.4 * bo})`, transformOrigin: '20% 100%', background: '#fffdf6', border: '3px solid #1d1832',
              borderRadius: 16, padding: '2px 10px', fontFamily: '"Playfair Display", Georgia, serif', fontWeight: 900, fontSize: 22, color: '#1d1832', whiteSpace: 'nowrap'}}>{p.bulle}</div>}
            <svg width={70} height={160} viewBox="0 0 70 160" style={{overflow: 'visible'}}>
              <ellipse cx={35} cy={158} rx={24} ry={5} fill="#000" opacity={0.25} />
              <rect x={22} y={118} width={10} height={38} rx={4} fill="#2b2f45" transform={marche ? `rotate(${12 * Math.sin(a * 11)} 27 118)` : undefined} />
              <rect x={38} y={118} width={10} height={38} rx={4} fill="#2b2f45" transform={marche ? `rotate(${-12 * Math.sin(a * 11)} 43 118)` : undefined} />
              <path d="M14 72 Q35 60 56 72 L58 124 Q35 130 12 124 Z" fill={c} />
              <path d="M30 70 L35 96 L40 70" fill="#fbf7ef" />
              <circle cx={35} cy={44} r={24} fill="#f4cfae" />
              <clipPath id={`visage-${p.cle}`}><circle cx={35} cy={44} r={22} /></clipPath>
              {photo ? <image href={photo} x={13} y={22} width={44} height={44} clipPath={`url(#visage-${p.cle})`} preserveAspectRatio="xMidYMid slice" />
                : <text x={35} y={52} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={900} fontSize={22} fill={c}>{[...p.pseudo][0]?.toUpperCase() ?? '?'}</text>}
              <circle cx={35} cy={44} r={23} fill="none" stroke="#1d1832" strokeWidth={2} />
              {melon ? <><ellipse cx={35} cy={24} rx={26} ry={5} fill="#141018" /><path d="M17 24 Q17 4 35 4 Q53 4 53 24 Z" fill="#141018" /></>
                : <><ellipse cx={35} cy={24} rx={26} ry={5} fill="#141018" /><rect x={20} y={-6} width={30} height={30} rx={3} fill="#141018" /><rect x={20} y={14} width={30} height={5} fill="#7c1d2c" /></>}
            </svg>
          </div>
        );
      })}
    </div>
  );
};
