// Installation chez l'utilisateur : place sur le disque, installation légère (live seul), lanceurs.
// Né d'un vrai incident : « ENOSPC: no space left on device » pendant npm ci sous Windows, et le lanceur .bat qui
// continuait quand même (npm renvoie un code NÉGATIF, -4055, que « if errorlevel 1 » ne voit pas).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {diskCheck, NEEDED_MB} from '../preinstall.mjs';
import {ROOT} from './helpers.mjs';

const fakeStat = (mb) => () => ({bavail: Math.round((mb * 1e6) / 4096), bsize: 4096});

test('place sur le disque : assez / trop peu (message clair, lecteur Windows) / mesure impossible', () => {
  assert.equal(diskCheck('E:\\Téléchargement\\La-Ville-des-10000 (1)\\La-Ville-des-10000', {statfs: fakeStat(900)}).ok, true);
  const r = diskCheck('E:\\Téléchargement\\La-Ville-des-10000 (1)\\La-Ville-des-10000', {statfs: fakeStat(120)});
  assert.equal(r.ok, false); assert.equal(r.drive, 'E:'); assert.equal(r.freeMb, 120);
  assert.match(r.message, /E: est presque plein : 120 Mo libres, il en faut au moins 250/);
  assert.match(r.message, /Corbeille/); assert.match(r.message, /\(1\)/);
  assert.deepEqual(diskCheck('/x', {statfs: () => {throw new Error('ENOSYS');}}), {ok: true, freeMb: null, drive: '/', message: 'Espace libre sur / : inconnu'});
  assert.equal(NEEDED_MB, 250);
});

test('installation légère : le live n’a besoin que de 5 modules, tout le reste (vidéos, scène, tests) est à part', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['@anthropic-ai/sdk', 'sharp', 'tiktok-live-connector', 'ws', 'zod']);
  // tout ce que le code du live importe est bien installé par « npm ci --omit=dev »
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8')).packages;
  const files = ['live/server.mjs', 'live/lancer.mjs', 'live/check.mjs', 'live/preinstall.mjs',
    ...['live/core', 'live/sources', 'shared'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.mjs')).map((f) => `${d}/${f}`))];
  const bare = new Set();
  for (const f of files) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of src.matchAll(/(?:from\s+|import\()\s*'([^'.][^']*)'/g)) if (!m[1].startsWith('node:')) bare.add(m[1].startsWith('@') ? m[1].split('/').slice(0, 2).join('/') : m[1].split('/')[0]);
  }
  bare.delete('vite'); // seulement pour reconstruire la scène (livrée construite), import facultatif
  for (const b of bare) {
    const e = lock[`node_modules/${b}`];
    assert.ok(e && !e.dev, `${b} : importé par le live mais pas installé en mode léger`);
  }
  // binaires de sharp pour Windows et Mac présents dans le verrou, hors « dev »
  for (const b of ['@img/sharp-win32-x64', '@img/sharp-darwin-arm64', '@img/sharp-darwin-x64']) assert.ok(lock[`node_modules/${b}`] && !lock[`node_modules/${b}`].dev, b);
});

