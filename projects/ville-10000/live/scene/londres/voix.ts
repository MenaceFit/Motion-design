// Voix du peintre : répliques ElevenLabs découpées (voix/peintre/*.mp3 + repliques.json), une catégorie par action.
// Tirage au hasard sans répéter la dernière réplique de la catégorie ; une réplique en cours n'est coupée que par une
// action plus importante (feu d'artifice, objectif, régie). Sans son (navigateur pas encore cliqué), le texte s'affiche
// quand même dans la bulle : la scène reste vivante.
import {sound} from '../sound';

type Replique = {fichier: string; categorie: string; texte: string; duree: number; audio?: boolean};
const pools = new Map<string, Replique[]>();
const bufs = new Map<string, AudioBuffer>();
const derniere = new Map<string, string>();
let courant: {r: Replique; fin: number; prio: number} | null = null;
let charge = false, essais = 0, dites = 0, derniereCategorie: string | null = null, dernierePrise = 0;
export const voix = {
  actif: true,
  /** répliques à ne pas dire (ex. « écris « moi » » quand n'importe quel commentaire suffit) */
  exclure: null as ((r: {texte: string}) => boolean) | null,
  async init() {
    if (charge || essais > 3) return;
    essais++;
    try {
      const r = await fetch('/voix/repliques.json'); if (!r.ok) return;
      const m = await r.json() as {repliques: Replique[]};
      for (const x of m.repliques) {if (!pools.has(x.categorie)) pools.set(x.categorie, []); pools.get(x.categorie)!.push(x);}
      charge = true;
      // décodage en tâche de fond (1,6 Mo au total) ; réessaie si le son n'était pas encore prêt
      const load = async () => {for (const x of m.repliques) if (x.audio !== false && !bufs.has(x.fichier)) {const b = await sound.decode(`/voix/${x.fichier}`); if (b) bufs.set(x.fichier, b);}};
      load(); setTimeout(load, 4000);
    } catch {}
  },
  get pret() {return charge;},
  /** la catégorie a-t-elle au moins une réplique ENREGISTRÉE (sinon on préfère une bulle personnalisée) */
  aAudio(categorie: string) {return (pools.get(categorie) ?? []).some((x) => bufs.has(x.fichier));},
  /** prononce une réplique de la catégorie. proba : chance de parler ; prio : 1 bavardage … 5 régie. */
  dire(categorie: string, {proba = 1, prio = 1} = {}): boolean {
    if (!this.actif || !charge) return false;
    const pool = (pools.get(categorie) ?? []).filter((x) => !this.exclure?.(x)); if (!pool.length) return false;
    const now = performance.now();
    if (courant && now < courant.fin && courant.prio >= prio) return false;
    if (Math.random() >= proba) return false;
    const choix = pool.length > 1 ? pool.filter((x) => x.fichier !== derniere.get(categorie)) : pool;
    const r = choix[Math.floor(Math.random() * choix.length)];
    derniere.set(categorie, r.fichier);
    const b = bufs.get(r.fichier);
    if (b) sound.say(b, 1);
    courant = {r, fin: now + (b?.duration ?? r.duree) * 1000 + 600, prio};
    dites++; derniereCategorie = categorie; dernierePrise = now;
    return true;
  },
  /** phrase affichée sans voix (ex. avec un pseudo) ; mêmes règles de priorité */
  bulle(texte: string, {prio = 1, duree = 2.6} = {}): boolean {
    const now = performance.now();
    if (courant && now < courant.fin && courant.prio >= prio) return false;
    courant = {r: {fichier: '', categorie: 'bulle', texte, duree}, fin: now + duree * 1000, prio};
    dernierePrise = now; return true;
  },
  /** texte en cours (bulle), sans les balises d'intonation */
  get texte(): string | null {return courant && performance.now() < courant.fin ? courant.r.texte : null;},
  get age() {return dernierePrise ? (performance.now() - dernierePrise) / 1000 : 0;},
  /** durée totale de la réplique en cours (s) : la bulle s'écrit à ce rythme */
  get duree() {return courant ? (courant.fin - dernierePrise) / 1000 : 0;},
  get parle() {return !!courant && performance.now() < courant.fin;},
  depuis() {return dernierePrise ? (performance.now() - dernierePrise) / 1000 : Infinity;},
  etat() {return {pret: charge, decodees: bufs.size, dites, derniere: derniereCategorie, texte: this.texte, actif: this.actif};},
};
