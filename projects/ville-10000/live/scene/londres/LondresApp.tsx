// Live « Le peintre de Londres » (décor par défaut) : même serveur, même file, même portrait peint en étapes que la
// Grande Place 3D (?decor=ville), dans une illustration 2D animée : Big Ben à l'heure réelle, grande roue, bus, Tamise,
// peintre qui peint vraiment, textes animés, objectif de likes -> feu d'artifice + cloche.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useLive, useClock, phaseOf, nowFrame, currentFps, FPS, type Item, type Paint} from '../LiveApp';
import {monogram, inviteTextures} from '../Mural';
import {sound} from '../sound';
import {Decor, SCENES, type SceneId} from './Decor';
import {Rideau} from './Rideau';
import {CarteRejoint, RubanAbonne} from './Carte';
import {Foule} from './Foule';
import {CadreAnime} from './Cadre';
import {Peintre, pinceauMonde, teteMonde, geste as gesteRepos, TraineePinceau, pasPoses, type PeintreEtat} from './Peintre';
import {Peinture, pinceauUV, posees, touches, tableaux, PAPIER} from './Peinture';
import '@fontsource/caveat/700.css';
import {Enseigne, BarreLikes, PanneauFile, PanneauAbonne, Plaque, BulleBD, ZONE, ATELIER, versVideo, SLAB} from './Panneaux';
import {Feux, lancerFeux, feuxActifs} from './Feux';
import {voix} from './voix';
import {Album, Reactions, PanneauVote, Partage, Record, type Annonce} from './Album';
import './londres.css';

const BULLES = ['Brilliant !', 'Magnifique !', 'Quel style !', 'Chef-d’œuvre !', 'Lovely !', 'Superbe !'];
const T = ZONE.toile;
const ALBUM_X = 22, ALBUM_Y = 432;    // compteur de l'album (coordonnées vidéo) : colonne de gauche, sous la pile
const NOM = ZONE.nom.h;
// La toile, le chevalet et le gentleman sont dessinés en coordonnées « atelier » puis affichés à l'échelle ATELIER.s
// (0,85) ; les panneaux, eux, sont à taille réelle (aucune réduction : textes nets). Tv = la toile en coordonnées vidéo.
const [TVX, TVY] = versVideo([T.x, T.y]);
const Tv = {x: TVX, y: TVY, size: T.size * ATELIER.s};
const backOut = (x: number) => {const c = 1.70158; const y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y;};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease3 = (x: number) => {const k = clamp(x); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;};
const sineIO = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));

