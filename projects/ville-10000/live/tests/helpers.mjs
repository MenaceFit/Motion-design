// Outils communs aux tests du live.
import {fork} from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import WebSocket from 'ws';
import {Registry} from '../core/registry.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const FIX = path.join(ROOT, 'live/tests/fixtures');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function waitFor(fn, {timeout = 10000, every = 50, what = 'condition'} = {}) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > timeout) throw new Error(`délai dépassé (${timeout} ms) en attendant : ${what}`);
    await sleep(every);
  }
}

let nextPort = 18800 + Math.floor(Math.random() * 500);
/** Lance le serveur du live dans un processus séparé ; renvoie {port, url, proc, logs, stop()}. */
export async function startServer(args = [], opts = {}) {
  // port déjà pris par un autre programme de la machine : on réessaie sur le suivant (2 fois au plus)
  for (let essai = 0; ; essai++) {
    try {return await startServerUneFois(args, opts);}
    catch (e) {if (essai >= 2 || !/déjà utilisé/.test(String(e?.message))) throw e;}
  }
}
async function startServerUneFois(args = [], {env = {}, registry} = {}) {
  const port = nextPort++;
  const reg = registry ?? path.join(ROOT, `out/live-test/run-${process.pid}-${port}/residents.json`);
  const proc = fork(path.join(ROOT, 'live/server.mjs'), ['--test-mode', '--port', String(port), '--registry', path.relative(ROOT, reg), '--cle', TEST_CLE, ...args],
    {cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: {...process.env, ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ...env}});
  const logs = [];
  proc.stdout.on('data', (d) => logs.push(...String(d).split('\n').filter(Boolean)));
  proc.stderr.on('data', (d) => logs.push(...String(d).split('\n').filter(Boolean).map((l) => `ERR ${l}`)));
  await new Promise((res, rej) => {
    proc.on('message', (m) => m?.ready && res());
    proc.on('exit', (c) => rej(new Error(`serveur arrêté (code ${c}) :\n${logs.join('\n')}`)));
  });
  const url = `http://127.0.0.1:${port}`;
  return {
    port, url, proc, logs, registry: reg,
    async stop(signal = 'SIGTERM') {if (proc.exitCode === null) {proc.kill(signal); await new Promise((r) => proc.once('exit', r));}},
    health: () => fetch(`${url}/health`).then((r) => r.json()),
    frame: (bin) => fetch(`${url}/test/frame`, {method: 'POST', body: bin}).then((r) => r.json()),
    readRegistry: () => Registry.load(reg),
    flush: () => fetch(`${url}/test/flush`).then((r) => r.json()),
  };
}

/** Client WebSocket qui mémorise tous les messages. Par défaut avec la clé de régie des tests (cle: null : sans clé). */
export const TEST_CLE = 'cle-de-test-0123';
export async function wsClient(url, {cle = TEST_CLE, headers} = {}) {
  const ws = new WebSocket(url.replace('http', 'ws') + '/ws' + (cle ? `?cle=${encodeURIComponent(cle)}` : ''), headers ? {headers} : undefined);
  const msgs = [];
  ws.on('message', (b) => msgs.push(JSON.parse(String(b))));
  await new Promise((r, j) => {ws.on('open', r); ws.on('error', j);});
  return {
    ws, msgs,
    of: (type) => msgs.filter((m) => m.type === type),
    last: (type) => [...msgs].reverse().find((m) => m.type === type),
    send: (o) => ws.send(JSON.stringify(o)),
    close: () => ws.close(),
  };
}

/** Faux CDN de photos de profil, avec les pannes réelles possibles. */
export async function startAvatarServer() {
  const big = await sharp({create: {width: 6000, height: 6000, channels: 3, background: '#3a7be0'}}).jpeg({quality: 60}).toBuffer();
  const tiny = await sharp({create: {width: 8, height: 8, channels: 3, background: '#e0493a'}}).png().toBuffer();
  const gray = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#e5e5e5"/>
    <circle cx="100" cy="80" r="40" fill="#bdbdbd"/><ellipse cx="100" cy="190" rx="70" ry="60" fill="#bdbdbd"/></svg>`)).png().toBuffer();
  const transparent = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><circle cx="150" cy="150" r="120" fill="#8e5cd6"/>
    <circle cx="120" cy="130" r="15" fill="#fff"/><circle cx="180" cy="130" r="15" fill="#fff"/></svg>`)).png().toBuffer();
  const gif = await sharp(fs.readFileSync(path.join(FIX, 'selfie.jpg'))).gif().toBuffer();
  const hits = new Map();
  const srv = http.createServer(async (req, res) => {
    const p = req.url.split('?')[0];
    hits.set(p, (hits.get(p) ?? 0) + 1);
    const img = (buf, type = 'image/jpeg') => {res.writeHead(200, {'content-type': type, 'content-length': buf.length}); res.end(buf);};
    if (p.startsWith('/ok/')) {const f = path.join(FIX, path.basename(p)); if (fs.existsSync(f)) return img(fs.readFileSync(f), 'image/' + path.extname(f).slice(1).replace('jpg', 'jpeg'));}
    if (p === '/404') {res.writeHead(404); return res.end('non');}
    if (p === '/500') {res.writeHead(500); return res.end('panne');}
    if (p === '/slow') {await new Promise((r) => setTimeout(r, 15000)); return img(tiny, 'image/png');}
    if (p === '/huge') return img(big);
    if (p === '/hugeheader') {res.writeHead(200, {'content-type': 'image/jpeg', 'content-length': 50_000_000}); return res.end();}
    if (p === '/stream-bomb') { // pas de content-length, flux sans fin
      res.writeHead(200, {'content-type': 'image/jpeg'});
      const chunk = Buffer.alloc(256 * 1024, 7); let sent = 0;
      const push = () => {if (res.destroyed || sent > 64 * 1024 * 1024) return res.end(); sent += chunk.length; res.write(chunk, push);};
      return push();
    }
    if (p === '/corrupt') return img(Buffer.concat([fs.readFileSync(path.join(FIX, 'selfie.jpg')).subarray(0, 2000), Buffer.alloc(500, 0)]));
    if (p === '/garbage') return img(zlib.gzipSync(Buffer.from('ceci n est pas une image')));
    if (p === '/html') {res.writeHead(200, {'content-type': 'text/html'}); return res.end('<html>login</html>');}
    if (p === '/tiny') return img(tiny, 'image/png');
    if (p === '/gray') return img(gray, 'image/png');
    if (p === '/transparent') return img(transparent, 'image/png');
    if (p === '/gif') return img(gif, 'image/gif');
    if (p === '/redirect') {res.writeHead(302, {location: '/ok/selfie.jpg'}); return res.end();}
    res.writeHead(404); res.end();
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  return {base, hits, url: (p) => `${base}${p}`, close: () => new Promise((r) => {srv.closeAllConnections?.(); srv.close(r);})};
}
