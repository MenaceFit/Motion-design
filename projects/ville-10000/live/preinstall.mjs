// Avant l'installation des modules (lanceurs) : y a-t-il assez de place sur le disque du dossier ?
// Aucun module requis (Node seul). Code de sortie 1 + explication en français si la place manque.
// L'installation du live (« légère ») prend ~110 Mo : ~90 Mo de modules + ~20 Mo de téléchargements, tous dans ce dossier.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const NEEDED_MB = 250; // ~110 Mo nécessaires + marge (journal du live, bilans, mises à jour)
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @returns {{ok: boolean, freeMb: number|null, drive: string, message: string}} */
export function diskCheck(dir = ROOT, {statfs = fs.statfsSync, neededMb = NEEDED_MB} = {}) {
  const drive = /^[A-Za-z]:/.test(dir) ? dir.slice(0, 2).toUpperCase() : path.parse(dir).root || '/';
  let freeMb = null;
  try {const s = statfs(dir); freeMb = Math.floor((Number(s.bavail) * Number(s.bsize)) / 1e6);} catch {/* mesure impossible : on tente quand même */}
  if (freeMb === null) return {ok: true, freeMb, drive, message: `Espace libre sur ${drive} : inconnu`};
  if (freeMb >= neededMb) return {ok: true, freeMb, drive, message: `Espace libre sur ${drive} : ${freeMb} Mo`};
  return {ok: false, freeMb, drive, message: [
    `Le disque ${drive} est presque plein : ${freeMb} Mo libres, il en faut au moins ${neededMb}.`,
    'Pour faire de la place :',
    '  - vide la Corbeille ;',
    '  - supprime les anciens dossiers et zips « La-Ville-des-10000 » en double (par exemple ceux finissant par « (1) ») ;',
    `  - ou dézippe ce dossier sur un autre disque qui a de la place, puis relance le lanceur depuis là-bas.`,
  ].join('\n')};
}

/**
 * Les modules installés sont-ils complets ET à la bonne version (celle de package-lock.json) ?
 * Vérifie chaque dépendance du live, pas seulement deux : un node_modules d'une ancienne version du zip, à moitié
 * installé ou copié d'un autre ordinateur est détecté et le lanceur réinstalle tout seul.
 * @returns {{ok: boolean, problemes: string[]}}
 */
export function modulesCheck(root = ROOT) {
  const problemes = [];
  let pkg, lock;
  try {pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));} catch {return {ok: false, problemes: ['package.json illisible']};}
  try {lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));} catch {lock = null;}
  for (const dep of Object.keys(pkg.dependencies ?? {})) {
    let v = null;
    try {v = JSON.parse(fs.readFileSync(path.join(root, 'node_modules', dep, 'package.json'), 'utf8')).version;} catch {}
    const attendu = lock?.packages?.[`node_modules/${dep}`]?.version;
    if (!v) problemes.push(`${dep} manquant`);
    else if (attendu && v !== attendu) problemes.push(`${dep} ${v} au lieu de ${attendu}`);
  }
  // sharp : la partie compilée doit correspondre à CET ordinateur (Windows / Mac / Linux)
  const img = path.join(root, 'node_modules', '@img');
  if (!problemes.length && fs.existsSync(img)) {
    const bins = fs.readdirSync(img).filter((d) => d.startsWith('sharp-') && !d.startsWith('sharp-libvips'));
    if (bins.length && !bins.some((d) => d.startsWith(`sharp-${process.platform}`) || (process.platform === 'linux' && d.startsWith('sharp-linuxmusl'))))
      problemes.push(`sharp installé pour un autre ordinateur (${bins.join(', ')})`);
  }
  return {ok: problemes.length === 0, problemes};
}

/** Supprime node_modules et le cache npm du dossier (réessaie : sous Windows un antivirus peut bloquer un instant). */
export function nettoyer(root = ROOT) {
  for (const d of ['node_modules', '.npm-cache']) {
    try {fs.rmSync(path.join(root, d), {recursive: true, force: true, maxRetries: 8, retryDelay: 400});}
    catch (e) {console.log(`  ⚠ impossible de supprimer ${d} : ${e.code ?? e.message} (ferme les autres fenêtres du live et relance)`); return false;}
  }
  return true;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const mode = process.argv[2];
  if (mode === '--etat') {
    // 0 = modules OK ; 3 = (ré)installation nécessaire (raison affichée)
    const r = modulesCheck(ROOT);
    if (r.ok) process.exit(0);
    if (fs.existsSync(path.join(ROOT, 'node_modules'))) console.log(`\n  Modules incomplets ou d'une ancienne version (${r.problemes.slice(0, 3).join(' ; ')}) : réinstallation automatique.`);
    process.exit(3);
  }
  if (mode === '--nettoyer') process.exit(nettoyer(ROOT) ? 0 : 1);
  const r = diskCheck(mode ? path.resolve(mode) : ROOT);
  if (r.ok) {console.log(`  ${r.message}`); process.exit(0);}
  console.log(`\n  ✗ ${r.message}\n`);
  process.exit(1);
}
