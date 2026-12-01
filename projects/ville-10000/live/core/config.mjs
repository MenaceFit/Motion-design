// Réglages du live, sans terminal : live/reglages.json (pseudo TikTok, objectif…) + live/cles.txt (clés secrètes).
// Priorité : arguments de la ligne de commande > variables d'environnement > fichiers > valeurs par défaut.
// Lecture TOLÉRANTE, pensée pour le Bloc-notes de Windows : BOM UTF-8, fins de ligne CRLF, guillemets, « export »,
// fichier enregistré par erreur en « cles.txt.txt » (extensions masquées), clé collée seule sur une ligne.
import fs from 'node:fs';
import path from 'node:path';

export const RYTHMES_REGLABLES = ['auto', 'normal', 'soutenu', 'rush', 'calme'];
export const DEFAULTS = Object.freeze({
  tiktok: '',            // ton pseudo TikTok (sans @) : le live s'y connecte
  objectif: 20,          // objectif d'abonnés pendant CE live (affiché à l'écran, célébré quand il est atteint)
  objectifLikes: 500,    // objectif de likes : la barre se remplit, puis feu d'artifice (paliers suivants : +objectifLikes)
  appel: 'commentaire',  // texte d'appel : « commentaire » (affiche « COMMENTE ») | « abonnement » (« ABONNE-TOI »)
  declencheur: 'tout',   // qui entre dans la file : « tout » = n'importe quel commentaire, même une lettre | « moi » = seulement « moi »
  palier: 0,             // une fois atteint, l'objectif monte de ce palier (0 = de la valeur de départ : 20 -> 40 -> 60)
  rythme: 'auto',        // auto (accélère quand la file s'allonge) | normal (3,2 s) | soutenu | rush | calme (10,6 s par spectateur)
  port: 8787,
  silenceMinutes: 3,     // sans aucun message de TikTok pendant ce temps : reconnexion automatique
  ouvrirNavigateur: true,
  voix: true,
  voteMinutes: 5,
  prioriteAbonne: 20,    // places gagnées dans la file par un nouvel abonné (« ABONNE-TOI = +20 PLACES ») ; 0 = aucune
  reglagesVersion: 2,    // version du fichier (ne pas modifier) : sert à mettre à jour les anciens fichiers
});

/**
 * Le lanceur écrit reglages.json avec TOUTES les valeurs par défaut du moment : un fichier d'avant le 01/12 (sans
 * « reglagesVersion ») contient donc « prioriteAbonne: 0 » sans que l'utilisateur l'ait choisi. Mise à jour une seule
 * fois vers la nouvelle valeur par défaut (+20 places, demandée le 01/12) ; ensuite, un 0 écrit à la main est respecté.
 */
export function migrerReglages(values) {
  if (Number(values?.reglagesVersion ?? 1) >= DEFAULTS.reglagesVersion) return {values, notes: [], change: false};
  const v = {...values, reglagesVersion: DEFAULTS.reglagesVersion}, notes = [];
  if (values.prioriteAbonne !== undefined && Number(values.prioriteAbonne) === 0) {   // absent : la valeur par défaut s'applique déjà
    v.prioriteAbonne = DEFAULTS.prioriteAbonne;
    notes.push(`mise à jour de reglages.json : « prioriteAbonne » passe à ${DEFAULTS.prioriteAbonne} (un nouvel abonné gagne ${DEFAULTS.prioriteAbonne} places dans la file). Mets 0 pour l'enlever.`);
  }
  return {values: v, notes, change: true};
}
export const KEY_NAMES = ['ANTHROPIC_API_KEY', 'EULER_API_KEY', 'GRAFFEUR_MODEL'];
export const KEY_FILES = ['cles.txt', 'cles.txt.txt', 'clés.txt', 'clés.txt.txt', '.env'];
const PLACEHOLDER = /^(|sk-ant-\.\.\.|colle.*|ta[-_ ]?cle.*|xxx+|\.\.\.)$/i;

