// Live « Le peintre de Londres » (décor par défaut) : même serveur, même file, même portrait peint en étapes que la
// Grande Place 3D (?decor=ville), dans une illustration 2D animée : Big Ben à l'heure réelle, grande roue, bus, Tamise,
// peintre qui peint vraiment, textes animés, objectif de likes -> feu d'artifice + cloche.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useLive, useClock, useDemo, phaseOf, nowFrame, currentFps, FPS, type Item, type Paint} from '../LiveApp';
import {monogram, inviteTextures} from '../Mural';
import {sound} from '../sound';
import {Decor} from './Decor';
import {Peintre, pinceauMonde, type PeintreEtat} from './Peintre';
import {Toile, brushUV} from './Toile';
import {Enseigne, BarreLikes, PanneauFile, Galerie, Plaque, Bulle, ZONE} from './Panneaux';
import {Feux, lancerFeux, feuxActifs} from './Feux';
import {voix} from './voix';
import {Album, Reactions, PanneauVote, Partage, Record, type Annonce} from './Album';
import './londres.css';

const BULLES = ['Brilliant !', 'Magnifique !', 'Quel style !', 'Chef-d’œuvre !', 'Lovely !', 'Superbe !'];
const T = ZONE.toile;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sineIO = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));

type Img = {src: TexImageSource | null; atlas: boolean; loaded: boolean; failed: boolean};
/** Images des portraits (atlas du serveur) : chargées à l'avance pour le suivant, oubliées une fois peintes. */
function usePortraitImages(it: Item | null, next: Item | null) {
  const cache = useRef(new Map<number, Img & {url: string | null}>());
  const [, bump] = useState(0);
  const ensure = (x: Item | null) => {
    if (!x) return;
    const url = x.portrait;
    const old = cache.current.get(x.n);
    if (old && (old.url === url || old.failed)) return;
    const colors = x.look ? [x.look.tenue, x.look.accent] : undefined;
    if (!url) {cache.current.set(x.n, {url, src: monogram(x.pseudo, colors).image as HTMLCanvasElement, atlas: false, loaded: true, failed: false}); return;}
    const e: Img & {url: string | null} = {url, src: null, atlas: true, loaded: false, failed: false};
    cache.current.set(x.n, e);
    const im = new Image();
    im.onload = () => {if (cache.current.get(x.n) === e) {e.src = im; e.loaded = true; bump((v) => v + 1);}};
    im.onerror = () => {if (cache.current.get(x.n) === e) {e.src = monogram(x.pseudo, colors).image as HTMLCanvasElement; e.atlas = false; e.loaded = true; e.failed = true; bump((v) => v + 1);}};
    im.src = `${url}?v=${x.n}`;
  };
  ensure(it); ensure(next);
  useEffect(() => {const keep = new Set([it?.n, next?.n]); for (const n of cache.current.keys()) if (!keep.has(n)) cache.current.delete(n);});
  return it ? cache.current.get(it.n) ?? null : null;
}

