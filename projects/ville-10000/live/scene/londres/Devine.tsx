// Mini-jeu « Devine le dessin » (écran) : le peintre trace un dessin trait par trait sur la toile, le panneau montre
// le mot masqué (lettres dévoilées petit à petit), le temps et les champions du live ; le premier qui trouve dans le
// chat déclenche bandeau, feu d'artifice et points. Le mot n'arrive à l'écran qu'à la fin de la manche.
import React, {useRef} from 'react';
import type {LiveState} from '../LiveApp';
import {prepare, pointe} from './dessins';
import {PAPIER} from './Peinture';
import {ZONE} from './Panneaux';

export type MancheEtat = NonNullable<NonNullable<LiveState['devine']>['manche']>;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const PART_DESSIN = 0.6;     // le dessin est fini à 60 % du temps (la fin de manche sert aux derniers indices)

/** horloge locale de la manche (lisse entre deux états du serveur) */
export function useManche(state: LiveState | null) {
  const m = state?.devine?.manche ?? null;
  const ref = useRef<{id: number; t0: number; fin: number | null}>({id: 0, t0: 0, fin: null});
  const now = performance.now();
  if (m) {
    const t0 = now - m.ecouleS * 1000;
    if (ref.current.id !== m.id) ref.current = {id: m.id, t0, fin: null};
    else if (m.etat === 'jeu') ref.current.t0 = Math.min(ref.current.t0, t0);
    if (m.etat !== 'jeu' && ref.current.fin === null) ref.current.fin = now;
  }
  const ecoule = m ? (m.etat === 'jeu' ? (now - ref.current.t0) / 1000 : m.ecouleS) : 0;
  const k = !m ? 0 : m.etat === 'jeu' ? clamp(ecoule / (m.dureeS * PART_DESSIN)) : 1;
  const depuisFin = m && ref.current.fin !== null ? (now - ref.current.fin) / 1000 : 0;
  return {m, k, ecoule, depuisFin};
}

const cache = new Map<string, ReturnType<typeof prepare>>();
export const dessin = (id: string) => {let d = cache.get(id); if (!d) {d = prepare(id); cache.set(id, d);} return d;};
/** pointe du crayon, en pixels de l'écran */
export function crayon(id: string, k: number, T: {x: number; y: number; size: number}): [number, number] {
  const [u, v] = pointe(dessin(id), k), m = 0.08;
  return [T.x + T.size * (m + u / 100 * (1 - 2 * m)), T.y + T.size * (m + v / 100 * (1 - 2 * m))];
}

export const DessinDevine: React.FC<{m: MancheEtat; k: number; T: {x: number; y: number; size: number}; t: number; gagne: boolean}> = ({m, k, T, t, gagne}) => {
  const d = dessin(m.d), M = 0.08 * T.size, s = T.size * (1 - 0.16) / 100;
  return (
    <svg data-testid="dessin" width={T.size} height={T.size} style={{position: 'absolute', left: T.x, top: T.y, zIndex: 3}}>
      <rect width={T.size} height={T.size} fill={PAPIER} />
      {gagne && <rect width={T.size} height={T.size} fill="#ffc83d" opacity={0.18 + 0.08 * Math.sin(t * 6)} />}
      <g transform={`translate(${M},${M}) scale(${s})`}>
        {d.traits.map((tr, i) => {
          const loc = clamp((k - tr.a) / Math.max(1e-6, tr.b - tr.a));
          if (loc <= 0) return null;
          return <polyline key={i} points={tr.p.map((p) => p.join(',')).join(' ')} fill="none" stroke="#1d1832" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray={`${tr.l} ${tr.l + 1}`} strokeDashoffset={tr.l * (1 - loc)} />;
        })}
      </g>
    </svg>
  );
};