/** Pseudo TikTok normalisé : accepte « @pseudo », « pseudo », ou l'adresse complète https://www.tiktok.com/@pseudo/live. */
export function normalizeTikTok(v) {
  let s = String(v ?? '').trim();
  const m = s.match(/tiktok\.com\/@([^/?#\s]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@+/, '').trim();
  return /^[A-Za-z0-9._]{1,40}$/.test(s) ? s : '';
}

/** Contenu d'un fichier de clés -> {NOM: valeur}. Ne lève jamais. */
export function parseKeyFile(text) {
  const out = {};
  for (let line of String(text ?? '').replace(/^﻿/, '').split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    if (/^sk-ant-[A-Za-z0-9_\-]{10,}$/.test(line)) {out.ANTHROPIC_API_KEY ??= line; continue;} // clé collée seule
    const m = line.replace(/^export\s+/, '').match(/^([A-Za-z_][A-Za-z0-9_]*)\s*[=:]\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1).trim();
    else v = v.replace(/\s+#.*$/, '').trim();
    if (PLACEHOLDER.test(v)) continue;
    out[m[1].toUpperCase()] = v;
  }
  return out;
}

export function findKeyFile(dir) {
  for (const f of KEY_FILES) {const p = path.join(dir, f); if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;}
  return null;
}

/** Lit reglages.json : {values, error}. Un fichier absent n'est pas une erreur ; un fichier cassé l'est (signalé, valeurs par défaut). */
export function readSettingsFile(file) {
  if (!fs.existsSync(file)) return {values: {}, error: null};
  const raw = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('le fichier doit contenir un objet { … }');
    return {values: v, error: null};
  } catch (e) {
    const pos = Number(String(e.message).match(/position (\d+)/)?.[1]);
    const ligne = Number.isFinite(pos) ? raw.slice(0, pos).split('\n').length : null;
    return {values: {}, error: `${path.basename(file)} illisible${ligne ? ` (vers la ligne ${ligne})` : ''} : ${e.message}. Réglages par défaut utilisés.`};
  }
}

/** Valide et complète des réglages bruts. Renvoie {settings, warnings}. */
export function normalizeSettings(raw = {}) {
  const s = {...DEFAULTS}, warnings = [];
  const int = (k, min, max) => {
    if (raw[k] === undefined || raw[k] === '') return;
    const n = Number(raw[k]);
    if (Number.isInteger(n) && n >= min && n <= max) s[k] = n;
    else warnings.push(`« ${k} » doit être un nombre entier entre ${min} et ${max} (reçu : ${JSON.stringify(raw[k])}) : ${DEFAULTS[k]} utilisé.`);
  };
  if (raw.tiktok !== undefined && raw.tiktok !== '') {
    s.tiktok = normalizeTikTok(raw.tiktok);
    if (!s.tiktok) warnings.push(`pseudo TikTok invalide : ${JSON.stringify(raw.tiktok)} (lettres, chiffres, point et _ seulement).`);
  }
  int('objectif', 1, 10000); int('palier', 0, 10000); int('port', 1024, 65535); int('silenceMinutes', 1, 60);
  int('objectifLikes', 10, 10_000_000); int('voteMinutes', 0, 120); int('prioriteAbonne', 0, 100);
  for (const k of ['jeu', 'devineToutesLes']) if (raw[k] !== undefined) warnings.push(`« ${k} » est ignoré : le mini-jeu « Devine le dessin » a été retiré du live.`);
  if (raw.appel !== undefined) {
    if (['commentaire', 'abonnement'].includes(raw.appel)) s.appel = raw.appel;
    else warnings.push(`« appel » doit être "commentaire" ou "abonnement" (reçu : ${JSON.stringify(raw.appel)}) : commentaire utilisé.`);
  }
  if (raw.declencheur !== undefined) {
    if (['tout', 'moi'].includes(raw.declencheur)) s.declencheur = raw.declencheur;
    else warnings.push(`« declencheur » doit être "tout" (n'importe quel commentaire) ou "moi" (reçu : ${JSON.stringify(raw.declencheur)}) : tout utilisé.`);
  }
  if (raw.rythme !== undefined) {
    if (RYTHMES_REGLABLES.includes(raw.rythme)) s.rythme = raw.rythme;
    else warnings.push(`« rythme » doit être ${RYTHMES_REGLABLES.join(', ')} (reçu : ${JSON.stringify(raw.rythme)}) : auto utilisé.`);
  }
  if (raw.voix !== undefined) s.voix = raw.voix !== false && raw.voix !== 'false';
  if (raw.ouvrirNavigateur !== undefined) s.ouvrirNavigateur = raw.ouvrirNavigateur !== false && raw.ouvrirNavigateur !== 'false';
  if (!s.palier) s.palier = s.objectif;
  return {settings: s, warnings};
}

/**
 * Charge tout : réglages + clés. Ne modifie pas process.env : renvoie `env` (clés des fichiers complétées par l'environnement).
 * @returns {{settings, env, warnings: string[], sources: {reglages: string|null, cles: string|null}}}
 */
export function loadConfig({liveDir, argv = [], env = process.env, useFiles = true} = {}) {
  const arg = (k) => {const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined;};
  const file = path.join(liveDir, 'reglages.json');
  const lu = useFiles ? readSettingsFile(file) : {values: {}, error: null};
  const {error} = lu;
  let values = lu.values;
  const notes = [];
  if (useFiles && !error && fs.existsSync(file)) {
    const m = migrerReglages(values);
    if (m.change) {values = m.values; notes.push(...m.notes); try {fs.writeFileSync(file, JSON.stringify({...DEFAULTS, ...values}, null, 2) + '\n');} catch {}}
  }
  const merged = {...values};
  if (env.TIKTOK_USER) merged.tiktok = env.TIKTOK_USER;
  if (env.PORT) merged.port = env.PORT;
  for (const [k, a] of [['tiktok', 'user'], ['port', 'port'], ['objectif', 'objectif']]) if (arg(a) !== undefined) merged[k] = arg(a);
  const {settings, warnings} = normalizeSettings(merged);
  if (error) warnings.unshift(error);
  warnings.push(...notes);
  const keyFile = useFiles ? findKeyFile(liveDir) : null;
  const fromFile = keyFile ? parseKeyFile(fs.readFileSync(keyFile, 'utf8')) : {};
  if (keyFile && /\.txt\.txt$/.test(keyFile)) warnings.push(`le fichier de clés s'appelle « ${path.basename(keyFile)} » (double extension) : il est lu quand même.`);
  const outEnv = {};
  for (const k of KEY_NAMES) {const v = env[k] || fromFile[k]; if (v) outEnv[k] = v;}
  if (outEnv.ANTHROPIC_API_KEY && !/^sk-ant-/.test(outEnv.ANTHROPIC_API_KEY)) warnings.push('la clé Claude ne commence pas par « sk-ant- » : vérifie le copier-coller.');
  return {settings, env: outEnv, warnings, sources: {reglages: useFiles && fs.existsSync(file) ? file : null, cles: keyFile}};
}

/** Écrit reglages.json (lisible, commenté par le mode d'emploi) en conservant les autres champs. */
export function saveSettings(liveDir, patch) {
  const file = path.join(liveDir, 'reglages.json');
  const {values} = readSettingsFile(file);
  const next = {...DEFAULTS, ...values, ...patch};
  if (!next.palier) delete next.palier; // facultatif : absent = l'objectif monte de sa valeur de départ
  fs.writeFileSync(file, JSON.stringify(next, null, 2) + '\n');
  return next;
}

export const KEY_TEMPLATE = `# Clés secrètes du live « La Grande Place ». Ce fichier reste sur TON ordinateur : ne l'envoie à personne.
# Colle ta clé après le signe =, sans espace ni guillemets, puis enregistre.

# Claude (recommandé) : vérifie chaque photo de profil avant de la peindre en direct.
# Crée une clé sur https://console.anthropic.com (rubrique « API Keys »).
ANTHROPIC_API_KEY=

# Euler Stream (facultatif) : seulement si le journal affiche « signature » ou « rate limit ».
EULER_API_KEY=
`;
