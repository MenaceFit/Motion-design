// Mini-jeu « Devine le dessin » : le peintre dessine un objet trait par trait, le chat propose des réponses ;
// le premier qui trouve gagne des points (3 / 2 / 1 selon la rapidité) au classement des champions du live.
// Fait écrire énormément de commentaires (signal fort pour la mise en avant du live) sans rien échanger contre
// un abonnement, un like ou un cadeau (règles TikTok). Machine pure, horloge et hasard injectés (tests).
// Le mot n'est JAMAIS envoyé aux écrans pendant la manche (seulement le masque « P _ _ _ _ ») ; les dessins sont
// dans la scène (londres/dessins.ts), référencés par leur identifiant.
export const MOTS = [
  {d: 'd01', mot: 'PARAPLUIE', aussi: ['UMBRELLA']},
  {d: 'd02', mot: 'BIG BEN', aussi: ['HORLOGE', 'CLOCHER']},
  {d: 'd03', mot: 'BUS', aussi: ['AUTOBUS', 'BUS ROUGE']},
  {d: 'd04', mot: 'CHAT', aussi: ['CHATON', 'MINOU', 'CAT']},
  {d: 'd05', mot: 'TASSE', aussi: ['CAFE', 'MUG', 'TASSE DE THE']},
  {d: 'd06', mot: 'COURONNE', aussi: ['CROWN']},
  {d: 'd07', mot: 'MAISON', aussi: ['HOUSE']},
  {d: 'd08', mot: 'SOLEIL', aussi: ['SUN']},
  {d: 'd09', mot: 'ARBRE', aussi: ['TREE']},
  {d: 'd10', mot: 'POISSON', aussi: ['FISH']},
  {d: 'd11', mot: 'ETOILE', aussi: ['STAR']},
  {d: 'd12', mot: 'COEUR', aussi: ['HEART', 'AMOUR']},
  {d: 'd13', mot: 'BATEAU', aussi: ['VOILIER', 'BOAT']},
  {d: 'd14', mot: 'LUNETTES', aussi: ['LUNETTE']},
  {d: 'd15', mot: 'GLACE', aussi: ['CORNET', 'CREME GLACEE', 'ICE CREAM']},
  {d: 'd16', mot: 'PIZZA', aussi: []},
  {d: 'd17', mot: 'GUITARE', aussi: ['GUITAR']},
  {d: 'd18', mot: 'FLEUR', aussi: ['MARGUERITE', 'FLOWER']},
  {d: 'd19', mot: 'CLE', aussi: ['CLEF', 'KEY']},
  {d: 'd20', mot: 'AVION', aussi: ['PLANE']},
  {d: 'd21', mot: 'BALLON', aussi: ['FOOT', 'FOOTBALL', 'BALLE']},
  {d: 'd22', mot: 'FUSEE', aussi: ['ROCKET']},
  {d: 'd23', mot: 'VELO', aussi: ['BICYCLETTE', 'BIKE']},
  {d: 'd24', mot: 'CHAPEAU', aussi: ['HAUT DE FORME', 'HAT']},
  {d: 'd25', mot: 'ESCARGOT', aussi: ['LIMACON']},
  {d: 'd26', mot: 'NUAGE', aussi: ['PLUIE', 'ORAGE']},
  {d: 'd27', mot: 'TELEPHONE', aussi: ['PORTABLE', 'SMARTPHONE', 'IPHONE']},
];

/** « C'est un Parapluie !! » -> « C EST UN PARAPLUIE » (sans accents, majuscules, ponctuation = espace) */
export const normaliser = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  .replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[^A-Z0-9]+/g, ' ').trim();

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** 'gagne' si le message contient la réponse (ou une variante, un pluriel, une petite faute), 'proche' s'il chauffe, sinon null */
export function verifier(texte, entree) {
  const g = normaliser(texte);
  if (!g) return null;
  const tokens = g.split(' ');
  let proche = false;
  for (const cand of [entree.mot, ...(entree.aussi ?? [])].map(normaliser)) {
    const n = cand.split(' ').length, colle = cand.replace(/ /g, '');
    for (let i = 0; i + n <= tokens.length; i++) {
      const w = tokens.slice(i, i + n).join(' ');
      for (const v of [w, w.replace(/[SX]$/, '')]) {
        if (v === cand || v.replace(/ /g, '') === colle) return 'gagne';
        const d = levenshtein(v.replace(/ /g, ''), colle);
        if (colle.length >= 6 && d <= 1) return 'gagne';           // une petite faute de frappe
        if (colle.length >= 4 && (d <= 2 || (v.length >= 4 && colle.startsWith(v.replace(/ /g, ''))))) proche = true;
      }
    }
    if (g.replace(/ /g, '') === colle) return 'gagne';               // « BIGBEN », « big-ben »
  }
  return proche ? 'proche' : null;
}

