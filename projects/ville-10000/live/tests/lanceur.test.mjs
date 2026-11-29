// Diagnostic de la machine et lanceur double-clic : vrais processus, vrais ports, vrai essai à blanc.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {runChecks} from '../check.mjs';
import {startServer, ROOT} from './helpers.mjs';

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'diag-'));
const byId = (rs, id) => rs.filter((r) => r.id === id);
const listenForeign = () => new Promise((res) => {const s = net.createServer(); s.listen(0, '127.0.0.1', () => res(s));});

function run(args, {timeout = 60000, env = {}} = {}) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'live/lancer.mjs'), ...args], {cwd: ROOT, env: {...process.env, NO_COLOR: '1', ANTHROPIC_API_KEY: '', ...env}, stdio: ['ignore', 'pipe', 'pipe']});
    let out = '';
    p.stdout.on('data', (d) => {out += d;}); p.stderr.on('data', (d) => {out += d;});
    const t = setTimeout(() => p.kill('SIGKILL'), timeout);
    p.on('exit', (code) => {clearTimeout(t); resolve({code, out});});
  });
}

test('diagnostic complet sur cette machine : aucun point bloquant, essai à blanc réussi, rien laissé derrière', {timeout: 60000}, async () => {
  const before = fs.existsSync(path.join(ROOT, 'out/live-test')) ? fs.readdirSync(path.join(ROOT, 'out/live-test')) : [];
  const rs = await runChecks({configDir: tmpDir(), env: {}, essai: true, reseau: false, port: 0 + 18700 + Math.floor(Math.random() * 90)});
  assert.deepEqual(rs.filter((r) => r.niveau === 'err'), []);
  for (const id of ['modules', 'scene', 'port', 'disque', 'portrait', 'serveur']) assert.equal(byId(rs, id)[0]?.niveau, 'ok', `${id} : ${JSON.stringify(byId(rs, id))}`);
  const node = byId(rs, 'node')[0];
  assert.equal(node.niveau, Number(process.versions.node.split('.')[0]) >= 22 ? 'ok' : 'warn', 'Node 22 : ok ; Node 20 : fonctionne, avec un conseil');
  assert.equal(byId(rs, 'claude')[0].niveau, 'warn', 'sans clé : prévenu, pas bloqué');
  const after = fs.existsSync(path.join(ROOT, 'out/live-test')) ? fs.readdirSync(path.join(ROOT, 'out/live-test')) : [];
  assert.deepEqual(after.filter((d) => d.startsWith('diagnostic-')), before.filter((d) => d.startsWith('diagnostic-')), 'registre d’essai supprimé');
});

test('diagnostic : port pris par un autre programme = bloquant ; live déjà lancé = simple avertissement ; réglages cassés signalés', {timeout: 60000}, async () => {
  const foreign = await listenForeign();
  const cfg = tmpDir();
  fs.writeFileSync(path.join(cfg, 'reglages.json'), '{"objectif": 30,,}');
  fs.writeFileSync(path.join(cfg, 'cles.txt'), 'ANTHROPIC_API_KEY=sk-ant-api03-exemple0123456789\n');
  let rs = await runChecks({configDir: cfg, env: {}, essai: false, port: foreign.address().port});
  assert.equal(byId(rs, 'port')[0].niveau, 'err');
  assert.match(byId(rs, 'port')[0].solution, /reglages\.json/);
  assert.equal(byId(rs, 'reglages')[0].niveau, 'warn');
  assert.equal(byId(rs, 'claude')[0].niveau, 'ok');
  foreign.close();
  const srv = await startServer(['--rythme', 'test']);
  try {
    rs = await runChecks({configDir: tmpDir(), env: {}, essai: false, port: srv.port});
    assert.equal(byId(rs, 'port')[0].niveau, 'warn');
    assert.match(byId(rs, 'port')[0].titre, /tourne déjà/);
  } finally {await srv.stop();}
});

test('diagnostic réseau : clé Claude refusée, TikTok injoignable ou compte en live, tout est expliqué', {timeout: 60000}, async () => {
  // faux serveur Claude qui refuse la clé (401), même format que l'API
  const http = await import('node:http');
  const api = http.createServer((req, res) => {res.writeHead(401, {'content-type': 'application/json'}); res.end(JSON.stringify({type: 'error', error: {type: 'authentication_error', message: 'invalid x-api-key'}}));});
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  const cfg = tmpDir();
  fs.writeFileSync(path.join(cfg, 'reglages.json'), JSON.stringify({tiktok: 'ma_chaine'}));
  try {
    const env = {ANTHROPIC_API_KEY: 'sk-ant-api03-fausse-cle-000000', ANTHROPIC_BASE_URL: `http://127.0.0.1:${api.address().port}`};
    let rs = await runChecks({configDir: cfg, env, essai: false, reseau: true, deps: {isLive: async () => ({ok: false, error: 'ECONNREFUSED'})}});
    assert.equal(byId(rs, 'claude-reseau')[0].niveau, 'err');
    assert.match(byId(rs, 'claude-reseau')[0].titre, /refusée \(401\)/);
    assert.equal(byId(rs, 'tiktok-reseau')[0].niveau, 'warn');
    assert.match(byId(rs, 'tiktok-reseau')[0].solution, /tiktok-live-connector@latest/);
    rs = await runChecks({configDir: cfg, env: {}, essai: false, reseau: true, deps: {isLive: async (u) => ({ok: true, live: u === 'ma_chaine'})}});
    assert.equal(byId(rs, 'tiktok-reseau')[0].niveau, 'ok');
  } finally {api.close();}
});

