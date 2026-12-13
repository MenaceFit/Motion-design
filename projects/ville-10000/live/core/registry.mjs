// Registre des habitants — aucune perte, même en cas de plantage brutal (kill -9, coupure de courant) :
//  * chaque ajout / modification est d'abord écrit dans un JOURNAL (ajout seul, synchrone, une ligne JSON) ;
//  * l'instantané complet (residents.json) est réécrit de façon ATOMIQUE (fichier temporaire + rename), regroupé ;
//  * au démarrage : instantané + rejeu du journal ; un registre illisible est mis de côté, jamais écrasé.
import fs from 'node:fs';
import path from 'node:path';
import {GOAL} from '../../shared/ingest.mjs';

export class Registry {
  constructor(file, {debounceMs = 250, rename = fs.renameSync, copy = fs.copyFileSync, onWarn = (m) => console.error(m)} = {}) {
    this.file = file; this.journal = `${file}.journal`; this.debounceMs = debounceMs; this.timer = null; this.writes = 0;
    this.rename = rename; this.copy = copy; this.onWarn = onWarn; this.failures = 0;
    fs.mkdirSync(path.dirname(file), {recursive: true});
    this.data = Registry.read(file);
    this.replayed = this.replay();
    if (this.replayed) this.flush();
  }
  static read(file) {
    try {
      const d = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!Array.isArray(d.residents)) throw new Error('format');
      return d;
    } catch {
      if (fs.existsSync(file)) {
        const bak = `${file}.illisible-${Date.now()}`;
        fs.copyFileSync(file, bak);
        console.error(`⚠ registre illisible, copie conservée : ${bak}`);
      }
      return {goal: GOAL, residents: []};
    }
  }
  /** Lecture seule (instantané + journal), sans rien écrire : pour les outils et les tests pendant que le serveur tourne. */
  static load(file) {
    const data = fs.existsSync(file) ? (() => {try {return JSON.parse(fs.readFileSync(file, 'utf8'));} catch {return {goal: GOAL, residents: []};}})() : {goal: GOAL, residents: []};
    Registry.applyJournal(data, `${file}.journal`);
    return data;
  }
  replay() {return Registry.applyJournal(this.data, this.journal);}
  static applyJournal(data, journal) {
    if (!fs.existsSync(journal)) return 0;
    let n = 0;
    for (const line of fs.readFileSync(journal, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let op;
      try {op = JSON.parse(line);} catch {continue;} // dernière ligne coupée par le plantage : ignorée
      if (op.op === 'add' && !data.residents.some((r) => r.n === op.r.n)) {data.residents.push(op.r); n++;}
      if (op.op === 'set') {const r = data.residents.find((x) => x.n === op.n); if (r) {Object.assign(r, op.patch); for (const k of op.del ?? []) delete r[k]; n++;}}
    }
    data.residents.sort((a, b) => a.n - b.n);
    return n;
  }
  log(op) {fs.appendFileSync(this.journal, JSON.stringify(op) + '\n');}
  get residents() {return this.data.residents;}
  get size() {return this.data.residents.filter((r) => !r.banni).length;}
  nextN() {return this.data.residents.length ? this.data.residents[this.data.residents.length - 1].n + 1 : 1;}
  find(pred) {return this.data.residents.find(pred);}
  add(r) {this.log({op: 'add', r}); this.data.residents.push(r); this.save(); return r;}
  /** Modifie un habitant (journalisé). del = clés à supprimer. */
  set(n, patch = {}, del = []) {
    const r = this.find((x) => x.n === n); if (!r) return null;
    this.log({op: 'set', n, patch, del});
    Object.assign(r, patch); for (const k of del) delete r[k];
    this.save(); return r;
  }
  save() {clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), this.debounceMs);}
  /**
   * Écrit l'instantané. Ne lève JAMAIS : sous Windows, un antivirus, OneDrive/Dropbox ou un éditeur ouvert sur
   * residents.json peut verrouiller le fichier (EPERM/EBUSY/EACCES). On réessaie, puis on copie ; si tout échoue,
   * le journal est GARDÉ (rien n'est perdu : il est rejoué au prochain démarrage) et on réessaiera à la prochaine écriture.
   * @returns {boolean} true si l'instantané est à jour
   */
  flush() {
    clearTimeout(this.timer); this.timer = null;
    const tmp = `${this.file}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2) + '\n');
      let done = false, last = null;
      for (let i = 0; i < 6 && !done; i++) {
        try {this.rename(tmp, this.file); done = true;} catch (e) {
          last = e;
          if (!['EPERM', 'EBUSY', 'EACCES', 'EEXIST'].includes(e?.code)) break;
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 * (i + 1)); // attente courte et synchrone
        }
      }
      if (!done) {this.copy(tmp, this.file); fs.rmSync(tmp, {force: true}); this.onWarn(`⚠ registre : renommage impossible (${last?.code ?? last}), copie directe utilisée`);}
    } catch (e) {
      this.failures++;
      try {fs.rmSync(tmp, {force: true});} catch {}
      this.onWarn(`⚠ registre : écriture impossible (${e?.code ?? e?.message ?? e}). Le journal est conservé, rien n'est perdu ; nouvel essai à la prochaine écriture.`);
      return false;
    }
    try {fs.rmSync(this.journal, {force: true});} catch {} // l'instantané contient tout le journal (rejeu idempotent sinon)
    this.writes++;
    return true;
  }
}
