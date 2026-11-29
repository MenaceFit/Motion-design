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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const r = diskCheck(process.argv[2] ? path.resolve(process.argv[2]) : ROOT);
  if (r.ok) {console.log(`  ${r.message}`); process.exit(0);}
  console.log(`\n  ✗ ${r.message}\n`);
  process.exit(1);
}
