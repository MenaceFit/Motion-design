// Épisode n ≥ 2 — minutage généré automatiquement à partir des habitants (source unique pour Remotion ET l'audio).
import {generateCity} from './city.mjs';
import {METIERS} from './metiers.mjs';

export const FPS = 30;
const CLOSE_MAX = 8;          // gros plans individuels (au-delà : montage + registre)
const PAGE = 24;              // pseudos par page du registre

const cleanCaps = (s) => s;   // on garde la casse du pseudo (c'est son identité)

/**
 * @param {{numero:number, residents:Array<{n,pseudo,metier,couleur,episode}>}} p
 * residents = tous les habitants inscrits jusqu'à cet épisode inclus.
 */
export function buildEpisode({numero, residents}) {
  const all = [...residents].sort((a, b) => a.n - b.n);
  const fresh = all.filter((r) => r.episode === numero);
  const total = all.length, K = fresh.length, prev = total - K;
  const city = generateCity(total);
  const lotOf = (n) => city.lots[n - 1];
  const cam = [], sfx = [], captions = [], events = [], counted = [];
  let f = 0;

  // ---- 1. HOOK (0 – 1,6 s) : la ville, puis push vers le premier arrivant
  const HOOK = 48;
  const first = fresh[0] ? lotOf(fresh[0].n) : lotOf(Math.min(total + 1, city.lots.length));
  const centre = [first.slot[0], 0, first.slot[1] - 2];
  cam.push({f: 0, at: centre, dist: 74, az: 30, el: 42, fov: 26});
  cam.push({f: HOOK, at: centre, dist: 44, az: 36, el: 38, fov: 26, ease: 'cubicOut'});
  captions.push(K > 0
    ? {id: 'hook', from: 0, to: HOOK + 6, lines: [K > 1 ? `${K} NOUVEAUX` : '1 NOUVEL', K > 1 ? 'HABITANTS !' : 'HABITANT !'], y: 330, size: 132, mode: 'punch', accent: 1}
    : {id: 'hook', from: 0, to: HOOK + 6, lines: ['TOUJOURS', 'PERSONNE…'], y: 330, size: 132, mode: 'punch', accent: 1});
  sfx.push({f: 0, sfx: 'thump', gain: -6, why: 'punch du hook'}, {f: 2, sfx: 'whoosh_long', gain: -13, why: 'push caméra'});
  f = HOOK;

  // ---- 2. GROS PLANS : chaque nouvel habitant apparaît, pseudo lisible, fenêtre qui s'allume, compteur +1
  const close = fresh.slice(0, CLOSE_MAX);
  close.forEach((r, i) => {
    const dur = i < 3 ? 56 : 42;
    const lot = lotOf(r.n);
    const s = f;
    const tgt = [lot.slot[0], 0.85, lot.slot[1]];
    const az = i % 2 ? 12 : 24;
    cam.push({f: s + 14, at: tgt, dist: 9.4, az, el: 15, fov: 27, ease: 'expoInOut'});
    cam.push({f: s + dur, at: tgt, dist: 8.7, az: az - 4, el: 14, fov: 27, ease: 'linear'});
    const pose = i % 2 ? 'jump' : 'wave';
    events.push({n: r.n, pop: s + 10, label: s + 16, chip: null, window: s + 14, pose, poseAt: s + (pose === 'jump' ? 22 : 24), close: true, until: s + dur + 12});
    counted.push(s + 16);
    const job = r.metier ? METIERS[r.metier] : null;
    captions.push({id: `hi${r.n}`, from: s + 12, to: s + dur - 2, lines: ['BIENVENUE', cleanCaps(r.pseudo)], y: job ? 1170 : 1236, size: job ? 104 : 118, mode: 'words', accent: 1, raw: true, chip: job ? `${job.emoji} ${job.label}` : undefined});
    sfx.push(
      {f: s, sfx: i === 0 ? 'whoosh_long' : 'swish', gain: -13, why: 'caméra vers la maison'},
      {f: s + 10, sfx: 'pop', gain: -6, why: `apparition de ${r.pseudo}`},
      {f: s + 14, sfx: 'switch', gain: -10, why: 'fenêtre allumée'},
      {f: s + 15, sfx: 'warm_glow', gain: -15, why: 'lumière chaude'},
      {f: s + 16, sfx: 'boing', gain: -11, why: 'étiquette pseudo'},
      {f: s + 16, sfx: 'tick', gain: -9, why: 'compteur +1'},
    );
    if (r.metier) sfx.push({f: s + 20, sfx: 'pop_hi', gain: -11, why: 'pastille métier'});
    sfx.push(pose === 'jump' ? {f: s + 22, sfx: 'hop', gain: -12, why: 'saut de joie'} : {f: s + 25, sfx: 'chime', gain: -16, why: 'salut'});
    f += dur;
  });

  // ---- 3. MONTAGE + REGISTRE (si plus de CLOSE_MAX arrivants) : tous les pseudos restent lisibles (registre DOM)
  const rest = fresh.slice(CLOSE_MAX);
  let roll = null;
  if (rest.length) {
    const pages = Math.ceil(rest.length / PAGE);
    const dur = Math.max(84, 24 + pages * 54);
    const s = f;
    const cx = rest.reduce((a, r) => a + lotOf(r.n).slot[0], 0) / rest.length;
    const cz = rest.reduce((a, r) => a + lotOf(r.n).slot[1], 0) / rest.length;
    cam.push({f: s + 20, at: [cx, 0, cz], dist: 52, az: 34, el: 40, fov: 26, ease: 'expoInOut'});
    cam.push({f: s + dur, at: [cx, 0, cz], dist: 46, az: 42, el: 38, fov: 26, ease: 'linear'});
    const step = Math.max(1, Math.min(6, Math.floor(50 / rest.length)));
    rest.forEach((r, j) => {
      const t = s + 16 + Math.min(j * step, dur - 30);
      events.push({n: r.n, pop: t, label: null, chip: null, window: t, pose: 'idle', poseAt: 0, close: false});
      counted.push(t);
    });
    roll = {from: s + 10, to: s + dur, pages: Array.from({length: pages}, (_, k) => rest.slice(k * PAGE, (k + 1) * PAGE).map((r) => ({n: r.n, pseudo: r.pseudo}))), pageDur: 54};
    captions.push({id: 'aussi', from: s + 4, to: s + dur, lines: [`+${rest.length} AUTRE${rest.length > 1 ? 'S' : ''}`], y: 470, size: 96, mode: 'words', accent: 0});
    sfx.push({f: s, sfx: 'whoosh_long', gain: -12, why: 'retour plan large'});
    const nt = Math.min(12, rest.length);
    for (let k = 0; k < nt; k++) sfx.push({f: s + 16 + Math.round((k * Math.min(rest.length * step, dur - 30)) / nt), sfx: 'tick', gain: -12, why: 'compteur qui défile'});
    f += dur;
  }

  // ---- 4. RÉCAP : plan large, toutes les fenêtres habitées allumées
  const RECAP = 60;
  const mid = [0, 0, -2];
  cam.push({f: f + 22, at: mid, dist: 60, az: 40, el: 40, fov: 26, ease: 'expoInOut'});
  cam.push({f: f + RECAP, at: mid, dist: 56, az: 48, el: 39, fov: 26, ease: 'linear'});
  captions.push({id: 'recap', from: f + 8, to: f + RECAP, lines: K > 0 ? ['LA VILLE', 'GRANDIT !'] : ['LA VILLE', 'T\'ATTEND…'], y: 1236, size: 124, mode: 'words', accent: 1});
  sfx.push({f, sfx: 'whoosh_long', gain: -13, why: 'retour plan large'}, {f: f + 24, sfx: 'shimmer', gain: -15, why: 'ville illuminée'});
  f += RECAP;

  // ---- 5. CTA : la prochaine place libre, fantôme « TON PSEUDO »
  const CTA = 96;
  const nextN = Math.min(total + 1, city.lots.length);
  const nl = lotOf(nextN);
  const ntgt = [nl.slot[0], 0.55, nl.slot[1]];
  cam.push({f: f + 20, at: ntgt, dist: 9.6, az: 22, el: 17, fov: 27, ease: 'expoInOut'});
  cam.push({f: f + CTA, at: ntgt, dist: 8.6, az: 17, el: 16, fov: 27, ease: 'linear'});
  const cta = {n: nextN, from: f, ghostAt: f + 18, labelAt: f + 26, outAt: f + CTA + 10};
  captions.push({id: 'cta', from: f + 14, to: f + CTA, lines: ['COMMENTE TON PSEUDO', `= HABITANT N°${nextN}`], y: 1236, size: 100, mode: 'words', accent: 1});
  sfx.push({f, sfx: 'swish', gain: -13, why: 'caméra vers la place libre'}, {f: f + 6, sfx: 'blip', gain: -14, why: 'place libre qui clignote'},
    {f: f + 18, sfx: 'pop', gain: -7, why: 'fantôme TON PSEUDO'}, {f: f + 26, sfx: 'boing', gain: -11, why: 'étiquette'});
  f += CTA;

  return {
    numero, total, prev, K, frames: f, fps: FPS, cam, sfx, captions, events, counted: counted.sort((a, b) => a - b), roll, cta,
    music: {bpm: 96, duck: [[0, -6], [20, 0], [f - 20, 0], [f, -14]]},
  };
}
