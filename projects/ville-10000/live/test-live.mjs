// Test d'intégration du live (sans TikTok, sans clé API) : lance le serveur en simulation,
// vérifie la file, la peinture, l'apparence, la modération, la régie, et que data/residents.json n'est PAS touché.
import {fork} from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const REAL = 'data/residents.json';
const before = fs.readFileSync(REAL, 'utf8');
fs.rmSync('out/live-sim', {recursive: true, force: true});
const port = 8799;
const srv = fork('live/server.mjs', ['--simulate', '--rate', '1', '--port', String(port)], {stdio: ['ignore', 'pipe', 'inherit', 'ipc']});
await new Promise((res) => srv.on('message', (m) => m.ready && res()));
const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
const seen = {state: 0, paint: 0, likes: 0};
let last = null, paints = [];
ws.on('message', (b) => {const m = JSON.parse(b); seen[m.type] = (seen[m.type] ?? 0) + 1; if (m.type === 'state') last = m; if (m.type === 'paint') paints.push(m);});
await new Promise((r) => ws.on('open', r));
ws.send(JSON.stringify({cmd: 'add', pseudo: 'c0nnard_test'}));                 // doit être refusé (modération)
ws.send(JSON.stringify({cmd: 'add', pseudo: 'regie_test', texte: 'pompier rouge'}));
await new Promise((r) => setTimeout(r, 12000));
ws.close(); srv.kill();
const reg = JSON.parse(fs.readFileSync('out/live-sim/residents.json', 'utf8'));
assert.ok(seen.state > 3 && paints.length >= 1 && seen.likes >= 1, `événements reçus ${JSON.stringify(seen)}`);
assert.ok(paints.every((p) => p.item.look && p.item.look.tenue.startsWith('#')), 'chaque personnage peint a une apparence');
assert.ok(!reg.residents.some((r) => /c0nnard/.test(r.pseudo)), 'pseudo insultant écarté');
const regie = reg.residents.find((r) => r.pseudo === 'regie_test');
assert.ok(regie && regie.metier === 'pompier' && regie.couleurNom === 'rouge', 'ajout manuel avec métier/couleur');
assert.deepEqual(reg.residents.map((r) => r.n), reg.residents.map((_, i) => i + 1), 'numéros continus');
assert.equal(fs.readFileSync(REAL, 'utf8'), before, 'la simulation ne touche jamais data/residents.json');
console.log(`✓ live : ${reg.residents.length} habitants simulés, ${paints.length} peintures, ${seen.state} mises à jour — registre réel intact`);
process.exit(0);