export const LondresApp: React.FC = () => {
  const f = useClock();
  const t = performance.now() / 1000;
  const {state, paint, fx, online, send} = useLive();
  const sec = Math.floor(Date.now() / 1000);
  const now = useMemo(() => new Date(sec * 1000), [sec]);   // Big Ben : re-dessiné une fois par seconde seulement

  // fluidité et cadre réels -> régie
  const sendRef = useRef(send); sendRef.current = send;
  useEffect(() => {
    const id = setInterval(() => {
      const k = (window as unknown as {__stage?: () => {k: number}}).__stage?.().k ?? 1, d = devicePixelRatio || 1;
      sendRef.current({cmd: 'ecran', fps: currentFps(), qualite: 'haute', auto: false, cadre: [Math.round(1080 * k * d), Math.round(1920 * k * d)]});
    }, 2000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {sound.init(); voix.init();}, []);
  voix.actif = state?.voix !== false;

  // ---------------------------------------------------------------- phases (vraie peinture ou invitation)
  const realPh = phaseOf(paint);
  const realActive = !!paint && !!realPh && realPh.phase !== 'fini';
  const nowMs = performance.now();
  const demoPaint = useDemo(!realActive && online && !!state && !state.paused && (state.queue?.length ?? 0) === 0, nowMs);
  const isDemo = !realActive && !!demoPaint;
  const shown: Paint | null = realActive ? paint : demoPaint;
  const ph = realActive ? realPh : phaseOf(demoPaint, nowMs);
  const active = !!shown && !!ph && ph.phase !== 'fini';
  const it = shown?.item ?? null;
  const next = (state?.queue ?? []).find((q) => q.n !== it?.n && q.status === 'pret') ?? null;
  const portrait = usePortraitImages(realActive ? paint!.item : null, next);
  const invite = useMemo(() => inviteTextures().tex.image as HTMLCanvasElement, []);
  const src: TexImageSource | null = isDemo ? invite : portrait?.loaded ? portrait.src : null;
  const atlas = !isDemo && !!portrait?.atlas && !!portrait.loaded;

  let reveal = 0, erase = 0, glow = 0, tagReveal = 0;
  if (active && ph) {
    if (ph.phase === 'peinture') reveal = atlas ? ph.k : sineIO(ph.k);
    if (ph.phase === 'pose') {reveal = 1; glow = clamp(ph.k * 3); tagReveal = 1;}
    if (ph.phase === 'effacement') {reveal = 1; tagReveal = 1; erase = sineIO(ph.k); glow = 1 - clamp(ph.k * 2);}
  }

  // ---------------------------------------------------------------- sons calés sur les phases
  const lastPhase = useRef('');
  useEffect(() => {
    if (!active || !ph || !shown) {lastPhase.current = ''; return;}
    const key = `${shown.item.n}:${Math.round(shown.t0)}:${ph.phase}`;
    if (key === lastPhase.current) return;
    lastPhase.current = key;
    const g = isDemo ? 0.4 : 1;
    if (ph.phase === 'approche') sound.play('whoosh_long', 0.4 * g);
    if (ph.phase === 'peinture') sound.spray(shown.timings.peinture * 1000 * (1 - ph.k), 0.1 * g);
    if (ph.phase === 'pose') {sound.play(isDemo ? 'chime' : 'pop', g); if (!isDemo) {setTimeout(() => sound.play('boing', 0.6), 120); setTimeout(() => sound.play('tick', 0.8), 260);}}
    if (ph.phase === 'effacement') {sound.play('swish', 0.5 * g);}
    // voix : une réplique par action (probabilités choisies pour qu'une même phrase revienne rarement)
    if (isDemo) {if (ph.phase === 'approche') voix.dire('croquis', {proba: 0.6});}
    else if (ph.phase === 'approche') {
      if ((state?.queueTotal ?? state?.queue?.length ?? 0) >= 8 && performance.now() - lastRush.current > 90000 && voix.dire('rush', {prio: 2})) lastRush.current = performance.now();
      else voix.dire('debut', {proba: 0.5, prio: 2});
    }
    else if (ph.phase === 'pose') voix.dire('fin', {proba: 0.7, prio: 2});
    else if (ph.phase === 'effacement' && shown.item.retire) voix.dire('efface', {prio: 3});
  });
  const lastRush = useRef(-1e9);
  // passage aux couleurs (portrait en étapes) : 1 fois sur 3
  const couleurDite = useRef(0);
  useEffect(() => {
    if (realActive && ph?.phase === 'peinture' && atlas && reveal > 0.56 && couleurDite.current !== shown!.item.n) {couleurDite.current = shown!.item.n; voix.dire('couleur', {proba: 0.33});}
  });
  // calme : rien de vrai à l'écran et personne n'a parlé depuis 14 s
  useEffect(() => {
    const id = setInterval(() => {if (!calmeRef.current) return; if (voix.depuis() > 14) voix.dire('calme');}, 1000);
    return () => clearInterval(id);
  }, []);
  const calmeRef = useRef(false);
  calmeRef.current = !realActive && online && !state?.paused;

  // ---------------------------------------------------------------- fêtes (objectifs, cadeaux)
  const party = fx.filter((x) => (x.kind === 'objectif' || x.kind === 'likes-objectif') && nowFrame() - x.at < 165).slice(-1)[0];
  const seenFx = useRef(new Set<string>());
  useEffect(() => {
    for (const x of fx) {
      const id = `${x.kind}:${x.at}`;
      if (seenFx.current.has(id)) continue;
      seenFx.current.add(id);
      if (x.kind === 'likes-objectif') lancerFeux(14);
      if (x.kind === 'objectif') lancerFeux(8);
      if (x.kind === 'gift') lancerFeux(Math.min(5, 1 + Math.floor((x.count ?? 1) / 2)));
      if (x.kind === 'likes-objectif') voix.dire('feu', {prio: 4});
      if (x.kind === 'objectif') voix.dire('objectif', {prio: 4});
      if (x.kind === 'gift' && performance.now() - lastGiftVoice.current > 8000 && voix.dire('cadeau', {prio: 3})) lastGiftVoice.current = performance.now();
      if (x.kind === 'dire' && x.categorie) voix.dire(x.categorie, {prio: 5});
      if (x.kind === 'comment') sound.play('blip', 0.25);
      const p = performance.now(), nom = [...(x.pseudo ?? '')].slice(0, 14).join('');
      if (x.kind === 'share') {sound.play('whoosh_long', 0.5); if (p - lastSay.current.share > 10000 && (voix.dire('partage', {prio: 3}) || voix.bulle(`Merci ${nom} pour le partage !`, {prio: 3}))) lastSay.current.share = p;}
      if (x.kind === 'abonne') {sound.play('pop_hi', 0.4); if (p - lastSay.current.abonne > 20000 && voix.dire('abonne', {prio: 2})) lastSay.current.abonne = p; else if (nom) voix.bulle(`Merci ${nom} !`, {prio: 1});}
      if (x.kind === 'place' && p - lastSay.current.place > 15000 && voix.dire('place', {proba: 0.5, prio: 2})) lastSay.current.place = p;
      if (x.kind === 'vote') {sound.play('chime', 0.7); voix.dire('vote', {prio: 4});}
      if (x.kind === 'vote-fin' && x.gagnant) {sound.play('shimmer', 0.9); lancerFeux(4); voix.dire('votefin', {prio: 4}) || voix.bulle(`Le chat a choisi : ${x.gagnant.mot} !`, {prio: 4});}
      if (x.kind === 'record') {sound.bell?.(0.4, 147); lancerFeux(6); voix.dire('record', {prio: 4});}
      if (x.kind === 'album-show') albumAt.current = performance.now();
    }
  });
  const lastGiftVoice = useRef(-1e9);
  const lastSay = useRef({share: -1e9, abonne: -1e9, place: -1e9});
  // album du live : depuis la régie, ou tout seul quand c'est calme (toutes les ~3 min, s'il y a au moins 3 croquis)
  const albumAt = useRef(-1e9), albumAuto = useRef(performance.now());
  const albumTotal = state?.album?.total ?? 0;
  const ALBUM_S = Math.min(22, 9 + albumTotal * 0.25);
  if (!realActive && albumTotal >= 3 && performance.now() - albumAuto.current > 180000 && performance.now() - albumAt.current > 180000) {albumAt.current = performance.now(); albumAuto.current = performance.now();}
  const albumAge = (performance.now() - albumAt.current) / 1000;
  const albumVisible = albumTotal > 0 && albumAge < ALBUM_S;
  // réactions aux commentaires (3 s chacune, 5 au plus)
  const court = (s?: string) => [...(s ?? '')].slice(0, 14).join('');
  const reactions: Annonce[] = fx.filter((x) => ['comment', 'place', 'abonne'].includes(x.kind) && nowFrame() - x.at < 96).slice(-5).map((x, j) => {
    const base = {age: (nowFrame() - x.at) / FPS, i: x.at * 10 + j};
    if (x.kind === 'place') return {...base, testid: 'place', texte: `🎨 ${court(x.pseudo)} : ${x.rang === 1 ? 'c’est ton tour !' : `${x.rang}e · ~${Math.max(5, Math.round((x.attenteS ?? 0) / 5) * 5)} s`}`, fond: '#fff4d1', bord: '#c8323a', encre: '#1d1832'};
    if (x.kind === 'abonne') return {...base, testid: 'abonne', texte: `❤️ ${court(x.pseudo)} rejoint l’atelier`, fond: '#ff4f8b', bord: '#fff', encre: '#fff'};
    return {...base, testid: 'reaction', texte: `💬 ${court(x.pseudo)} ✎`, fond: '#fff', bord: '#3a2b6b', encre: '#3a2b6b'};
  });
  const partage = fx.filter((x) => x.kind === 'share' && nowFrame() - x.at < 105).slice(-1)[0];
  const record = fx.filter((x) => x.kind === 'record' && nowFrame() - x.at < 135).slice(-1)[0];
  const ambiance = state?.ambiance?.couleur ?? null;
  const hoche = reactions.length ? Math.max(0, 1 - reactions[reactions.length - 1].age / 0.8) : 0;
  const recentGift = fx.filter((x) => x.kind === 'gift' && nowFrame() - x.at < 75).slice(-1)[0];

  // ---------------------------------------------------------------- le peintre
  let etat: PeintreEtat = 'repos', ek = 0;
  if (party && nowFrame() - party.at < 75) {etat = 'fete'; ek = (nowFrame() - party.at) / 75;}
  else if (active && ph) {etat = ({approche: 'accueil', peinture: 'peinture', pose: 'admire', effacement: 'salut'} as Record<string, PeintreEtat>)[ph.phase] ?? 'repos'; ek = ph.k;}
  const uv = etat === 'peinture' ? brushUV(reveal, atlas) : null;
  const cible: [number, number] | null = uv ? [T.x + uv[0] * T.size, T.y + uv[1] * T.size] : null;
  const couleur = atlas && reveal < 0.55 ? '#1d1832' : it?.look?.tenue ?? '#ff4f8b';
  const peintreProps = {t, etat, k: ek, cible, couleur, parle: sound.level() || (voix.parle && sound.ctxState !== 'running' ? 0.35 + 0.35 * Math.sin(t * 22) : 0), hoche};
  const tip = pinceauMonde(peintreProps);

  // bulle
  let bulle: string | null = null, bulleAge = 0;
  if (etat === 'fete') {bulle = party?.kind === 'likes-objectif' ? 'Merci pour les likes !' : 'Merci à tous !'; bulleAge = ek * 2.5;}
  else if (recentGift) {bulle = `Merci ${recentGift.pseudo || ''} !`.replace('  ', ' '); bulleAge = (nowFrame() - recentGift.at) / FPS;}
  else if (active && ph && it) {
    if (ph.phase === 'approche') bulle = isDemo ? null : `À toi, ${[...it.pseudo].slice(0, 14).join('')} !`;
    if (ph.phase === 'pose') bulle = isDemo ? 'Écris « moi » !' : BULLES[it.n % BULLES.length];
    if (ph.phase === 'effacement') bulle = isDemo ? null : 'Au suivant !';
    bulleAge = ph.k * shown!.timings[ph.phase as 'pose'];
  }
  // la voix a priorité : la bulle affiche exactement ce que dit le peintre
  if (voix.texte) {bulle = voix.texte; bulleAge = voix.age;}
  const {x: px} = {x: 250 + (etat === 'peinture' && cible ? clamp((cible[0] - 640) * 0.55, 0, 190) : 0)};

  const recent = [...(state?.recent ?? [])].reverse();
  const envol = realActive && ph?.phase === 'effacement' && it && !it.retire ? {item: it, k: ph.k} : null;
  const idle = !realActive && (state?.queue?.length ?? 0) === 0 && !(isDemo && (ph?.phase !== 'peinture' || reveal > 0.15));
  const hearts = fx.filter((x) => x.kind === 'likes' && nowFrame() - x.at < 78);

  // point d'observation pour les tests automatiques (même contrat que la scène 3D)
  window.__live = {decor: 'londres', online, phase: realActive ? ph?.phase : 'attente', k: realActive ? ph?.k ?? 0 : 0, n: realActive ? it?.n : null,
    reveal: realActive ? reveal : 0, erase: realActive ? erase : 0, tagReveal: realActive ? tagReveal : 0, glow, atlas,
    demo: isDemo && ph ? {phase: ph.phase, k: ph.k, reveal, erase} : null,
    portraitLoaded: !!portrait?.loaded, portraitIsPhoto: !!portrait && !!it?.portrait && !portrait.failed && portrait.atlas,
    queue: state?.queue?.length ?? 0, total: state?.total ?? 0, sounds: sound.loaded(), fps: currentFps(), qualite: 'haute', qualiteAuto: false,
    peintre: {etat, pinceau: tip, parle: peintreProps.parle}, voix: voix.etat(), vote: state?.vote ?? null, ambiance, partage: !!partage, record: !!record, album: {visible: albumVisible, total: albumTotal}, reactions: reactions.length, feux: feuxActifs(), textures: null, labels: 0, portraitCache: 0,
    heap: (performance as unknown as {memory?: {usedJSHeapSize: number}}).memory?.usedJSHeapSize ?? null};

  return (
    <div style={{position: 'absolute', inset: 0, width: 1080, height: 1920, overflow: 'hidden'}}>
      <MemoDecor now={now} />
      <Feux />
      {/* chevalet (derrière la toile) */}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <line x1={T.x + 40} y1={T.y + T.size} x2={T.x - 20} y2={1760} stroke="#7a4a22" strokeWidth={18} strokeLinecap="round" />
        <line x1={T.x + T.size - 40} y1={T.y + T.size} x2={T.x + T.size + 30} y2={1760} stroke="#7a4a22" strokeWidth={18} strokeLinecap="round" />
        <line x1={T.x + T.size / 2} y1={T.y - 40} x2={T.x + T.size / 2 + 40} y2={1780} stroke="#6a3f1c" strokeWidth={16} strokeLinecap="round" />
        <rect x={T.x - 22} y={T.y + T.size + 8} width={T.size + 44} height={16} rx={5} fill="#8b5a2b" />
        {ambiance && <rect data-testid="ambiance" x={T.x - 60} y={T.y - 58} width={T.size + 120} height={T.size + 116} rx={40} fill={ambiance} opacity={0.28 + 0.08 * Math.sin(t * 2)} style={{filter: 'blur(18px)'}} />}
        <rect x={T.x - 16} y={T.y - 14} width={T.size + 32} height={T.size + 28} rx={4} fill="#fbf6e9" stroke={ambiance ?? '#8b5a2b'} strokeWidth={ambiance ? 12 : 8} />
      </svg>
      <div style={{position: 'absolute', left: T.x, top: T.y, width: T.size, height: T.size}}>
        <Toile source={active ? src : null} atlas={atlas} reveal={reveal} glow={glow} erase={erase} time={f / FPS} size={T.size} />
      </div>
      {idle && <div data-testid="idle" style={{position: 'absolute', left: T.x, top: T.y + 90, width: T.size, textAlign: 'center', fontFamily: '"Archivo Black", sans-serif', color: '#3a2b6b',
        transform: `scale(${1 + 0.03 * Math.sin(t * 3)})`}}>
        <div style={{fontSize: 46, lineHeight: 1.1}}>TON PORTRAIT<br />ICI ?</div>
        <div style={{fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 30, marginTop: 18, color: '#c8323a'}}>{state?.appel === 'abonnement' ? 'abonne-toi ou écris « moi »' : 'écris « moi » dans le chat'}</div>
      </div>}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none'}}>
        <Peintre {...peintreProps} />
      </svg>
      <Enseigne appel={state?.appel ?? 'commentaire'} party={party ? {kind: party.kind, atteint: party.atteint, prochain: party.prochain, k: (nowFrame() - party.at) / 165} : null} />
      {state?.session && <BarreLikes likes={state.session.likes ?? 0} objectif={state.session.likesObjectif ?? 500} base={state.session.likesBase ?? 0} />}
      <PanneauFile state={state} courant={realActive ? it?.n ?? null : null} />
      <Galerie t={t} recent={recent} envol={envol} toile={T} />
      <Plaque it={realActive ? it : null} phase={realActive ? ph?.phase ?? null : null} k={ph?.k ?? 0} />
      <Ticker t={t} album={albumTotal} vote={!!state?.vote} appel={state?.appel ?? 'commentaire'} />
      <Reactions items={reactions} />
      {state?.vote && <PanneauVote vote={state.vote} t={t} />}
      {partage && <Partage pseudo={partage.pseudo ?? ''} age={(nowFrame() - partage.at) / FPS} />}
      {record && <Record n={record.n ?? 0} age={(nowFrame() - record.at) / FPS} />}
      {(state?.partages ?? 0) > 0 && <div data-testid="partages" style={{position: 'absolute', left: ZONE.galerie.x + 10, top: ZONE.galerie.y - 30, zIndex: 6, transform: 'rotate(2deg)', background: '#ffc83d', color: '#1d1832',
        borderRadius: 16, padding: '2px 12px', fontFamily: 'system-ui, sans-serif', fontWeight: 900, fontSize: 24}}>🔁 {state!.partages} partage{state!.partages! > 1 ? 's' : ''}</div>}
      {albumTotal > 0 && <div data-testid="album-compteur" style={{position: 'absolute', left: ZONE.galerie.x + ZONE.galerie.w - 200, top: ZONE.galerie.y - 30, zIndex: 6,
        background: '#3a2b6b', color: '#fff', borderRadius: 18, padding: '4px 16px', fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 22,
        transform: `rotate(-3deg) scale(${1 + 0.04 * Math.sin(t * 2.4)})`}}>📚 {albumTotal} croquis</div>}
      {albumVisible && <Album items={state!.album!.items} total={albumTotal} age={albumAge} duree={ALBUM_S} />}
      <Bulle texte={bulle} x={px + 60} y={852} age={bulleAge} />
      {hearts.map((h) => Array.from({length: Math.min(4, Math.ceil((h.count ?? 1) / 8))}, (_, i) => (
        <div key={`${h.at}-${i}`} className="ldn-heart" style={{left: 960 + i * 16, top: 1500, fontSize: 34, ['--dx' as string]: `${(i - 1.5) * 30}px`, animationDelay: `${i * 0.15}s`} as React.CSSProperties}>❤️</div>
      )))}
      {!online && <div data-testid="offline" style={{position: 'absolute', left: 24, top: 1240, fontSize: 18, color: '#ff9d9d', opacity: 0.8, fontFamily: 'system-ui, sans-serif'}}>● reconnexion…</div>}
      {sound.blocked && <div onClick={() => sound.resume()} style={{position: 'absolute', bottom: 40, left: 40, cursor: 'pointer', background: 'rgba(0,0,0,0.7)', color: '#fff',
        padding: '14px 22px', borderRadius: 16, fontSize: 28, fontFamily: 'system-ui, sans-serif'}}>🔈 cliquer pour activer le son</div>}
      {new URLSearchParams(location.search).has('zones') && <>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 210, background: 'rgba(255,0,60,0.3)'}} />
        <div style={{position: 'absolute', left: 0, bottom: 0, width: 1080, height: 650, background: 'rgba(255,0,60,0.3)'}} />
      </>}
    </div>
  );
};

