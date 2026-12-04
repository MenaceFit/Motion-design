// File d'attente du live + séquenceur de peinture. Machine à états PURE : horloge injectée, aucun réseau, aucun timer.
// Le serveur appelle tick() régulièrement ; les tests pilotent une horloge factice (tests/queue.test.mjs).
//
// Cycle d'un spectateur : file (status 'prepa' -> 'pret') -> en cours (phases approche / peinture / pose / effacement) -> fini.
// Règles : ordre d'arrivée strict ; une tête de file qui n'est pas prête après readyTimeout est forcée en secours
// (monogramme) plutôt que doublée ; le rythme s'accélère quand la file s'allonge.

export const PHASES = ['approche', 'peinture', 'pose', 'effacement'];
export const RYTHMES = {
  // rythme du live de référence (ref14, mesuré) : un spectateur toutes les ~4 s, peinture ~2 s, signature 0,5 s, cadre
  normal: {approche: 0.2, peinture: 1.5, pose: 1.1, effacement: 0.4},    // 3,2 s par spectateur (peinture 1,5 s)
  soutenu: {approche: 0.15, peinture: 1.2, pose: 0.9, effacement: 0.3},   // 2,55 s
  rush: {approche: 0.12, peinture: 0.95, pose: 0.7, effacement: 0.25},    // 2,02 s
  calme: {approche: 1.0, peinture: 5.0, pose: 3.0, effacement: 1.6},      // 10,6 s : live plus posé (ancien rythme), ville 3D
  eclair: {approche: 0.005, peinture: 0.01, pose: 0.005, effacement: 0.005}, // tests d'endurance uniquement
  test: {approche: 0.05, peinture: 0.1, pose: 0.05, effacement: 0.05},
  lent: {approche: 6, peinture: 30, pose: 16, effacement: 12},   // revues visuelles (captures lentes en rendu logiciel)
};
export const rythmeFor = (waiting, forced) => forced ?? (waiting > 10 ? 'rush' : waiting > 3 ? 'soutenu' : 'normal');
export const totalOf = (t) => PHASES.reduce((a, p) => a + t[p], 0);

export class LiveQueue {
  constructor({now = Date.now, readyTimeout = 12000, rythme = null, recentMax = 10, onEvent = () => {}} = {}) {
    Object.assign(this, {now, readyTimeout, forcedRythme: rythme, recentMax, onEvent});
    this.waiting = [];
    this.current = null;
    this.recent = [];
    this.paused = false;
    this.pausedAt = 0;
    this.hold = false;
  }

  enqueue(item) {
    if (this.waiting.some((w) => w.n === item.n) || this.current?.item.n === item.n) return false;
    this.waiting.push({...item, status: item.status ?? 'prepa', enqueuedAt: this.now()});
    this.onEvent('queue');
    return true;
  }

  markReady(n, data = {}) {
    const it = this.waiting.find((w) => w.n === n) ?? (this.current?.item.n === n ? this.current.item : null);
    if (!it) return false;
    Object.assign(it, data, {status: 'pret'});
    this.onEvent('queue');
    return true;
  }

  remove(n) {
    const before = this.waiting.length;
    this.waiting = this.waiting.filter((w) => w.n !== n);
    this.recent = this.recent.filter((r) => r.n !== n);
    let erased = false;
    if (this.current?.item.n === n) {this.eraseNow(); erased = true;}
    if (before !== this.waiting.length || erased) this.onEvent('queue');
    return before !== this.waiting.length || erased;
  }

  /** Temps écoulé EFFECTIF (pauses déduites) depuis le début du spectateur en cours, en secondes. */
  effElapsed(t = this.now()) {
    if (!this.current) return 0;
    return (t - this.current.startedAt - this.current.pausedFor - (this.paused ? t - this.pausedAt : 0)) / 1000;
  }

  /** Phase et progression (0..1) du spectateur en cours à l'instant t. */
  phaseOf(t = this.now()) {
    if (!this.current) return null;
    const {timings} = this.current;
    const elapsed = this.effElapsed(t);
    let el = elapsed;
    for (const p of PHASES) {
      if (el < timings[p]) return {phase: p, progress: Math.max(0, el / timings[p]), elapsed};
      el -= timings[p];
    }
    return {phase: 'fini', progress: 1, elapsed};
  }

