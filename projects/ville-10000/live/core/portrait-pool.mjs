// Calcul des portraits hors du fil principal (worker_threads) : le serveur reste réactif même pendant un pic.
// Robuste : un thread qui plante est remplacé (3 fois au plus) ; au-delà, repli sur le calcul direct. Testé.
import {Worker} from 'node:worker_threads';
import os from 'node:os';
import {makePortrait} from './portrait.mjs';

const WORKER = new URL('./portrait-worker.mjs', import.meta.url);
export class PortraitPool {
  constructor(size = Math.max(1, Math.min(2, os.cpus().length - 1)), {workerUrl = WORKER, maxRespawns = 3} = {}) {
    Object.assign(this, {size, workerUrl, maxRespawns});
    this.workers = []; this.queue = []; this.seq = 0; this.pending = new Map(); this.respawns = 0; this.broken = false;
    for (let i = 0; i < size; i++) this.spawn();
  }
  spawn() {
    let w;
    try {w = new Worker(this.workerUrl, {execArgv: []});} catch {this.broken = true; return;}
    w.busy = false;
    w.on('message', ({id, result}) => {const p = this.pending.get(id); this.pending.delete(id); w.busy = false; w.unref(); p?.resolve(result); this.pump();});
    w.on('error', () => this.lost(w));
    w.on('exit', (code) => code !== 0 && this.lost(w));
    w.unref();
    this.workers.push(w);
  }
  lost(w) {
    if (!this.workers.includes(w)) return;
    this.workers = this.workers.filter((x) => x !== w);
    // la tâche en cours sur ce thread est recalculée (ou passe en secours si on est en repli)
    for (const [id, p] of this.pending) if (p.worker === w) {this.pending.delete(id); this.queue.unshift({buf: p.buf, resolve: p.resolve});}
    if (this.respawns < this.maxRespawns) {this.respawns++; this.spawn();}
    if (!this.workers.length) this.broken = true;
    this.pump();
  }
  run(buf) {
    return new Promise((resolve) => {this.queue.push({buf, resolve}); this.pump();});
  }
  pump() {
    if (this.broken) { // repli : calcul direct, une tâche après l'autre
      while (this.queue.length) {const {buf, resolve} = this.queue.shift(); makePortrait(buf).then(resolve, (e) => resolve({png: null, palette: [], secours: `erreur de calcul (${e?.message})`, ms: 0}));}
      return;
    }
    for (const w of this.workers) {
      if (w.busy || !this.queue.length) continue;
      const {buf, resolve} = this.queue.shift();
      const id = ++this.seq;
      w.busy = true; w.ref(); // garde le processus vivant tant qu'un calcul est en cours
      this.pending.set(id, {resolve: (r) => resolve(r?.png ? {...r, png: Buffer.from(r.png)} : r), worker: w, buf});
      w.postMessage({id, buf: buf ? new Uint8Array(buf) : null}); // copie (le tampon d'origine reste utilisable)
    }
  }
  async close() {this.broken = true; await Promise.all(this.workers.map((w) => w.terminate()));}
}