const MemoDecor = React.memo(Decor);

// Bandeau d'appels à l'action, en rotation (invitations simples : rien n'est promis en échange d'un abonnement,
// d'un partage ou d'un cadeau — règles TikTok).
const Ticker: React.FC<{t: number; album: number; vote: boolean; appel: string}> = ({t, album, vote, appel}) => {
  const msgs = [
    appel === 'abonnement' ? '🎨 Abonne-toi ou écris « moi » pour entrer dans la file' : '💬 Écris « moi » dans le chat pour entrer dans la file',
    '❤️ Abonne-toi pour ne rater aucun live de l’atelier',
    '🔁 Partage le live à un ami qui aime l’art',
    vote ? '🗳 Vote en cours : écris ta couleur !' : '🗳 Bientôt : le chat choisit la couleur de l’atelier',
    ...(album > 0 ? [`📚 ${album} croquis peints pendant ce live`] : []),
  ];
  const P = 7, i = Math.floor(t / P) % msgs.length, k = (t % P) / P;
  const y = k < 0.06 ? (1 - k / 0.06) * 30 : k > 0.94 ? -((k - 0.94) / 0.06) * 30 : 0;
  const op = k < 0.06 ? k / 0.06 : k > 0.94 ? (1 - k) / 0.06 : 1;
  return (
    <div data-testid="ticker" style={{position: 'absolute', left: 0, right: 0, top: 1222, textAlign: 'center', zIndex: 7, pointerEvents: 'none'}}>
      <span style={{display: 'inline-block', transform: `translateY(${y}px)`, opacity: op, background: 'rgba(18,14,44,0.82)', color: '#fff', borderRadius: 22,
        padding: '6px 22px', fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: 25, border: '3px solid rgba(255,200,61,0.8)'}}>{msgs[i]}</span>
    </div>
  );
};