test('lanceur : répétition démarrée sans aucune question, adresses affichées, arrêt propre', {timeout: 90000}, async () => {
  const port = 18600 + Math.floor(Math.random() * 90);
  const {code, out} = await run(['--mode', 'sim', '--no-open', '--port', String(port), '--duree', '6']);
  assert.equal(code, 0, out);
  assert.match(out, /C'est parti/);
  assert.match(out, new RegExp(`http://localhost:${port}/control`));
  assert.match(out, /Arrêt : registre enregistré/);
  assert.ok(fs.existsSync(path.join(ROOT, 'live/reglages.json')), 'réglages créés au premier lancement');
  assert.ok(fs.existsSync(path.join(ROOT, 'live/cles.txt')) || fs.existsSync(path.join(ROOT, 'live/.env')), 'modèle de fichier de clés créé');
});

test('lanceur : un live tourne déjà sur le port -> ouvre sa régie au lieu d’en lancer un 2e ; sans terminal, pas de blocage', {timeout: 90000}, async () => {
  const srv = await startServer(['--rythme', 'test']);
  try {
    const r = await run(['--mode', 'sim', '--no-open', '--port', String(srv.port)]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Un live tourne déjà/);
    assert.equal((await srv.health()).ok, true);
  } finally {await srv.stop()}
  const q = await run(['--no-open', '--port', String(srv.port)]); // pas de --mode, pas de clavier : quitte proprement
  assert.equal(q.code, 0, q.out);
  assert.match(q.out, /que veux-tu faire/i);
  assert.match(q.out, /6.*La Tour : répétition/, 'le jeu de la tour est dans le menu');
});

test('lanceur : le serveur plante en plein live -> redémarré automatiquement, la répétition continue', {timeout: 90000}, async () => {
  const port = 18500 + Math.floor(Math.random() * 90);
  const p = spawn(process.execPath, [path.join(ROOT, 'live/lancer.mjs'), '--mode', 'sim', '--no-open', '--port', String(port), '--duree', '20'],
    {cwd: ROOT, env: {...process.env, NO_COLOR: '1', ANTHROPIC_API_KEY: ''}, stdio: ['ignore', 'pipe', 'pipe']});
  let out = ''; p.stdout.on('data', (d) => {out += d;}); p.stderr.on('data', (d) => {out += d;});
  const health = () => fetch(`http://127.0.0.1:${port}/health`).then((r) => r.json()).catch(() => null);
  const until = async (fn, ms) => {const t0 = Date.now(); while (Date.now() - t0 < ms) {const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 200));} return null;};
  const h1 = await until(health, 20000);
  assert.ok(h1, out);
  process.kill(h1.pid, 'SIGKILL');                          // plantage brutal du serveur
  const h2 = await until(async () => {const h = await health(); return h && h.pid !== h1.pid ? h : null;}, 20000);
  assert.ok(h2, `serveur redémarré :\n${out}`);
  assert.match(out, /redémarrage dans 2 s/);
  const code = await new Promise((r) => p.on('exit', r));
  assert.equal(code, 0);
});

test('lanceur : le jeu « La Tour des 10 000 » se lance depuis le terminal (--scene tour) et ne touche jamais data/tour.json en répétition', {timeout: 60000}, async () => {
  const avant = fs.existsSync(path.join(ROOT, 'data/tour.json')) ? fs.readFileSync(path.join(ROOT, 'data/tour.json')) : null;
  const port = 18600 + Math.floor(Math.random() * 90);
  const {code, out} = await run(['--mode', 'sim', '--scene', 'tour', '--no-open', '--port', String(port), '--duree', '8']);
  assert.equal(code, 0, out);
  assert.match(out, /La Tour des 10 000/);
  assert.match(out, /🧱 brique n°1/);
  const apres = fs.existsSync(path.join(ROOT, 'data/tour.json')) ? fs.readFileSync(path.join(ROOT, 'data/tour.json')) : null;
  assert.deepEqual(apres, avant, 'la vraie tour est intacte');
  for (const f of ['LANCER-LA-TOUR.bat', 'LANCER-LA-TOUR.command']) assert.match(fs.readFileSync(path.join(ROOT, f), 'utf8'), /--scene tour/, f);
});