type Img = {src: TexImageSource | null; atlas: boolean; loaded: boolean; failed: boolean};
/** Images des portraits (atlas du serveur) : chargées à l'avance pour le suivant, oubliées une fois peintes. */
function usePortraitImages(it: Item | null, next: Item | null) {
  const cache = useRef(new Map<number, Img & {url: string | null}>());
  const [, bump] = useState(0);
  const ensure = (x: Item | null) => {
    if (!x) return;
    const url = x.peinture ?? null;   // le tableau : la photo entière (sinon monogramme)
    const old = cache.current.get(x.n);
    if (old && (old.url === url || old.failed)) return;
    const colors = x.look ? [x.look.tenue, x.look.accent] : undefined;
    if (!url) {cache.current.set(x.n, {url, src: monogram(x.pseudo, colors).image as HTMLCanvasElement, atlas: false, loaded: true, failed: false}); return;}
    const e: Img & {url: string | null} = {url, src: null, atlas: false, loaded: false, failed: false};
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
  // n'importe quel commentaire suffit : le gentleman ne dit plus « écris « moi » » (répliques enregistrées écartées)
  voix.exclure = state?.declencheur === 'moi' ? null : (r) => /«\s*moi\s*»/i.test(r.texte);

  // ---------------------------------------------------------------- phases (vraie peinture ou invitation)
  const realPh = phaseOf(paint);
  const realActive = !!paint && !!realPh && realPh.phase !== 'fini';
  const nowMs = performance.now();
  // (plus de croquis d'attente ni de mini-jeu entre deux tableaux : la toile reste prête, le gentleman fait ses gestes)
  const demoPaint: Paint | null = null;
  const isDemo = !realActive && !!demoPaint;
  const shown: Paint | null = realActive ? paint : demoPaint;
  const ph = realActive ? realPh : phaseOf(demoPaint, nowMs);
  const active = !!shown && !!ph && ph.phase !== 'fini';
  const it = shown?.item ?? null;
  const next = (state?.queue ?? []).find((q) => q.n !== it?.n && q.status === 'pret') ?? null;
  const portrait = usePortraitImages(realActive ? paint!.item : null, next);
  const invite = useMemo(() => inviteTextures().tex.image as HTMLCanvasElement, []);
  const src: TexImageSource | null = isDemo ? invite : portrait?.loaded ? portrait.src : null;
  const atlas = false;
  const photo = !isDemo && !!it?.peinture && !!portrait?.loaded && !portrait.failed;

  let reveal = 0, erase = 0, glow = 0, tagReveal = 0;
  if (active && ph) {
    if (ph.phase === 'peinture') reveal = ph.k;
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
    if (ph.phase === 'pose') {sound.play(isDemo ? 'chime' : 'shimmer', 0.6 * g); if (!isDemo) {setTimeout(() => sound.play('bravo', 0.32), 150); setTimeout(() => sound.play('cadre', 0.5), 1400);}}
    if (ph.phase === 'effacement' && !isDemo) setTimeout(() => sound.play('ting', 0.35), 250);   // coup de chapeau
    if (ph.phase === 'effacement') {sound.play('swish', 0.5 * g);}
    // voix : une réplique par action (probabilités choisies pour qu'une même phrase revienne rarement)
    if (isDemo) {if (ph.phase === 'approche') voix.dire('croquis', {proba: 0.6});}
    else if (ph.phase === 'approche') {
      if ((state?.queueTotal ?? state?.queue?.length ?? 0) >= 8 && performance.now() - lastRush.current > 90000 && voix.dire('rush', {prio: 2})) lastRush.current = performance.now();
      else voix.dire('debut', {proba: 0.35, prio: 2});
    }
    else if (ph.phase === 'pose') voix.dire('fin', {proba: 0.5, prio: 2});
    else if (ph.phase === 'effacement' && shown.item.retire) voix.dire('efface', {prio: 3});
  });
  const lastRush = useRef(-1e9);
  // passage aux couleurs (portrait en étapes) : 1 fois sur 3
  const couleurDite = useRef(0);
  useEffect(() => {
    if (realActive && ph?.phase === 'peinture' && photo && reveal > 0.4 && couleurDite.current !== shown!.item.n) {couleurDite.current = shown!.item.n; voix.dire('couleur', {proba: 0.2});}
  });
  // calme : rien de vrai à l'écran et personne n'a parlé depuis 14 s
  useEffect(() => {
    const id = setInterval(() => {
      if (!calmeRef.current || voix.depuis() <= 14) return;
      // une fois sur deux, l'appel écrit « même une lettre » (aucune réplique enregistrée ne le dit encore)
      if (declencheurRef.current === 'tout' && Math.random() < 0.5) voix.bulle('Un commentaire, même une seule lettre… et je peins ton portrait !', {duree: 3.4});
      else voix.dire('calme');
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const calmeRef = useRef(false);
  const declencheurRef = useRef('tout'); declencheurRef.current = state?.declencheur ?? 'tout';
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
  const reactions: Annonce[] = fx.filter((x) => x.kind === 'comment' && nowFrame() - x.at < 96).slice(-5).map((x, j) => {
    const base = {age: (nowFrame() - x.at) / FPS, i: x.at * 10 + j};
    if (x.kind === 'place') return {...base, testid: 'place', texte: `🎨 ${court(x.pseudo)} : ${x.rang === 1 ? 'c’est ton tour !' : `${x.rang}e · ~${Math.max(5, Math.round((x.attenteS ?? 0) / 5) * 5)} s`}`, fond: '#fff4d1', bord: '#c8323a', encre: '#1d1832'};
    return {...base, testid: 'reaction', texte: `💬 ${court(x.pseudo)} ✎`, fond: '#fff', bord: '#3a2b6b', encre: '#3a2b6b'};
  });
  const partage = fx.filter((x) => x.kind === 'share' && nowFrame() - x.at < 105).slice(-1)[0];
  const record = fx.filter((x) => x.kind === 'record' && nowFrame() - x.at < 135).slice(-1)[0];
  const ambiance = state?.ambiance?.couleur ?? null;
  const hoche = reactions.length ? Math.max(0, 1 - reactions[reactions.length - 1].age / 0.8) : 0;
  const recentGift = fx.filter((x) => x.kind === 'gift' && nowFrame() - x.at < 75).slice(-1)[0];
  const couleurPinceau = useRef('');

  // ---------------------------------------------------------------- le peintre
  let etat: PeintreEtat = 'repos', ek = 0;
  if (party && nowFrame() - party.at < 75) {etat = 'fete'; ek = (nowFrame() - party.at) / 75;}
  else if (active && ph) {etat = ({approche: 'accueil', peinture: 'peinture', pose: 'admire', effacement: 'salut'} as Record<string, PeintreEtat>)[ph.phase] ?? 'repos'; ek = ph.k;}
  // signature : au début de la pose, il ÉCRIT le pseudo sous le tableau (le pinceau suit la plume)
  const ecrit = active && ph?.phase === 'pose' && !isDemo ? clamp(ph.k / 0.42) : active && (ph?.phase === 'effacement') && !isDemo ? 1 : 0;
  const signe = active && ph?.phase === 'pose' && !isDemo && ph.k < 0.45;
  if (signe) {etat = 'peinture'; ek = 0.5;}
  const seed = (it?.n ?? 1) * 13 + (isDemo ? 7 : 0);
  // l'ordre des touches se calcule PENDANT l'arrivée du peintre (et pour le suivant), pas à la 1re image de peinture
  const prepares = useRef(new Set<number>());
  for (const sd of [seed, ...(next ? [next.n * 13] : [])]) if (!prepares.current.has(sd)) {prepares.current.add(sd); setTimeout(() => touches(sd), 0); if (prepares.current.size > 30) prepares.current.clear();}
  const uv = etat === 'peinture' && !signe ? pinceauUV(reveal, seed) : null;
  const plume: [number, number] = [T.x + 30 + ecrit * (T.size - 60), T.y + T.size + NOM / 2 + 4 + 8 * Math.sin(t * 30)];
  const cible: [number, number] | null = signe ? plume : uv ? [T.x + uv[0] * T.size, T.y + uv[1] * T.size] : null;
  // le trajet du pinceau est connu à l'avance : où sera-t-il dans s secondes (la main anticipe sans deviner la vitesse)
  const dr = ph?.phase === 'peinture' && shown ? 1 / Math.max(0.2, shown.timings.peinture) : 0;
  const cibleAvance = uv && dr ? (s: number): [number, number] => {const q = pinceauUV(Math.min(1, reveal + s * dr), seed); return [T.x + q[0] * T.size, T.y + q[1] * T.size];} : null;
  const couleur = signe ? '#1d1832' : couleurPinceau.current || (it?.look?.tenue ?? '#ff4f8b');
  // quand il parle (sans peindre), il regarde le public ; au repos, il regarde la toile quand il la montre
  const g = gesteRepos(t);
  const regard: [number, number] | null = etat === 'repos' && g.n === 2 ? [T.x + T.size / 2, T.y + T.size / 2] : null;
  const peintreProps = {t, etat, k: ek, cible, cibleAvance, couleur, regard, public: !!voix.texte && etat !== 'peinture' && !regard,
    parle: sound.level() || (voix.parle && sound.ctxState !== 'running' ? 0.35 + 0.35 * Math.sin(t * 22) : 0), hoche};
  const tip = pinceauMonde(peintreProps);
  // sons du geste : un frottement de pinceau à chaque balayage, de petits tapotements, un son à chaque pas
  const geste = useRef({balayage: -1, tap: 0, pas: 0, n: 0});
  {
    const G = geste.current;
    if (etat === 'peinture') {
      const b = Math.floor(clamp(reveal, 0, 0.9999) * 6 * (signe ? 0 : 1));        // un frottement par demi-passage du pinceau
      if (b !== G.balayage) {G.balayage = b; sound.play(['pinceau1', 'pinceau2', 'pinceau3'][G.n++ % 3], 0.42);}
    } else G.balayage = -1;
    const p = pasPoses();
    if (p !== G.pas) {G.pas = p; sound.play(p % 2 ? 'pas1' : 'pas2', 0.3);}
  }

  // bulle
  let bulle: string | null = null, bulleAge = 0, bulleDuree = 2.6;
  if (etat === 'fete') {bulle = party?.kind === 'likes-objectif' ? 'Merci pour les likes !' : 'Merci à tous !'; bulleAge = ek * 2.5;}
  else if (recentGift) {bulle = `Merci ${recentGift.pseudo || ''} !`.replace('  ', ' '); bulleAge = (nowFrame() - recentGift.at) / FPS;}
  else if (active && ph && it) {
    if (ph.phase === 'approche' || ph.phase === 'peinture' && ph.k < 0.45) bulle = isDemo ? null : `À toi, ${[...it.pseudo].slice(0, 14).join('')} !`;
    if (ph.phase === 'pose') bulle = isDemo ? 'Écris « moi » !' : BULLES[it.n % BULLES.length];
    if (ph.phase === 'effacement') bulle = isDemo ? null : 'Au suivant !';
    bulleAge = ph.k * shown!.timings[ph.phase as 'pose']; bulleDuree = shown!.timings[ph.phase as 'pose'] ?? 2.6;
    if (ph.phase === 'peinture' && ph.k < 0.45) {bulleAge = shown!.timings.approche + ph.k * shown!.timings.peinture; bulleDuree = shown!.timings.approche + 0.45 * shown!.timings.peinture;}
  }
  // la voix a priorité : la bulle affiche exactement ce que dit le peintre
  if (voix.texte) {bulle = voix.texte; bulleAge = voix.age; bulleDuree = voix.duree;}
  const tete = teteMonde(peintreProps);
  const teteV = {bouche: versVideo(tete.bouche), chapeau: versVideo(tete.chapeau)};

  const recent = [...(state?.recent ?? [])].reverse();
  const envol = realActive && ph?.phase === 'effacement' && it && !it.retire ? {item: it, k: ph.k} : null;
  const idle = !realActive && (state?.queue?.length ?? 0) === 0;
  // ---------------------------------------------------------------- scènes : on passe à la suivante à chaque objectif de likes
  const sceneVoulue = SCENES[(state?.session?.likesAtteints ?? 0) % SCENES.length];
  const sc = useRef<{affichee: SceneId; t0: number; vers: SceneId}>({affichee: sceneVoulue.id, t0: -1e9, vers: sceneVoulue.id});
  if (sceneVoulue.id !== sc.current.vers) {sc.current.vers = sceneVoulue.id; sc.current.t0 = t; sound.play('rideau', 0.9);}
  const ta = t - sc.current.t0;                          // 0 → 0,8 s : le rideau se ferme ; 2,6 → 3,6 s : il s'ouvre
  if (ta >= 0.8 && sc.current.affichee !== sc.current.vers) {sc.current.affichee = sc.current.vers; sound.musique?.(sc.current.affichee);}
  const rideauK = ta < 0.8 ? ease3(ta / 0.8) : ta < 2.6 ? 1 : ta < 3.6 ? 1 - ease3((ta - 2.6) / 1) : 0;
  const sceneAff = SCENES.find((x) => x.id === sc.current.affichee)!;
  const prochaineScene = SCENES[((state?.session?.likesAtteints ?? 0) + 1) % SCENES.length];
  const hearts = fx.filter((x) => x.kind === 'likes' && nowFrame() - x.at < 78);

  // point d'observation pour les tests automatiques (même contrat que la scène 3D)
  window.__live = {decor: 'londres', online, phase: realActive ? ph?.phase : 'attente', k: realActive ? ph?.k ?? 0 : 0, n: realActive ? it?.n : null,
    reveal: realActive ? reveal : 0, erase: realActive ? erase : 0, tagReveal: realActive ? tagReveal : 0, glow, atlas, photo, ecrit, touches: active ? posees(reveal, seed) : 0,
    demo: isDemo && ph ? {phase: ph.phase, k: ph.k, reveal, erase} : null,
    portraitLoaded: !!portrait?.loaded, portraitIsPhoto: photo,
    queue: state?.queue?.length ?? 0, total: state?.total ?? 0, sounds: sound.loaded(), fps: currentFps(), qualite: 'haute', qualiteAuto: false,
    toile: Tv, peintre: {etat, pinceau: versVideo(tip), parle: peintreProps.parle, t, cible: cible && versVideo(cible), bouche: teteV.bouche, chapeau: teteV.chapeau, geste: etat === 'repos' ? g.nom : null, public: peintreProps.public}, voix: voix.etat(), vote: state?.vote ?? null, ambiance, partage: !!partage, record: !!record, album: {visible: albumVisible, total: albumTotal}, reactions: reactions.length, feux: feuxActifs(), textures: null, labels: 0, portraitCache: 0,
    scene: sceneAff.id, rideau: rideauK,
    heap: (performance as unknown as {memory?: {usedJSHeapSize: number}}).memory?.usedJSHeapSize ?? null};

  return (
    <div style={{position: 'absolute', inset: 0, width: 1080, height: 1920, overflow: 'hidden'}}>
      <MemoDecor now={now} scene={sceneAff.id} />
      <Feux />
      {/* ATELIER (toile, chevalet, gentleman, petits spectateurs) : coordonnées « atelier » affichées à l'échelle 0,85
          -> gentleman de ~810 px, zone peinte de 488 px comme la référence ; les panneaux sont dessinés à taille réelle */}
      <div data-testid="scene" style={{position: 'absolute', left: 0, top: 0, width: 1080 / ATELIER.s, height: 1920 / ATELIER.s, transformOrigin: '0 0',
        transform: `translate(${ATELIER.x}px, ${ATELIER.y}px) scale(${ATELIER.s})`}}>
      {/* chevalet (derrière la toile) : trois pieds jusqu'en bas de l'image, tablette, cadre crème façon polaroïd */}
      <svg width={1080 / ATELIER.s} height={1920 / ATELIER.s} style={{position: 'absolute', inset: 0}}>
        <line x1={T.x + 50} y1={T.y + T.size} x2={T.x - 30} y2={2010} stroke="#7a4a22" strokeWidth={20} strokeLinecap="round" />
        <line x1={T.x + T.size - 50} y1={T.y + T.size} x2={T.x + T.size + 40} y2={2010} stroke="#7a4a22" strokeWidth={20} strokeLinecap="round" />
        <line x1={T.x + T.size / 2} y1={T.y - 50} x2={T.x + T.size / 2 + 30} y2={2030} stroke="#6a3f1c" strokeWidth={18} strokeLinecap="round" />
        <rect x={T.x + T.size / 2 - 48} y={T.y - 54} width={96} height={34} rx={5} fill="#8b5a2b" stroke="#4a2c12" strokeWidth={3} />
        <rect x={T.x - 34} y={T.y + T.size + NOM + 10} width={T.size + 68} height={20} rx={6} fill="#8b5a2b" stroke="#4a2c12" strokeWidth={3} />
        {ambiance && <rect data-testid="ambiance" x={T.x - 60} y={T.y - 58} width={T.size + 120} height={T.size + NOM + 116} rx={40} fill={ambiance} opacity={0.3} style={{filter: 'blur(18px)'}} />}
        <rect x={T.x - 20} y={T.y - 20} width={T.size + 40} height={T.size + NOM + 28} rx={5} fill="#fbf6e9" />
      </svg>
      <div style={{position: 'absolute', left: T.x, top: T.y, width: T.size, height: T.size}}>
        <Peinture source={active ? src as CanvasImageSource : null} cle={active && it ? `${it.n}:${isDemo ? 'd' + Math.round(shown!.t0) : 'r'}:${src ? 1 : 0}` : 'vide'}
          seed={seed} reveal={reveal} erase={erase} size={T.size} n={realActive && it && photo ? it.n : null} onCouleur={(c) => {couleurPinceau.current = c;}} />
      </div>
      {/* cadre doré animé (reflet qui tourne, progression de la peinture, étincelles à la fin) */}
      <CadreAnime x={T.x - 20} y={T.y - 20} w={T.size + 40} h={T.size + NOM + 28} t={t} phase={realActive && ph ? ph.phase : null} k={ph?.k ?? 0} reveal={reveal} />
      {/* pseudo écrit à la main sous le tableau, puis cadre doré quand il est fini */}
      <Signature texte={active && it && !isDemo ? it.pseudo : ''} k={ecrit} x={T.x} y={T.y + T.size} w={T.size} h={NOM} />
      {active && !isDemo && ph && (ph.phase === 'pose' || ph.phase === 'effacement') && (() => {
        const g = ph.phase === 'pose' ? clamp((ph.k - 0.42) / 0.12) : 1 - clamp(ph.k * 3);
        return g > 0 ? <div data-testid="cadre-dore" style={{position: 'absolute', left: T.x - 30, top: T.y - 28, width: T.size + 60, height: T.size + NOM + 46, boxSizing: 'border-box',
          border: '16px solid #e2b13c', borderRadius: 6, boxShadow: `0 0 ${20 + 30 * g}px rgba(255,200,61,${0.7 * g}), inset 0 0 0 3px #8a6416`, opacity: g,
          transform: `scale(${1.25 - 0.25 * backOut(g)})`, pointerEvents: 'none', zIndex: 4}} /> : null;
      })()}
      {/* vernis : un reflet de lumière balaie le tableau fini (une fois, pendant la signature) */}
      {active && !isDemo && ph?.phase === 'pose' && ph.k > 0.18 && ph.k < 0.62 && (() => {
        const p = (ph.k - 0.18) / 0.44;
        return <div data-testid="vernis" style={{position: 'absolute', left: T.x, top: T.y, width: T.size, height: T.size, overflow: 'hidden', pointerEvents: 'none', zIndex: 3}}>
          <div style={{position: 'absolute', top: -T.size * 0.3, height: T.size * 1.6, width: T.size * 0.34, left: -T.size * 0.5 + p * T.size * 1.9, transform: 'rotate(22deg)',
            background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,250,230,0.55) 50%, rgba(255,255,255,0))', mixBlendMode: 'screen'}} />
        </div>;
      })()}
      <Eclaboussures tip={etat === 'peinture' && !signe ? pinceauMonde(peintreProps) : null} couleur={couleur} t={t} />
      {idle && <Invitation t={t} appel={state?.appel ?? 'commentaire'} declencheur={state?.declencheur ?? 'tout'} />}
      <Foule fx={fx} t={t} items={[...(state?.queue ?? []), ...(paint ? [paint.item] : [])]} mot={state?.declencheur === 'moi' ? 'moi !' : '✍️ !'} />
      <svg width={1080 / ATELIER.s} height={1920 / ATELIER.s} style={{position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none'}}>
        <Peintre {...peintreProps} />
        <TraineePinceau couleur={couleur} t={t} />
      </svg>
      <Plaque it={realActive ? it : null} phase={realActive ? ph?.phase ?? null : null} k={ph?.k ?? 0} />
      </div>
      {/* PANNEAUX à taille réelle (coordonnées vidéo) */}
      <Enseigne t={t} appel={state?.appel ?? 'commentaire'} declencheur={state?.declencheur ?? 'tout'} party={party ? {kind: party.kind, atteint: party.atteint, prochain: party.prochain, k: (nowFrame() - party.at) / 165, scene: `${sceneVoulue.icone} ${sceneVoulue.nom}`} : null} />
      {state?.session && <BarreLikes likes={state.session.likes ?? 0} objectif={state.session.likesObjectif ?? 500} base={state.session.likesBase ?? 0} prochaine={`${prochaineScene.court} ${prochaineScene.icone}`} />}
      <PanneauFile state={state} courant={realActive ? it?.n ?? null : null} message={ticker({t, album: albumTotal, vote: !!state?.vote, declencheur: state?.declencheur ?? 'tout', places: state?.prioriteAbonne ?? 0})} />
      <PanneauAbonne t={t} abonnes={state?.session?.abonnes ?? 0} objectif={state?.session?.objectif ?? 20} places={state?.prioriteAbonne ?? 0} />
      {envol && (() => {
        // le tableau fini s'envole vers l'album (colonne de gauche) en tournant un peu
        const k = ease3(envol.k), img = tableaux.get(envol.item.n);
        const x0 = Tv.x, y0 = Tv.y, x1 = ALBUM_X + 6, y1 = ALBUM_Y - 20, s1 = 0.1;
        const sc = 1 + (s1 - 1) * k;
        return <div data-testid="envol" style={{position: 'absolute', left: x0 + (x1 - x0) * k, top: y0 + (y1 - y0) * k - 160 * Math.sin(Math.PI * k), width: Tv.size, height: Tv.size,
          transformOrigin: '0 0', transform: `scale(${sc}) rotate(${-10 * Math.sin(Math.PI * k)}deg)`, zIndex: 30, border: '14px solid #e2b13c', boxSizing: 'border-box',
          boxShadow: '0 12px 30px rgba(0,0,0,0.5)', background: img ? `url(${img}) center/cover` : '#fbf6e9', opacity: k > 0.92 ? (1 - k) / 0.08 : 1}} />;
      })()}
      <Reactions items={reactions} />
      {state?.vote && <PanneauVote vote={state.vote} t={t} />}
      {partage && <Partage pseudo={partage.pseudo ?? ''} age={(nowFrame() - partage.at) / FPS} />}
      {record && <Record n={record.n ?? 0} age={(nowFrame() - record.at) / FPS} />}
      {(state?.partages ?? 0) > 0 && <div data-testid="partages" style={{position: 'absolute', left: 22, top: 482, zIndex: 6, background: '#ffc83d', color: '#1d1832',
        borderRadius: 18, padding: '3px 14px', fontFamily: SLAB, fontWeight: 900, fontSize: 22, boxShadow: '0 4px 10px rgba(0,0,0,0.4)'}}>🔁 {state!.partages} partage{state!.partages! > 1 ? 's' : ''}</div>}
      {albumTotal > 0 && (() => {const dernier = [...tableaux.keys()].pop();
        return <div data-testid="album-compteur" style={{position: 'absolute', left: ALBUM_X, top: ALBUM_Y, zIndex: 6, display: 'flex', alignItems: 'center', gap: 8,
          background: '#141a44', color: '#fff3cf', border: '3px solid #e2b13c', borderRadius: 20, padding: '4px 14px 4px 6px', fontFamily: SLAB, fontWeight: 900, fontSize: 22,
          boxShadow: '0 4px 10px rgba(0,0,0,0.4)'}}>
          {dernier !== undefined && <img data-testid="tableau-galerie" src={tableaux.get(dernier)} alt="" style={{width: 34, height: 34, borderRadius: 6, objectFit: 'cover', border: '2px solid #e2b13c'}} />}
          📚 {albumTotal} portrait{albumTotal > 1 ? 's' : ''}</div>;})()}
      {albumVisible && <Album items={state!.album!.items} total={albumTotal} age={albumAge} duree={ALBUM_S} />}
      <Pile fx={fx} items={[...(state?.queue ?? []), ...(paint ? [paint.item] : [])]} />
      <RubanAbonne fx={fx} t={t} />
      <CarteRejoint fx={fx} t={t} queue={[...(state?.queue ?? []), ...(paint ? [paint.item] : [])]} />
      {/* la parole passe devant tout le reste (cartes, rubans) */}
      <BulleBD texte={bulle} age={bulleAge} duree={bulleDuree} bouche={teteV.bouche} chapeau={teteV.chapeau} />
      {hearts.map((h) => Array.from({length: Math.min(4, Math.ceil((h.count ?? 1) / 8))}, (_, i) => (
        <div key={`${h.at}-${i}`} className="ldn-heart" style={{left: 900 + i * 16, top: 1500, fontSize: 34, ['--dx' as string]: `${(i - 1.5) * 30}px`, animationDelay: `${i * 0.15}s`} as React.CSSProperties}>❤️</div>
      )))}
      {!online && <div data-testid="offline" style={{position: 'absolute', left: 24, top: 150, fontSize: 18, color: '#ff9d9d', opacity: 0.8, fontFamily: 'system-ui, sans-serif'}}>● reconnexion…</div>}
      {sound.blocked && <div onClick={() => sound.resume()} style={{position: 'absolute', bottom: 40, left: 110, cursor: 'pointer', background: 'rgba(0,0,0,0.7)', color: '#fff',
        padding: '14px 22px', borderRadius: 16, fontSize: 28, fontFamily: 'system-ui, sans-serif'}}>🔈 cliquer pour activer le son</div>}
      <Rideau k={rideauK} t={t} titre={rideauK > 0.9 ? sceneVoulue.nom : null} icone={sceneVoulue.icone} />
      {new URLSearchParams(location.search).has('zones') && <>
        {/* zones de l'interface TikTok LIVE (mesurées sur la capture ref15) : en-tête, commentaires (bas-gauche), bords rognés */}
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 180, background: 'rgba(255,0,60,0.28)'}} />
        <div style={{position: 'absolute', left: 0, top: 1500, width: 760, height: 420, background: 'rgba(255,0,60,0.22)'}} />
        <div style={{position: 'absolute', left: 0, top: 0, width: 40, height: 1920, background: 'rgba(0,160,255,0.25)'}} />
        <div style={{position: 'absolute', right: 0, top: 0, width: 40, height: 1920, background: 'rgba(0,160,255,0.25)'}} />
      </>}
    </div>
  );
};

const MemoDecor = React.memo(Decor);

// Bandeau d'appels à l'action, en rotation (invitations simples : rien n'est promis en échange d'un abonnement,
// d'un partage ou d'un cadeau — règles TikTok).
function ticker({t, album, vote, declencheur, places}: {t: number; album: number; vote: boolean; declencheur: string; places: number}) {
  const msgs = [
    declencheur === 'moi' ? '💬 Écris « moi » dans le chat pour entrer dans la file' : '💬 Un commentaire = ta place dans la file',
    ...(declencheur === 'moi' ? [] : ['✍️ Même une seule lettre suffit pour entrer dans la file']),
    places > 0 ? `⭐ Abonne-toi : +${places} places dans la file` : '❤️ Abonne-toi pour ne rater aucun live de l’atelier',
    '🔁 Partage le live à un ami qui aime l’art',
    vote ? '🗳 Vote en cours : écris ta couleur !' : '🗳 Bientôt : le chat choisit la couleur de l’atelier',
    '🎩 Chaque portrait est signé à ton nom et part dans l’album du live',
    ...(album > 0 ? [`📚 ${album} portraits peints pendant ce live`] : []),
  ];
  const P = 7, i = Math.floor(t / P) % msgs.length, k = (t % P) / P;
  return {texte: msgs[i], k};
}

// Le pseudo écrit à la main (police manuscrite), révélé de gauche à droite comme une plume qui écrit.
const Signature: React.FC<{texte: string; k: number; x: number; y: number; w: number; h: number}> = ({texte, k, x, y, w, h}) => {
  if (!texte || k <= 0) return null;
  const court = [...texte].slice(0, 16).join('');
  const fs = Math.min(66, (w - 40) / Math.max(4, court.length) * 1.9);
  return (
    <div data-testid="signature" style={{position: 'absolute', left: x, top: y + 4, width: w, height: h, overflow: 'hidden', zIndex: 3,
      clipPath: `inset(0 ${(1 - k) * 100}% 0 0)`}}>
      <div style={{fontFamily: '"Caveat", "Segoe Script", "Brush Script MT", cursive', fontWeight: 700, fontSize: fs, color: '#1d1832', textAlign: 'center',
        lineHeight: `${h - 6}px`, transform: 'rotate(-2deg)', whiteSpace: 'nowrap'}}>{court}</div>
    </div>
  );
};

// Éclaboussures de peinture qui partent du pinceau (le geste se voit, l'écran bouge tout le temps)
type Goutte = {x: number; y: number; vx: number; vy: number; c: string; r: number; t0: number};
const gouttes: Goutte[] = [];
const Eclaboussures: React.FC<{tip: [number, number] | null; couleur: string; t: number}> = ({tip, couleur, t}) => {
  if (tip && Math.random() < 0.55) for (let i = 0; i < 2; i++) gouttes.push({x: tip[0], y: tip[1], vx: (Math.random() - 0.5) * 260, vy: -80 - Math.random() * 160, c: couleur, r: 3 + Math.random() * 5, t0: t});
  while (gouttes.length && t - gouttes[0].t0 > 0.9) gouttes.shift();
  if (gouttes.length > 90) gouttes.splice(0, gouttes.length - 90);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5}}>
      {gouttes.map((g, i) => {const a = t - g.t0; return <circle key={i} cx={g.x + g.vx * a} cy={g.y + g.vy * a + 420 * a * a} r={g.r * (1 - a * 0.6)} fill={g.c} opacity={1 - a / 0.9} />;})}
    </svg>
  );
};

// À gauche (live de référence) : les trois derniers arrivés, photo + pseudo, le plus récent en haut (glisse en place)
const AVC = ['#ff4b4b', '#3d8bff', '#36c96b', '#ffc83d', '#ff6fb5', '#9b6bff', '#2ec4b6', '#f08a2c'];
const Pile: React.FC<{fx: import('../LiveApp').Fx[]; items: Item[]}> = ({fx, items}) => {
  const Z = ZONE.pile, now = nowFrame();
  const pile = fx.filter((x) => x.kind === 'place').slice(-3).reverse();
  if (!pile.length) return null;
  return (
    <div data-testid="pile" style={{position: 'absolute', left: Z.x, top: Z.y, width: Z.w, zIndex: 8}}>
      {pile.map((x, i) => {
        const a = (now - x.at) / FPS, pop = i === 0 ? backOut(clamp(a / 0.3)) : 1;
        const photo = items.find((w) => w.n === x.n)?.peinture, nom = [...(x.pseudo ?? '')].slice(0, 13).join('');
        return (
          <div key={`${x.at}-${x.n}-${i}`} style={{display: 'flex', alignItems: 'center', gap: 9, height: 50, marginBottom: 8, padding: '0 16px 0 4px', width: 'fit-content', maxWidth: Z.w, boxSizing: 'border-box',
            background: 'rgba(22,12,30,0.86)', borderRadius: 25, border: '2px solid rgba(226,177,60,0.8)', color: '#ffd56b', fontFamily: SLAB,
            fontWeight: 900, fontSize: 22, boxShadow: '0 4px 10px rgba(0,0,0,0.45)', opacity: (1 - i * 0.12) * pop, transform: `translateX(${(1 - pop) * -50}px)`, whiteSpace: 'nowrap', overflow: 'hidden'}}>
            {photo ? <img src={photo} alt="" style={{width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', flex: 'none', border: '2px solid #f6ecd0'}} />
              : <span style={{width: 40, height: 40, borderRadius: '50%', background: AVC[(x.n ?? 0) % AVC.length], color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 19, flex: 'none', border: '2px solid #fff'}}>{[...nom][0]?.toUpperCase() ?? '?'}</span>}
            {nom}
          </div>
        );
      })}
    </div>
  );
};

// Toile prête quand personne n'attend : l'invitation respire, une main dorée montre le chat (plus de croquis d'attente).
const Invitation: React.FC<{t: number; appel: string; declencheur: string}> = ({t, appel, declencheur}) => (
  <div data-testid="idle" style={{position: 'absolute', left: T.x, top: T.y + 96, width: T.size, textAlign: 'center', fontFamily: '"Archivo Black", sans-serif', color: '#3a2b6b', zIndex: 3}}>
    <div style={{fontSize: 64, lineHeight: 1.08}}>TON PORTRAIT<br />ICI ?</div>
    <div style={{fontFamily: '"Playfair Display", Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 40, marginTop: 26, color: '#c8323a'}}>
      {declencheur === 'tout' ? <>commente,{' '}<b style={{fontStyle: 'normal', fontSize: 48, display: 'inline-block', transform: `scale(${1 + 0.1 * Math.max(0, Math.sin(t * 4)) ** 8})`}}>même une lettre</b></> : appel === 'abonnement' ? 'abonne-toi ou écris « moi »' : <>écris{' '}<b style={{fontStyle: 'normal', fontSize: 48, display: 'inline-block', transform: `scale(${1 + 0.1 * Math.max(0, Math.sin(t * 4)) ** 8})`}}>« moi »</b>{' '}dans le chat</>}
    </div>
    <div style={{fontSize: 64, marginTop: 30, transform: `translateY(${8 * Math.sin(t * 4)}px)`}}>👇</div>
  </div>
);