/** panneau du jeu (à la place de la file d'attente pendant la manche) */
export const PanneauDevine: React.FC<{m: MancheEtat; top: {pseudo: string; points: number}[]; t: number; ecoule: number}> = ({m, top, t, ecoule}) => {
  const Z = ZONE.file, reste = m.etat === 'jeu' ? Math.max(0, m.dureeS - ecoule) : 0, f = clamp(reste / m.dureeS);
  const lettres = [...m.masque];
  const L = Math.min(54, 520 / Math.max(5, lettres.length));
  const urgent = m.etat === 'jeu' && reste < 10;
  return (
    <div data-testid="devine" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, height: Z.h, borderRadius: 22, boxSizing: 'border-box', zIndex: 9,
      background: 'linear-gradient(160deg, rgba(40,16,70,0.95), rgba(14,10,40,0.95))', border: `4px solid ${urgent ? '#ff5d5d' : '#ffc83d'}`,
      boxShadow: `0 0 ${24 + 12 * Math.sin(t * (urgent ? 10 : 3))}px rgba(255,200,61,0.55)`, padding: '10px 18px', color: '#fff', fontFamily: 'system-ui, sans-serif'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
        <div style={{fontFamily: '"Archivo Black", sans-serif', fontSize: 34, transform: `rotate(${-1.5 + 1.5 * Math.sin(t * 2)}deg)`}}>✏️ DEVINE LE DESSIN !</div>
        <div style={{fontSize: 20, opacity: 0.8}}>manche {m.id}</div>
      </div>
      <div style={{fontSize: 22, color: '#ffd56b', marginTop: 2}}>{m.etat === 'jeu' ? 'Écris ta réponse dans le chat : le plus rapide gagne !' : m.gagnant ? `🏆 ${[...m.gagnant.pseudo].slice(0, 16).join('')} a trouvé en ${m.gagnant.s} s !` : '⌛ Personne n’a trouvé…'}</div>
      <div style={{display: 'flex', gap: 18, marginTop: 10}}>
        <div style={{flex: 1}}>
          <div data-testid="masque" style={{display: 'flex', gap: 6, flexWrap: 'nowrap', minHeight: L + 14}}>
            {lettres.map((c, i) => c === ' ' ? <span key={i} style={{width: L * 0.4}} /> : (
              <span key={i} style={{width: L, height: L + 10, borderBottom: '5px solid #ffc83d', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: '"Archivo Black", sans-serif', fontSize: L * 0.8, color: m.etat === 'gagne' ? '#7dff8a' : m.etat === 'perdu' ? '#ff9d9d' : '#fff',
                transform: c !== '_' && m.etat === 'jeu' ? `scale(${1 + 0.06 * Math.sin(t * 8 + i)})` : 'none'}}>{c === '_' ? '' : c}</span>))}
          </div>
          <div style={{marginTop: 14, height: 18, borderRadius: 9, background: 'rgba(255,255,255,0.12)', overflow: 'hidden'}}>
            <div style={{width: `${f * 100}%`, height: '100%', background: urgent ? '#ff5d5d' : 'linear-gradient(90deg, #ffc83d, #ff6fb5)'}} />
          </div>
          <div data-testid="devine-reste" style={{fontSize: 20, marginTop: 4, opacity: 0.85}}>{m.etat === 'jeu' ? `⏱ ${Math.ceil(reste)} s · ${lettres.filter((c) => c !== ' ').length} lettres` : 'prochaine manche bientôt'}</div>
        </div>
        <div data-testid="champions" style={{width: 250, background: 'rgba(255,255,255,0.07)', borderRadius: 14, padding: '6px 12px'}}>
          <div style={{fontWeight: 900, color: '#ffc83d', fontSize: 20}}>🏆 CHAMPIONS DU LIVE</div>
          {top.length ? top.slice(0, 3).map((x, i) => (
            <div key={x.pseudo} style={{display: 'flex', justifyContent: 'space-between', fontSize: 20, marginTop: 4, fontWeight: 800}}>
              <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 170}}>{['🥇', '🥈', '🥉'][i]} {x.pseudo}</span><span>{x.points}</span>
            </div>)) : <div style={{fontSize: 18, opacity: 0.7, marginTop: 6}}>Sois le premier !</div>}
        </div>
      </div>
    </div>
  );
};

/** bandeau de résultat au-dessus de la toile */
export const ResultatDevine: React.FC<{m: MancheEtat; age: number; points?: number}> = ({m, age, points}) => {
  if (m.etat === 'jeu' || age > 6.5) return null;
  const op = Math.min(1, age / 0.3) * Math.min(1, (6.5 - age) / 0.5), s = age < 0.5 ? 0.5 + age : 1 + 0.03 * Math.sin(age * 7);
  return (
    <div data-testid="devine-resultat" style={{position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', zIndex: 27, opacity: op, transform: `scale(${s})`}}>
      <div style={{display: 'inline-block', background: m.gagnant ? 'linear-gradient(#ffe08a, #f0b429)' : 'rgba(18,14,44,0.94)', color: m.gagnant ? '#1d1832' : '#fff',
        borderRadius: 26, padding: '12px 34px', border: '5px solid #1d1832', boxShadow: '0 12px 30px rgba(0,0,0,0.5)'}}>
        <div style={{fontFamily: '"Archivo Black", sans-serif', fontSize: 44}}>{m.gagnant ? `🏆 ${[...m.gagnant.pseudo].slice(0, 14).join('').toUpperCase()} A TROUVÉ !` : '⌛ PERSONNE N’A TROUVÉ'}</div>
        <div style={{fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 32}}>C’était : <b>{m.mot}</b>{m.gagnant ? ` · +${points ?? m.gagnant.points} point${(points ?? m.gagnant.points) > 1 ? 's' : ''}` : ''}</div>
      </div>
    </div>
  );
};
