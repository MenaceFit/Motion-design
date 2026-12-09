// « La Tour des 10 000 » (jeu séparé) : chaque spectateur pose SA brique en écrivant « moi » (une par live), chaque
// nouvel abonné pose une brique dorée (merci public), et tous les palierLikes likes la grue ajoute un étage bonus
// collectif. La tour est GARDÉE d'un live à l'autre (fichier JSON) : on revient la voir grandir.
// Repères de hauteur (3 m par brique) : Tower Bridge, Big Ben, London Eye… jusqu'à 10 000 briques.
// Règles TikTok : on n'échange rien contre un abonnement — tout le monde peut poser sa brique avec un commentaire ;
// la couleur dorée est un remerciement visible, pas un avantage de jeu.
import fs from 'node:fs';
import path from 'node:path';

export const ETAGE_M = 3;
export const REPERES = [
  {m: 65, nom: 'Tower Bridge', icone: '🌉'}, {m: 96, nom: 'Big Ben', icone: '🕰️'}, {m: 135, nom: 'le London Eye', icone: '🎡'},
  {m: 310, nom: 'The Shard', icone: '🏙️'}, {m: 330, nom: 'la tour Eiffel', icone: '🗼'}, {m: 828, nom: 'Burj Khalifa', icone: '🏗️'},
  {m: 2000, nom: 'les nuages', icone: '☁️'}, {m: 4806, nom: 'le mont Blanc', icone: '🏔️'}, {m: 8849, nom: 'l’Everest', icone: '⛰️'},
  {m: 11000, nom: 'les avions de ligne', icone: '✈️'}, {m: 30000, nom: 'la stratosphère : 10 000 briques !', icone: '🚀'},
];
const COULEURS = 8;

export class Tour {
  constructor({fichier = null, now = Date.now, palierLikes = 300} = {}) {
    Object.assign(this, {fichier, now, palierLikes});
    this.blocs = []; this.cleLive = new Map(); this.likes = 0; this.likesBase = 0; this.posesCeLive = 0; this.abonnesCeLive = 0;
    this.lives = 1; this.sale = false;
    if (fichier && fs.existsSync(fichier)) {
      try {const d = JSON.parse(fs.readFileSync(fichier, 'utf8')); this.blocs = Array.isArray(d.blocs) ? d.blocs : []; this.lives = (d.lives ?? 0) + 1;}
      catch {fs.copyFileSync(fichier, `${fichier}.illisible-${Date.now()}`); this.blocs = [];}
    }
  }
  get hauteur() {return this.blocs.length * ETAGE_M;}
  repereAt(m) {return [...REPERES].reverse().find((r) => r.m <= m) ?? null;}
  prochain() {return REPERES.find((r) => r.m > this.hauteur) ?? null;}
  /** une brique ; type 'chat' (une par personne et par live), 'abonne' (dorée), 'bonus' (grue des likes) */
  ajouter({pseudo, id = null, type = 'chat'}) {
    const cle = String(id ?? pseudo ?? '').toLowerCase();
    const deja = cle ? this.cleLive.get(cle) : null;
    if (deja && type === 'chat') return {deja: true, bloc: deja};
    if (deja && type === 'abonne' && deja.type !== 'abonne') {      // il avait posé sa brique, puis s'abonne : elle devient dorée
      deja.type = 'abonne'; this.abonnesCeLive++; this.sale = true;
      return {dore: true, bloc: deja, hauteur: this.hauteur};
    }
    if (deja && type === 'abonne') return {deja: true, bloc: deja};
    const avant = this.hauteur;
    const bloc = {n: this.blocs.length + 1, pseudo: String(pseudo).slice(0, 24), type, c: this.blocs.length % COULEURS, live: this.lives, date: new Date(this.now()).toISOString()};
    this.blocs.push(bloc);
    if (cle && type !== 'bonus') this.cleLive.set(cle, bloc);
    if (type !== 'bonus') this.posesCeLive++;
    if (type === 'abonne') this.abonnesCeLive++;
    this.sale = true;
    const r = this.repereAt(this.hauteur);
    return {bloc, hauteur: this.hauteur, repere: r && r.m > avant ? r : null};
  }
  /** likes reçus : tous les palierLikes, la grue pose un étage bonus */
  like(n = 1) {
    const v = Number(n); if (!Number.isFinite(v) || v <= 0) return [];
    this.likes += Math.min(v, 100000);
    const out = [];
    while (this.likes - this.likesBase >= this.palierLikes && out.length < 5) {
      this.likesBase += this.palierLikes;
      out.push(this.ajouter({pseudo: `❤️ ${this.likesBase} likes`, type: 'bonus'}));
    }
    if (this.likes - this.likesBase >= this.palierLikes) this.likesBase = this.likes - (this.likes - this.likesBase) % this.palierLikes; // rafale énorme : pas de rattrapage infini
    return out;
  }
  retirer(n) {
    const i = this.blocs.findIndex((b) => b.n === Number(n));
    if (i < 0) return false;
    this.blocs.splice(i, 1); this.blocs.forEach((b, j) => {b.n = j + 1;}); this.sale = true;
    for (const [k, b] of this.cleLive) if (!this.blocs.includes(b)) this.cleLive.delete(k);
    return true;
  }
  save() {
    if (!this.fichier || !this.sale) return false;
    fs.mkdirSync(path.dirname(this.fichier), {recursive: true});
    const tmp = `${this.fichier}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({version: 1, lives: this.lives, blocs: this.blocs}));
    try {fs.renameSync(tmp, this.fichier);} catch {fs.copyFileSync(tmp, this.fichier); fs.rmSync(tmp, {force: true});}
    this.sale = false;
    return true;
  }
  snapshot() {
    const r = this.repereAt(this.hauteur), p = this.prochain();
    return {total: this.blocs.length, hauteur: this.hauteur, haut: this.blocs.slice(-40), repere: r, prochain: p,
      briquesAvantProchain: p ? Math.ceil((p.m - this.hauteur) / ETAGE_M) : 0, likes: this.likes - this.likesBase, palierLikes: this.palierLikes,
      posesCeLive: this.posesCeLive, abonnesCeLive: this.abonnesCeLive, lives: this.lives,
      batisseurs: new Set(this.blocs.filter((b) => b.type !== 'bonus').map((b) => b.pseudo.toLowerCase())).size};
  }
}
