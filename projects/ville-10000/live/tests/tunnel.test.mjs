// Lien https pour LIVE Studio : un FAUX cloudflared imite le vrai (aucun tunnel réel n'est ouvert depuis les tests).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn, spawnSync} from 'node:child_process';
import {findCloudflared, downloadCloudflared, startTunnel, copyToClipboard, ASSETS, URL_RE} from '../core/tunnel.mjs';
import {startServer, ROOT, sleep, waitFor} from './helpers.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tunnel é '));
const unix = process.platform !== 'win32';
/** Faux cloudflared : écrit la bannière de Cloudflare avec une adresse trycloudflare, puis attend (ou s'arrête). */
function fauxCloudflared(dir, {exitAfter = 0} = {}) {
  const f = path.join(dir, 'faux-cloudflared');
  fs.writeFileSync(f, `#!${process.execPath}
const id = process.pid.toString(36);
setTimeout(() => process.stderr.write('INF Requesting new quick Tunnel on trycloudflare.com...\\n+------------------+\\n|  https://essai-' + id + '.trycloudflare.com  |\\n+------------------+\\n'), 150);
${exitAfter ? `setTimeout(() => process.exit(1), ${exitAfter});` : ''}
setInterval(() => {}, 1000);
`);
  fs.chmodSync(f, 0o755);
  return f;
}
const fakeFetch = (bytes, {status = 200} = {}) => async () => new Response(status === 200 ? bytes : 'non', {status, headers: {'content-length': String(status === 200 ? bytes.length : 3)}});

test('trouver cloudflared : variable CLOUDFLARED_BIN, dossier du live, puis PATH', () => {
  const d = tmp();
  assert.equal(findCloudflared({dir: d, env: {CLOUDFLARED_BIN: '/x/cf'}, exists: (p) => p === '/x/cf', which: () => null}), '/x/cf');
  fs.writeFileSync(path.join(d, 'cloudflared.exe'), 'x');
  assert.equal(findCloudflared({dir: d, platform: 'win32', env: {}, which: () => null}), path.join(d, 'cloudflared.exe'));
  assert.equal(findCloudflared({dir: tmp(), platform: 'linux', env: {}, which: () => '/usr/local/bin/cloudflared'}), '/usr/local/bin/cloudflared');
  assert.equal(findCloudflared({dir: tmp(), platform: 'linux', env: {}, which: () => null}), null);
  for (const k of ['win32-x64', 'darwin-arm64', 'darwin-x64', 'linux-x64']) assert.ok(ASSETS[k], k);
});

test('téléchargement : Windows (exe), Mac (archive .tgz décompressée), place insuffisante, erreur HTTP, fichier tronqué', {skip: !unix && 'tar requis'}, async () => {
  const gros = Buffer.alloc(2_000_000, 7);
  let d = tmp();
  const exe = await downloadCloudflared({dir: d, platform: 'win32', arch: 'x64', fetchImpl: fakeFetch(gros), statfs: () => ({bavail: 1e9, bsize: 1})});
  assert.equal(path.basename(exe), 'cloudflared.exe'); assert.equal(fs.statSync(exe).size, gros.length);
  assert.deepEqual(fs.readdirSync(d).filter((f) => f.endsWith('.part')), [], 'pas de fichier temporaire laissé');
  // Mac : vraie archive tgz contenant « cloudflared »
  const src = tmp(); fs.writeFileSync(path.join(src, 'cloudflared'), gros);
  const tgz = path.join(src, 'cf.tgz'); assert.equal(spawnSync('tar', ['-czf', tgz, '-C', src, 'cloudflared']).status, 0);
  d = tmp();
  const mac = await downloadCloudflared({dir: d, platform: 'darwin', arch: 'arm64', fetchImpl: fakeFetch(fs.readFileSync(tgz)), statfs: () => ({bavail: 1e9, bsize: 1})});
  assert.equal(fs.statSync(mac).size, gros.length); assert.ok(fs.statSync(mac).mode & 0o100, 'exécutable');
  await assert.rejects(downloadCloudflared({dir: tmp(), platform: 'linux', arch: 'x64', fetchImpl: fakeFetch(gros), statfs: () => ({bavail: 50e6, bsize: 1})}), /pas assez de place/);
  await assert.rejects(downloadCloudflared({dir: tmp(), platform: 'linux', arch: 'x64', fetchImpl: fakeFetch(gros, {status: 404}), statfs: () => ({bavail: 1e9, bsize: 1})}), /HTTP 404/);
  await assert.rejects(downloadCloudflared({dir: tmp(), platform: 'linux', arch: 'x64', fetchImpl: fakeFetch(Buffer.from('<html>proxy</html>')), statfs: () => ({bavail: 1e9, bsize: 1})}), /trop petit/);
  await assert.rejects(downloadCloudflared({dir: tmp(), platform: 'sunos', arch: 'x64'}), /non pris en charge/);
});

