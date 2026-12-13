// Fenêtre de capture 9:16 : la scène dans une fenêtre d'application Chrome/Edge (sans onglets ni barre d'adresse),
// qui se règle seule au plus grand format vertical qui tient à l'écran. Idéale pour « Capture de fenêtre » dans
// TikTok LIVE Studio / OBS, ou pour un enregistrement d'écran.
//  * profil dédié (out/fenetre-capture) : taille et position mémorisées, aucune extension, n'interfère pas avec ton Chrome ;
//  * le son démarre sans clic ; le rendu ne ralentit pas quand la fenêtre est cachée derrière une autre.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

export function browserCandidates(platform = process.platform, env = process.env) {
  if (platform === 'win32') {
    const pf = env.ProgramFiles ?? 'C:\\Program Files', pf86 = env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', local = env.LOCALAPPDATA ?? '';
    return [
      path.win32.join(pf, 'Google\\Chrome\\Application\\chrome.exe'), path.win32.join(pf86, 'Google\\Chrome\\Application\\chrome.exe'),
      ...(local ? [path.win32.join(local, 'Google\\Chrome\\Application\\chrome.exe')] : []),
      path.win32.join(pf86, 'Microsoft\\Edge\\Application\\msedge.exe'), path.win32.join(pf, 'Microsoft\\Edge\\Application\\msedge.exe'),
      path.win32.join(pf, 'BraveSoftware\\Brave-Browser\\Application\\brave.exe'),
    ];
  }
  if (platform === 'darwin') {
    const apps = ['Google Chrome', 'Microsoft Edge', 'Brave Browser', 'Chromium'];
    return [...apps.map((a) => `/Applications/${a}.app/Contents/MacOS/${a}`), ...(env.HOME ? apps.map((a) => `${env.HOME}/Applications/${a}.app/Contents/MacOS/${a}`) : [])];
  }
  const dirs = (env.PATH ?? '').split(':').filter(Boolean);
  return ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].flatMap((b) => dirs.map((d) => path.join(d, b)));
}

export function captureArgs(url, profileDir, {width = 540, height = 960} = {}) {
  return [
    `--app=${url}`, `--user-data-dir=${profileDir}`, `--window-size=${width},${height}`,
    '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required',        // son sans clic
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',          // la scène continue d'être dessinée même cachée
  ];
}

/** @returns {{cmd: string, args: string[]} | null} null : aucun navigateur compatible trouvé */
export function captureCommand({url, profileDir, platform = process.platform, env = process.env, exists = fs.existsSync, chromePath = env.FENETRE_NAVIGATEUR}) {
  const cmd = [chromePath, ...browserCandidates(platform, env)].find((p) => p && exists(p));
  return cmd ? {cmd, args: captureArgs(url, profileDir)} : null;
}

/** Ouvre la fenêtre de capture ; repli : l'adresse dans le navigateur par défaut (fallback). Ne lève jamais. */
export function openCaptureWindow(url, {profileDir, fallback = () => {}, spawnFn = spawn} = {}) {
  fs.mkdirSync(profileDir, {recursive: true});
  const c = captureCommand({url, profileDir});
  if (!c) {fallback(url); return {ok: false, reason: 'aucun Chrome / Edge trouvé'};}
  try {
    const p = spawnFn(c.cmd, c.args, {detached: true, stdio: 'ignore', windowsHide: false});
    p.on?.('error', () => fallback(url));
    p.unref?.();
    return {ok: true, cmd: c.cmd};
  } catch {fallback(url); return {ok: false, reason: 'lancement impossible'};}
}