test('lanceur Windows (.bat) : fins de ligne Windows, codes d’erreur négatifs détectés, installation légère dans le dossier', () => {
  const bat = fs.readFileSync(path.join(ROOT, 'LANCER-LE-LIVE.bat'), 'latin1');
  assert.ok(!/[^\r]\n/.test(bat) && bat.includes('\r\n'), 'CRLF partout');
  assert.ok(/^[\x00-\x7f]*$/.test(bat), 'ASCII seulement (page de code de la console)');
  const code = bat.split('\r\n').filter((l) => !/^\s*rem\b/i.test(l)).join('\r\n'); // hors commentaires
  assert.ok(!/if\s+errorlevel\s+1/i.test(code), '« if errorlevel 1 » ne voit pas -4055 : interdit');
  const lines = bat.split('\r\n');
  const npm = lines.findIndex((l) => /^call npm ci /.test(l));
  assert.ok(npm > 0, 'call npm (sans call, le .bat s’arrête après npm)');
  assert.match(lines[npm], /--omit=dev/); assert.match(lines[npm], /--cache "%~dp0\.npm-cache"/);
  assert.match(lines[npm + 1], /^if %errorlevel% neq 0 goto (echec|reessai)$/);
  assert.ok(lines.slice(npm - 2, npm).some((l) => /preinstall\.mjs" --nettoyer/.test(l)), 'ancien node_modules supprimé AVANT npm ci');
  const avant = lines.slice(0, lines.findIndex((l) => l === ':installer'));
  assert.ok(avant.some((l) => /preinstall\.mjs" --etat/.test(l)), 'TOUS les modules vérifiés avant de lancer (pas seulement sharp et tiktok)');
  assert.equal(lines.filter((l) => /^call npm ci /.test(l)).length, 2, 'un deuxième essai après nettoyage complet');
  assert.ok(lines.slice(0, npm).some((l) => /node "live\\preinstall\.mjs"/.test(l)), 'place vérifiée AVANT de télécharger');
  assert.ok(!lines.some((l) => /\($/.test(l.trim()) || /^\)/.test(l.trim())), 'pas de bloc entre parenthèses (pièges de cmd)');
  for (const m of bat.matchAll(/goto\s+(\w+)/gi)) assert.ok(new RegExp(`^:${m[1]}\\b`, 'mi').test(bat), `étiquette :${m[1]} présente`);
  assert.match(bat, /findstr \/c:"ENOSPC"/);
});

function shCopy() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lanceur sh é '));
  fs.mkdirSync(path.join(d, 'live'));
  fs.copyFileSync(path.join(ROOT, 'lancer-le-live.sh'), path.join(d, 'lancer-le-live.sh'));
  fs.copyFileSync(path.join(ROOT, 'live/preinstall.mjs'), path.join(d, 'live/preinstall.mjs'));
  const bin = path.join(d, 'faux-bin'); fs.mkdirSync(bin);
  return {d, bin};
}
const fakeNpm = (bin, body) => {fs.writeFileSync(path.join(bin, 'npm'), `#!/usr/bin/env bash\n${body}\n`); fs.chmodSync(path.join(bin, 'npm'), 0o755);};
const runSh = ({d, bin}) => spawnSync('bash', [path.join(d, 'lancer-le-live.sh')], {encoding: 'utf8', input: '', env: {...process.env, PATH: `${bin}:${process.env.PATH}`}});

test('lanceur Mac/Linux : disque plein pendant npm -> message clair, fichiers à moitié installés supprimés, arrêt', {skip: process.platform === 'win32'}, () => {
  const c = shCopy();
  fakeNpm(c.bin, 'mkdir -p node_modules/sharp .npm-cache; echo "npm error code ENOSPC" >&2; echo "npm error nospc ENOSPC: no space left on device, write" >&2; exit 228');
  const r = runSh(c);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /disque s'est rempli pendant l'installation/);
  assert.ok(!fs.existsSync(path.join(c.d, 'node_modules')) && !fs.existsSync(path.join(c.d, '.npm-cache')), 'nettoyé');
  assert.doesNotMatch(r.stdout, /PEINTRE DE LONDRES/, 'ne lance pas le live sur une installation cassée');
});

test('lanceur Mac/Linux : autre échec de npm (internet coupé) -> journal affiché, arrêt ; npm « réussi » mais incomplet -> arrêt', {skip: process.platform === 'win32'}, () => {
  let c = shCopy();
  fakeNpm(c.bin, 'echo "npm error code ECONNRESET" >&2; exit 1');
  let r = runSh(c);
  assert.equal(r.status, 1); assert.match(r.stdout, /ECONNRESET/); assert.match(r.stdout, /connexion internet/);
  c = shCopy();
  fakeNpm(c.bin, 'mkdir -p node_modules/sharp && echo "{}" > node_modules/sharp/package.json; exit 0'); // tiktok-live-connector manquant
  r = runSh(c);
  assert.equal(r.status, 1); assert.match(r.stdout, /L'installation a échoué/);
});

test('diagnostic : disque presque plein signalé (bloquant sous 100 Mo, avertissement sous 250 Mo)', async () => {
  const {runChecks} = await import('../check.mjs');
  const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'diag-place-'));
  const place = async (mb) => (await runChecks({configDir: cfg, env: {}, essai: false, port: 18999, deps: {statfs: fakeStat(mb)}})).find((r) => r.id === 'place');
  assert.equal((await place(40)).niveau, 'err');
  assert.equal((await place(180)).niveau, 'warn');
  assert.equal((await place(5000)).niveau, 'ok');
});

test('modules : détection d’un node_modules incomplet, d’une ancienne version ou d’un autre ordinateur ; nettoyage', async () => {
  const {modulesCheck, nettoyer} = await import('../preinstall.mjs');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'modules é '));
  const w = (f, o) => {fs.mkdirSync(path.dirname(path.join(d, f)), {recursive: true}); fs.writeFileSync(path.join(d, f), JSON.stringify(o));};
  w('package.json', {dependencies: {'@anthropic-ai/sdk': '^1', sharp: '^0.34', ws: '^8'}});
  w('package-lock.json', {packages: {'node_modules/@anthropic-ai/sdk': {version: '1.2.0'}, 'node_modules/sharp': {version: '0.34.1'}, 'node_modules/ws': {version: '8.18.0'}}});
  assert.equal(modulesCheck(d).ok, false, 'rien d’installé');
  w('node_modules/sharp/package.json', {version: '0.34.1'}); w('node_modules/ws/package.json', {version: '8.18.0'});
  assert.deepEqual(modulesCheck(d).problemes, ['@anthropic-ai/sdk manquant'], 'le cas réel signalé (zip mis à jour par-dessus un ancien dossier)');
  w('node_modules/@anthropic-ai/sdk/package.json', {version: '1.0.0'});
  assert.deepEqual(modulesCheck(d).problemes, ['@anthropic-ai/sdk 1.0.0 au lieu de 1.2.0'], 'ancienne version');
  w('node_modules/@anthropic-ai/sdk/package.json', {version: '1.2.0'});
  assert.equal(modulesCheck(d).ok, true);
  const autre = process.platform === 'win32' ? 'sharp-darwin-arm64' : 'sharp-win32-x64';
  fs.mkdirSync(path.join(d, 'node_modules/@img', autre), {recursive: true});
  assert.match(modulesCheck(d).problemes[0], /autre ordinateur/, 'node_modules copié d’un autre système');
  fs.mkdirSync(path.join(d, '.npm-cache'));
  assert.equal(nettoyer(d), true);
  assert.ok(!fs.existsSync(path.join(d, 'node_modules')) && !fs.existsSync(path.join(d, '.npm-cache')));
  assert.equal(modulesCheck(ROOT).ok, true, 'l’installation de ce dossier est complète');
});
