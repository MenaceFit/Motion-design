// Vote du chat : « écris ROUGE ou BLEU » -> la couleur gagnante habille l'atelier (cadre de la toile, lumière, pinceau).
// Fait commenter les spectateurs (signal fort pour le classement du live) sans rien échanger contre un abonnement,
// un like ou un cadeau (règles TikTok). Une voix par compte, la dernière compte ; horloge injectée (tests).
export const COULEURS = [
  {mot: 'ROUGE', couleur: '#ff4b4b'}, {mot: 'BLEU', couleur: '#3d8bff'}, {mot: 'VERT', couleur: '#36c96b'},
  {mot: 'OR', couleur: '#ffc83d'}, {mot: 'ROSE', couleur: '#ff6fb5'}, {mot: 'VIOLET', couleur: '#9b6bff'},
];
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

export class Vote {
  constructor({now = Date.now, random = Math.random} = {}) {this.now = now; this.random = random; this.actif = null; this.dernier = null;}
  /** démarre un vote entre 2 couleurs (différentes de la couleur actuelle) ; renvoie l'état public */
  start(dureeMs = 45000, exclure = null) {
    const pool = COULEURS.filter((c) => c.mot !== exclure);
    const a = pool[Math.floor(this.random() * pool.length)];
    const rest = pool.filter((c) => c !== a);
    const b = rest[Math.floor(this.random() * rest.length)];
    this.actif = {options: [a, b], voix: new Map(), fin: this.now() + dureeMs, duree: dureeMs};
    return this.snapshot();
  }
  /** un commentaire : compte un vote s'il contient un des mots (mot entier). Renvoie le mot voté ou null. */
  vote(id, texte) {
    if (!this.actif || this.now() >= this.actif.fin || !id) return null;
    const t = ` ${norm(texte).replace(/[^A-Z]+/g, ' ')} `;
    const hits = this.actif.options.filter((o) => t.includes(` ${o.mot} `));
    if (hits.length !== 1) return null;            // « rouge ou bleu » : ambigu, ignoré
    this.actif.voix.set(String(id), hits[0].mot);
    return hits[0].mot;
  }
  compte() {
    const c = Object.fromEntries((this.actif?.options ?? []).map((o) => [o.mot, 0]));
    for (const m of this.actif?.voix.values() ?? []) c[m]++;
    return c;
  }
  /** à appeler régulièrement : termine le vote à l'heure et renvoie le résultat une seule fois */
  tick() {
    if (!this.actif || this.now() < this.actif.fin) return null;
    const c = this.compte(), [a, b] = this.actif.options;
    const total = c[a.mot] + c[b.mot];
    const gagnant = total === 0 ? null : c[a.mot] === c[b.mot] ? (this.random() < 0.5 ? a : b) : c[a.mot] > c[b.mot] ? a : b;
    this.dernier = {gagnant, compte: c, total, egalite: total > 0 && c[a.mot] === c[b.mot]};
    this.actif = null;
    return this.dernier;
  }
  snapshot() {
    if (!this.actif) return null;
    return {options: this.actif.options, compte: this.compte(), resteS: Math.max(0, Math.ceil((this.actif.fin - this.now()) / 1000)), dureeS: Math.round(this.actif.duree / 1000)};
  }
}
