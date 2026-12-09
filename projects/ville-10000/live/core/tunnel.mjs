// Lien https pour TikTok LIVE Studio (source « Lien », qui exige https) : tunnel Cloudflare gratuit et sans compte
// (« quick tunnel », adresse https://xxxx.trycloudflare.com, nouvelle à chaque lancement).
//  - cloudflared est cherché dans le dossier du live puis dans le PATH ; sinon téléchargé une fois depuis les versions
//    officielles de Cloudflare (GitHub), après vérification de la place sur le disque ;
//  - le serveur ne sert par le tunnel QUE la scène (régie, santé et commandes refusées : voir server.mjs, isPublic).
import fs from 'node:fs';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';

export const RELEASES = 'https://github.com/cloudflare/cloudflared/releases/latest/download/';
export const ASSETS = {
  'win32-x64': 'cloudflared-windows-amd64.exe', 'win32-arm64': 'cloudflared-windows-amd64.exe', 'win32-ia32': 'cloudflared-windows-386.exe',
  'darwin-x64': 'cloudflared-darwin-amd64.tgz', 'darwin-arm64': 'cloudflared-darwin-arm64.tgz',
  'linux-x64': 'cloudflared-linux-amd64', 'linux-arm64': 'cloudflared-linux-arm64', 'linux-arm': 'cloudflared-linux-arm',
};
export const binName = (platform = process.platform) => (platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
export const URL_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/;

/** cloudflared déjà présent : CLOUDFLARED_BIN, dossier du live, puis PATH. */
export function findCloudflared({dir, platform = process.platform, env = process.env, exists = fs.existsSync, which = whichCmd} = {}) {
  if (env.CLOUDFLARED_BIN && exists(env.CLOUDFLARED_BIN)) return env.CLOUDFLARED_BIN;
  const local = path.join(dir, binName(platform));
  if (exists(local)) return local;
  return which('cloudflared', platform);
}
function whichCmd(cmd, platform = process.platform) {
  try {
    const r = spawnSync(platform === 'win32' ? 'where' : 'which', [cmd], {encoding: 'utf8', timeout: 5000});
    const p = r.status === 0 ? r.stdout.split(/\r?\n/).find(Boolean)?.trim() : null;
    return p || null;
  } catch {return null;}
}

/**
 * Télécharge cloudflared (~40 Mo) dans dir. Vérifie la place, écrit dans un fichier temporaire puis renomme.
 * @returns {Promise<string>} chemin du programme
 */
export async function downloadCloudflared({dir, platform = process.platform, arch = process.arch, fetchImpl = fetch, base = RELEASES,
  statfs = fs.statfsSync, onProgress = () => {}, tar = 'tar'} = {}) {
  const asset = ASSETS[`${platform}-${arch}`];
  if (!asset) throw new Error(`système non pris en charge (${platform}-${arch}) : installe cloudflared toi-même`);
  fs.mkdirSync(dir, {recursive: true});
  try {
    const s = statfs(dir); const free = Number(s.bavail) * Number(s.bsize) / 1e6;
    if (free < 150) throw Object.assign(new Error(`pas assez de place sur le disque (${Math.round(free)} Mo libres, il en faut 150)`), {code: 'ENOSPC'});
  } catch (e) {if (e.code === 'ENOSPC') throw e;}
  const res = await fetchImpl(base + asset, {redirect: 'follow'});
  if (!res.ok) throw new Error(`téléchargement impossible (HTTP ${res.status})`);
  const total = Number(res.headers.get('content-length') || 0);
  const tmp = path.join(dir, `${asset}.part`);
  const out = fs.createWriteStream(tmp);
  let got = 0, lastPct = -1;
  try {
    for await (const chunk of res.body) {
      got += chunk.length;
      if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
      const pct = total ? Math.floor((got / total) * 100) : -1;
      if (pct !== lastPct && pct % 10 === 0) {lastPct = pct; onProgress(pct, got);}
    }
    await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
  } catch (e) {out.destroy(); fs.rmSync(tmp, {force: true}); throw e;}
  const dest = path.join(dir, binName(platform));
  const tropPetit = (n) => new Error(`fichier reçu trop petit (${n} octets) : réseau filtré ?`);
  if (asset.endsWith('.tgz')) {
    const r = spawnSync(tar, ['-xzf', tmp, '-C', dir], {encoding: 'utf8'});
    fs.rmSync(tmp, {force: true});
    if (r.status !== 0) throw new Error(`décompression impossible : ${r.stderr || r.error}`);
    const n = fs.existsSync(dest) ? fs.statSync(dest).size : 0;
    if (n < 1_000_000) {fs.rmSync(dest, {force: true}); throw tropPetit(n);}
  } else {
    if (got < 1_000_000) {fs.rmSync(tmp, {force: true}); throw tropPetit(got);}
    fs.renameSync(tmp, dest);
  }
  if (platform !== 'win32') fs.chmodSync(dest, 0o755);
  return dest;
}

/**
 * Démarre le tunnel ; appelle onUrl(url) dès que Cloudflare a donné l'adresse. Relance seul si cloudflared s'arrête
 * (la NOUVELLE adresse est redonnée à onUrl). stop() arrête tout.
 */
export function startTunnel({bin, port, spawnFn = spawn, onUrl = () => {}, onLog = () => {}, retryMs = 5000, maxRestarts = 20}) {
  let child = null, stopped = false, restarts = 0, timer = null, url = null;
  const run = () => {
    url = null;
    child = spawnFn(bin, ['tunnel', '--url', `http://localhost:${port}`, '--no-autoupdate'], {stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true});
    const read = (buf) => {
      for (const line of String(buf).split(/\r?\n/)) {
        const m = line.match(URL_RE);
        if (m && !url) {url = m[0]; onUrl(url);}
        if (/ERR|error/i.test(line)) onLog(line.trim().slice(0, 200));
      }
    };
    child.stdout?.on('data', read); child.stderr?.on('data', read);
    child.on('error', (e) => onLog(`cloudflared : ${e.message}`));
    child.on('exit', (code) => {
      if (stopped) return;
      if (++restarts > maxRestarts) {onLog('cloudflared s’arrête sans cesse : lien https abandonné (OBS ou capture de fenêtre restent possibles)'); return;}
      onLog(`cloudflared arrêté (code ${code}) : nouveau lien dans ${Math.round(retryMs / 1000)} s`);
      timer = setTimeout(run, retryMs);
    });
  };
  run();
  return {stop() {stopped = true; clearTimeout(timer); try {child?.kill();} catch {}}, get url() {return url;}, get restarts() {return restarts;}};
}

/** Copie dans le presse-papiers (meilleur effort ; renvoie false si impossible). */
export function copyToClipboard(text, {platform = process.platform, spawnSyncFn = spawnSync} = {}) {
  const cmds = platform === 'win32' ? [['clip', []]] : platform === 'darwin' ? [['pbcopy', []]] : [['wl-copy', []], ['xclip', ['-selection', 'clipboard']], ['xsel', ['--clipboard', '--input']]];
  for (const [cmd, args] of cmds) {
    try {const r = spawnSyncFn(cmd, args, {input: text, timeout: 3000, windowsHide: true}); if (r.status === 0) return true;} catch {}
  }
  return false;
}
