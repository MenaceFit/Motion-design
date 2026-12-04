// comments-ingest (CLI) — lit data/comments.json, met à jour data/residents.json (append-only) et data/rejected.json.
// Usage : node scripts/ingest.mjs [--episode N] [--comments f.json] [--registry f.json] [--dry]
import fs from 'node:fs';
import {ingest} from '../shared/ingest.mjs';

const arg = (k, d) => {const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d;};
export function runIngest({comments = 'data/comments.json', registry = 'data/residents.json', rejectedLog = 'data/rejected.json', episode = null, dry = false} = {}) {
  const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8') || 'null') ?? d : d);
  const raw = read(comments, []);
  if (!Array.isArray(raw)) throw new Error(`${comments} doit contenir un tableau JSON [{pseudo, texte, date}]`);
  const reg = read(registry, {goal: 10000, residents: []});
  const {registry: out, added, rejected} = ingest(raw, reg, {episode});
  if (!dry) {
    fs.writeFileSync(registry, JSON.stringify(out, null, 2) + '\n');
    const prevRej = read(rejectedLog, []);
    const seen = new Set(prevRej.map((r) => `${r.pseudo}|${r.date}`));
    fs.writeFileSync(rejectedLog, JSON.stringify([...prevRej, ...rejected.filter((r) => !seen.has(`${r.pseudo}|${r.date}`))], null, 2) + '\n');
  }
  return {registry: out, added, rejected};
}

if (process.argv[1]?.endsWith('ingest.mjs')) {
  const ep = arg('episode');
  const {registry, added, rejected} = runIngest({comments: arg('comments', 'data/comments.json'), registry: arg('registry', 'data/residents.json'),
    rejectedLog: arg('rejected', 'data/rejected.json'), episode: ep ? Number(ep) : null, dry: process.argv.includes('--dry')});
  console.log(`+${added.length} habitant(s) · ${rejected.length} écarté(s) · total ${registry.residents.length} / 10 000`);
  for (const r of added) console.log(`  N°${r.n} ${r.pseudo}${r.metier ? ` · ${r.metier}` : ''}${r.couleurNom ? ` · ${r.couleurNom}` : ''}`);
  for (const r of rejected) console.log(`  ✗ ${JSON.stringify(r.pseudo)} — ${r.reason}`);
}
