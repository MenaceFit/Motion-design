// Fenêtre de capture : choix du navigateur et arguments, par système (aucun navigateur lancé ici).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captureCommand, browserCandidates, captureArgs, openCaptureWindow} from '../core/fenetre.mjs';
import os from 'node:os';
import path from 'node:path';

const only = (...paths) => (p) => paths.includes(p);

test('Windows : Chrome si installé, sinon Edge (toujours présent sur Windows 10/11)', () => {
  const env = {ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'C:\\Users\\moi\\AppData\\Local'};
  const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const chromeLocal = 'C:\\Users\\moi\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe';
  assert.equal(captureCommand({url: 'u', profileDir: 'p', platform: 'win32', env, exists: only(edge)}).cmd, edge);
  assert.equal(captureCommand({url: 'u', profileDir: 'p', platform: 'win32', env, exists: only(edge, chromeLocal)}).cmd, chromeLocal);
  assert.equal(captureCommand({url: 'u', profileDir: 'p', platform: 'win32', env, exists: () => false}), null);
});

test('Mac et Linux : applications et commandes connues ; navigateur imposé par FENETRE_NAVIGATEUR', () => {
  assert.ok(browserCandidates('darwin', {HOME: '/Users/moi'}).includes('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'));
  assert.ok(browserCandidates('darwin', {}).includes('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'));
  assert.equal(captureCommand({url: 'u', profileDir: 'p', platform: 'linux', env: {PATH: '/usr/bin:/snap/bin'}, exists: only('/snap/bin/chromium')}).cmd, '/snap/bin/chromium');
  assert.equal(captureCommand({url: 'u', profileDir: 'p', platform: 'linux', env: {PATH: ''}, exists: only('/opt/x/chrome'), chromePath: '/opt/x/chrome'}).cmd, '/opt/x/chrome');
});

test('arguments : fenêtre d’application, profil dédié, son sans clic, pas de mise en veille quand la fenêtre est cachée', () => {
  const a = captureArgs('http://localhost:8787/?fenetre', 'C:\\Mes Vidéos é\\profil');
  assert.ok(a.includes('--app=http://localhost:8787/?fenetre'));
  assert.ok(a.includes('--user-data-dir=C:\\Mes Vidéos é\\profil'), 'chemin avec espaces/accents passé tel quel (pas de shell)');
  for (const f of ['--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--no-first-run']) assert.ok(a.includes(f), f);
});

test('aucun navigateur compatible : repli sur le navigateur par défaut, sans erreur', () => {
  let opened = null;
  const r = openCaptureWindow('http://localhost:8787/?fenetre', {profileDir: path.join(os.tmpdir(), `fen-${process.pid}`), fallback: (u) => {opened = u;},
    spawnFn: () => {throw new Error('ne doit pas être appelé');}});
  assert.equal(r.ok, false);                       // pas de navigateur, ou lancement impossible
  assert.equal(opened, 'http://localhost:8787/?fenetre', 'la scène s’ouvre quand même (navigateur par défaut)');
});