export class Devine {
  constructor({now = Date.now, random = Math.random, dureeMs = 45000, pauseMs = 7000, mots = MOTS} = {}) {
    Object.assign(this, {now, random, dureeMs, pauseMs, mots});
    this.manche = null; this.scores = new Map(); this.recents = []; this.nb = 0; this.dernierFin = 0;
  }
  /** nouvelle manche (jamais un des 8 derniers mots) ; renvoie l'état public */
  start(dureeMs = this.dureeMs) {
    if (this.manche?.etat === 'jeu') return this.snapshot();
    const pool = this.mots.filter((m) => !this.recents.includes(m.d));
    const e = pool[Math.floor(this.random() * pool.length)] ?? this.mots[0];
    this.recents.push(e.d); if (this.recents.length > Math.min(8, this.mots.length - 1)) this.recents.shift();
    const lettres = [...e.mot].map((c, i) => i).filter((i) => e.mot[i] !== ' ');
    for (let i = lettres.length - 1; i > 0; i--) {const j = Math.floor(this.random() * (i + 1)); [lettres[i], lettres[j]] = [lettres[j], lettres[i]];}
    const t = this.now();
    this.manche = {id: ++this.nb, e, debut: t, fin: t + dureeMs, duree: dureeMs, etat: 'jeu', ordre: lettres, gagnant: null, finPause: 0};
    return this.snapshot();
  }
  /** un commentaire. Renvoie {gagne, pseudo, points, mot} | {proche: true} | null */
  propose(pseudo, texte) {
    const m = this.manche, t = this.now();
    if (!m || m.etat !== 'jeu' || t >= m.fin) return null;
    const r = verifier(texte, m.e);
    if (r === 'proche') return {proche: true};
    if (r !== 'gagne') return null;
    const f = (t - m.debut) / m.duree, points = f < 1 / 3 ? 3 : f < 2 / 3 ? 2 : 1;
    const nom = String(pseudo || 'un spectateur');
    this.scores.set(nom, (this.scores.get(nom) ?? 0) + points);
    m.etat = 'gagne'; m.gagnant = {pseudo: nom, points, s: Math.round((t - m.debut) / 100) / 10}; m.fin = t; m.finPause = t + this.pauseMs;
    return {gagne: true, pseudo: nom, points, mot: m.e.mot, total: this.scores.get(nom)};
  }
  /** à appeler régulièrement : {type: 'perdu', mot} à la fin du temps, {type: 'termine'} après l'affichage de la réponse */
  tick() {
    const m = this.manche, t = this.now();
    if (!m) return null;
    if (m.etat === 'jeu' && t >= m.fin) {m.etat = 'perdu'; m.finPause = t + this.pauseMs; return {type: 'perdu', mot: m.e.mot};}
    if (m.etat !== 'jeu' && t >= m.finPause) {this.manche = null; this.dernierFin = t; return {type: 'termine'};}
    return null;
  }
  /** arrête la manche tout de suite (régie) */
  stop() {if (this.manche) {this.manche = null; this.dernierFin = this.now();}}
  /** lettres dévoilées : aucune avant 45 % du temps, puis une à 45 %, 65 % et 82 % (jamais plus que longueur − 2) */
  masque() {
    const m = this.manche; if (!m) return '';
    if (m.etat !== 'jeu') return m.e.mot;
    const f = (this.now() - m.debut) / m.duree, max = Math.max(0, m.ordre.length - 2);
    const n = Math.min(max, (f >= 0.45) + (f >= 0.65) + (f >= 0.82));
    const vus = new Set(m.ordre.slice(0, n));
    return [...m.e.mot].map((c, i) => (c === ' ' ? ' ' : vus.has(i) ? c : '_')).join('');
  }
  top(n = 5) {return [...this.scores].sort((a, b) => b[1] - a[1]).slice(0, n).map(([pseudo, points]) => ({pseudo, points}));}
  snapshot() {
    const m = this.manche, t = this.now();
    return {
      manche: m && {id: m.id, d: m.e.d, masque: this.masque(), etat: m.etat, dureeS: Math.round(m.duree / 1000),
        resteS: m.etat === 'jeu' ? Math.max(0, Math.ceil((m.fin - t) / 1000)) : 0,
        ecouleS: Math.round((Math.min(t, m.fin) - m.debut) / 100) / 10,
        mot: m.etat === 'jeu' ? null : m.e.mot, gagnant: m.gagnant},
      top: this.top(), manches: this.nb,
    };
  }
}
