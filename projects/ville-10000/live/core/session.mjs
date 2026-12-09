// Session de live : abonnés gagnés PENDANT ce live et objectif affiché à l'écran (machine pure, horloge injectée).
// Un même compte qui se désabonne puis se réabonne ne compte qu'une fois. Quand l'objectif est atteint : une seule
// célébration, puis l'objectif monte d'un palier (20 -> 40 -> 60…).
export class LiveSession {
  constructor({objectif = 20, palier = 0, objectifLikes = 500, palierLikes = 0, now = Date.now} = {}) {
    this.now = now;
    this.debut = now();
    this.depart = objectif;
    this.objectif = objectif;
    this.palier = palier || objectif;
    this.ids = new Set();
    this.abonnes = 0;
    this.atteints = [];           // [{objectif, at}]
    this.peints = 0;
    this.spectateurs = null;      // dernier nombre de spectateurs annoncé par TikTok
    this.spectateursMax = 0;
    // objectif de likes : la barre se remplit, puis une action visuelle (feu d'artifice) et le palier suivant
    this.likes = 0;
    this.likesObjectif = objectifLikes;
    this.likesPalier = palierLikes || objectifLikes;
    this.likesAtteints = [];
  }
  /** n likes reçus. Renvoie l'objectif atteint ({atteint, prochain, likes}) ou null. Une seule fête par palier. */
  like(n = 1) {
    const v = Number(n);
    if (!Number.isFinite(v) || v <= 0) return null;
    this.likes += Math.min(v, 100000);
    if (this.likes < this.likesObjectif) return null;
    const atteint = this.likesObjectif;
    this.likesAtteints.push({objectif: atteint, at: this.now()});
    while (this.likesObjectif <= this.likes) this.likesObjectif += this.likesPalier;
    return {atteint, prochain: this.likesObjectif, likes: this.likes};
  }
  setObjectifLikes(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 10 || n > 10_000_000) return false;
    this.likesObjectif = Math.max(n, this.likes + 1);
    // le pas des paliers suivants = l'écart depuis le dernier palier atteint (500 -> 1000 -> 1500…, jamais 500 -> 1500 -> 3000)
    this.likesPalier = Math.max(10, this.likesObjectif - (this.likesAtteints.at(-1)?.objectif ?? 0));
    return true;
  }
  /** Un abonnement du live. id = identifiant TikTok (null : toujours compté). Renvoie l'objectif atteint, sinon null. */
  follow(id = null) {
    if (id !== null && id !== undefined && id !== '') {
      const k = String(id);
      if (this.ids.has(k)) return null;
      this.ids.add(k);
    }
    this.abonnes++;
    return this.check();
  }
  check() {
    if (this.abonnes < this.objectif) return null;
    const atteint = this.objectif;
    this.atteints.push({objectif: atteint, at: this.now()});
    while (this.objectif <= this.abonnes) this.objectif += this.palier; // jamais un objectif déjà dépassé
    return {atteint, prochain: this.objectif, abonnes: this.abonnes};
  }
  /** Réglage depuis la régie (jamais en dessous de 1). Atteint immédiatement s'il est déjà dépassé ? Non : pas de fausse fête. */
  setObjectif(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 1 || n > 10000) return false;
    this.objectif = Math.max(n, this.abonnes + 1);
    this.palier = Math.max(1, this.objectif - (this.atteints.at(-1)?.objectif ?? 0));
    return true;
  }
  viewers(n) {
    const v = Number(n);
    if (!Number.isFinite(v) || v < 0) return;
    this.spectateurs = v;
    this.spectateursMax = Math.max(this.spectateursMax, v);
  }
  snapshot() {
    return {abonnes: this.abonnes, objectif: this.objectif, base: this.atteints.at(-1)?.objectif ?? 0, atteints: this.atteints.length,
      peints: this.peints, spectateurs: this.spectateurs, debut: this.debut,
      likes: this.likes, likesObjectif: this.likesObjectif, likesBase: this.likesAtteints.at(-1)?.objectif ?? 0, likesAtteints: this.likesAtteints.length};
  }
  /** Bilan de fin de live (aucune donnée personnelle : des nombres seulement). */
  bilan() {
    return {debut: new Date(this.debut).toISOString(), fin: new Date(this.now()).toISOString(), dureeMin: Math.round((this.now() - this.debut) / 60000),
      abonnesPendantLeLive: this.abonnes, peints: this.peints, objectifDeDepart: this.depart, objectifsAtteints: this.atteints.map((a) => a.objectif),
      spectateursMax: this.spectateursMax, likes: this.likes, objectifsLikesAtteints: this.likesAtteints.map((a) => a.objectif)};
  }
}