test('tunnel : l’adresse https est lue dans la sortie de cloudflared, relance seule si cloudflared s’arrête, stop() arrête tout', {skip: !unix && 'faux binaire unix'}, async () => {
  const bin = fauxCloudflared(tmp(), {exitAfter: 900});
  const urls = [], logs = [];
  const t = startTunnel({bin, port: 8787, retryMs: 200, onUrl: (u) => urls.push(u), onLog: (l) => logs.push(l)});
  await waitFor(() => urls.length >= 2, {timeout: 10000, what: 'deux liens (relance)'});
  assert.ok(urls.every((u) => URL_RE.test(u)));
  assert.notEqual(urls[0], urls[1], 'nouveau lien après relance');
  assert.ok(logs.some((l) => /nouveau lien/.test(l)));
  t.stop();
  const n = urls.length; await sleep(1500);
  assert.equal(urls.length, n, 'plus rien après stop()');
});

test('presse-papiers : Windows clip, Mac pbcopy, Linux wl-copy/xclip ; échec silencieux', () => {
  const calls = [];
  const ok = (cmd) => (c, a, o) => {calls.push([c, o.input]); return {status: c === cmd ? 0 : 1};};
  assert.equal(copyToClipboard('https://a.trycloudflare.com', {platform: 'win32', spawnSyncFn: ok('clip')}), true);
  assert.equal(copyToClipboard('x', {platform: 'darwin', spawnSyncFn: ok('pbcopy')}), true);
  assert.equal(copyToClipboard('x', {platform: 'linux', spawnSyncFn: ok('xclip')}), true);
  assert.equal(copyToClipboard('x', {platform: 'linux', spawnSyncFn: () => {throw new Error('absent');}}), false);
  assert.deepEqual(calls[0], ['clip', 'https://a.trycloudflare.com']);
});

test('lanceur --lien : le lien https s’affiche, part dans la régie (avec la clé) et jamais vers la scène publique', {timeout: 90000, skip: !unix && 'faux binaire unix'}, async () => {
  const bin = fauxCloudflared(tmp());
  const port = 18400 + Math.floor(Math.random() * 90);
  const p = spawn(process.execPath, [path.join(ROOT, 'live/lancer.mjs'), '--mode', 'sim', '--lien', '--no-open', '--port', String(port), '--duree', '12'],
    {cwd: ROOT, env: {...process.env, NO_COLOR: '1', ANTHROPIC_API_KEY: '', CLOUDFLARED_BIN: bin}, stdio: ['ignore', 'pipe', 'pipe']});
  let out = ''; p.stdout.on('data', (d) => {out += d;}); p.stderr.on('data', (d) => {out += d;});
  await waitFor(() => /LIEN POUR TIKTOK LIVE STUDIO : https:\/\/essai-[a-z0-9]+\.trycloudflare\.com/.test(out), {timeout: 30000, what: 'lien affiché'});
  const url = out.match(/https:\/\/essai-[a-z0-9]+\.trycloudflare\.com/)[0];
  const cle = out.match(/control\?cle=([\w-]+)/)[1];
  // la régie (avec la clé) reçoit le lien ; une connexion sans clé ne reçoit pas le journal
  const {default: WebSocket} = await import('ws');
  const recv = (q) => new Promise((res) => {const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${q}`); const got = []; ws.on('message', (b) => got.push(JSON.parse(String(b)))); setTimeout(() => {ws.close(); res(got);}, 2500);});
  const [regie, scene] = await Promise.all([recv(`?cle=${cle}`), recv('')]);
  assert.ok(regie.some((m) => m.type === 'log' && m.lien === url), 'lien dans la régie');
  assert.ok(!scene.some((m) => m.type === 'log'), 'la scène (publique par le tunnel) ne reçoit ni journal ni lien');
  // une requête arrivée par le nom public du tunnel : scène oui, régie non
  const get = (pth) => new Promise((res) => http.get({host: '127.0.0.1', port, path: pth, headers: {host: new URL(url).host}}, (r) => {r.resume(); res(r.statusCode);}));
  assert.equal(await get('/control'), 403); assert.equal(await get('/health'), 403); assert.equal(await get('/'), 200);
  const code = await new Promise((r) => p.on('exit', r));
  assert.equal(code, 0, out);
});