  pause() {if (!this.paused) {this.paused = true; this.pausedAt = this.now(); this.onEvent('queue');}}
  resume() {
    if (!this.paused) return;
    if (this.current) this.current.pausedFor += this.now() - this.pausedAt;
    this.paused = false;
    this.onEvent('queue');
  }

  /** Passe directement à l'effacement (bouton panique de la régie). */
  eraseNow() {
    if (!this.current) return false;
    const ph = this.phaseOf();
    if (ph.phase === 'effacement' || ph.phase === 'fini') return true;
    // on recale startedAt pour que l'effacement commence maintenant
    const t = this.current.timings;
    const before = t.approche + t.peinture + t.pose;
    const now = this.now();
    // +1 ms : sans cela, l'arrondi (0,25 + 2 + 1,3 - 0,25 - 2 = 1,2999…) laisse la phase dans la pose
    this.current.startedAt = now - this.current.pausedFor - (this.paused ? now - this.pausedAt : 0) - before * 1000 - 1;
    this.current.erasedEarly = true;
    this.current.item.retire = true;   // effacé par la régie (photo inappropriée) : ne va pas sur la corde
    this.onEvent('phase', {phase: 'effacement', item: this.current.item});
    return true;
  }

  skip() {
    if (!this.current) return false;
    this.finish();
    return true;
  }

  finish() {
    const it = this.current.item;
    this.recent = [...this.recent.filter((r) => r.n !== it.n), it].slice(-this.recentMax);
    this.current = null;
    this.onEvent('done', {item: it});
    this.onEvent('queue');
  }

  /** fait avancer la personne n de k places dans la file (jamais devant la tête). Renvoie son rang (1 = prochain) ou null. */
  avancer(n, k) {
    const i = this.waiting.findIndex((w) => w.n === n);
    if (i < 0) return null;
    const j = Math.max(0, i - Math.max(0, Math.floor(k)));
    if (j !== i) {const [w] = this.waiting.splice(i, 1); this.waiting.splice(j, 0, w); this.onEvent('queue');}
    return j + 1;
  }
  tick() {
    if (this.paused) return;
    const now = this.now();
    if (this.current) {
      const ph = this.phaseOf(now);
      if (ph.phase !== this.current.lastPhase) {
        this.current.lastPhase = ph.phase;
        if (ph.phase !== 'fini') this.onEvent('phase', {phase: ph.phase, item: this.current.item});
      }
      if (ph.phase === 'fini') this.finish();
      else return;
    }
    // file retenue (hold) : la peinture en cours se termine, la suivante attend
    if (this.hold) return;
    const head = this.waiting[0];
    if (!head) return;
    if (head.status !== 'pret') {
      // le délai court à partir du moment où la personne arrive EN TÊTE de file (pas de son inscription)
      head.headSince ??= now;
      if (now - head.headSince < this.readyTimeout) return;
      head.status = 'pret'; head.secours = head.secours || 'préparation trop longue'; head.hasPortrait = false;
    }
    this.waiting.shift();
    const rythme = rythmeFor(this.waiting.length, this.forcedRythme);
    const timings = {...RYTHMES[rythme]};
    this.current = {item: head, startedAt: now, timings, rythme, pausedFor: 0, lastPhase: 'approche'};
    this.onEvent('start', {item: head, timings, rythme});
    this.onEvent('queue');
  }

  snapshot() {
    const ph = this.phaseOf();
    return {
      paused: this.paused,
      waiting: this.waiting.map(({n, pseudo, status, secours, hasPortrait}) => ({n, pseudo, status, secours: secours || null, hasPortrait: !!hasPortrait})),
      current: this.current && {item: this.current.item, timings: this.current.timings, rythme: this.current.rythme, phase: ph?.phase, progress: ph?.progress, elapsed: ph?.elapsed},
      recent: this.recent,
    };
  }
}
