// Réglages et clés : lecture tolérante des fichiers tels qu'un utilisateur les écrit vraiment (Bloc-notes de Windows…).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseKeyFile, normalizeTikTok, loadConfig, saveSettings, normalizeSettings, DEFAULTS, KEY_TEMPLATE} from '../core/config.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'reglages-'));
const KEY = 'sk-ant-api03-AbCdEf0123456789_xyz-XYZ';

test('fichier de clés : BOM, CRLF, guillemets, export, « : », commentaires, valeurs d’exemple ignorées', () => {
  const txt = `﻿# commentaire\r\nANTHROPIC_API_KEY = "${KEY}"\r\nexport EULER_API_KEY='euler_123'\r\n\r\nGRAFFEUR_MODEL: claude-opus-5-5   # modèle\r\nAUTRE=sk-ant-...\r\n`;
  assert.deepEqual(parseKeyFile(txt), {ANTHROPIC_API_KEY: KEY, EULER_API_KEY: 'euler_123', GRAFFEUR_MODEL: 'claude-opus-5-5'});
  assert.deepEqual(parseKeyFile(KEY_TEMPLATE), {}, 'le modèle livré ne contient aucune clé');
  assert.deepEqual(parseKeyFile(`${KEY}\n`), {ANTHROPIC_API_KEY: KEY}, 'clé collée seule sur une ligne');
  assert.deepEqual(parseKeyFile('ANTHROPIC_API_KEY=colle-ta-cle-ici'), {});
  assert.deepEqual(parseKeyFile(null), {});
  assert.deepEqual(parseKeyFile('n importe quoi\n= sans nom\n'), {});
});

test('pseudo TikTok : @, adresse complète, refus des caractères interdits', () => {
  assert.equal(normalizeTikTok('@lea_92'), 'lea_92');
  assert.equal(normalizeTikTok('  lea.92 '), 'lea.92');
  assert.equal(normalizeTikTok('https://www.tiktok.com/@lea_92/live?lang=fr'), 'lea_92');
  assert.equal(normalizeTikTok('lea 92'), '');
  assert.equal(normalizeTikTok('<script>'), '');
  assert.equal(normalizeTikTok(undefined), '');
});

test('reglages.json : BOM accepté, valeurs invalides signalées sans planter, palier par défaut', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'reglages.json'), '﻿{"tiktok": "@ma_chaine", "objectif": 50, "palier": 0, "rythme": "turbo", "port": 80}');
  const c = loadConfig({liveDir: d, env: {}});
  assert.equal(c.settings.tiktok, 'ma_chaine');
  assert.equal(c.settings.objectif, 50);
  assert.equal(c.settings.palier, 50, 'palier 0 = même valeur que l’objectif');
  assert.equal(c.settings.rythme, 'auto');
  assert.equal(c.settings.port, DEFAULTS.port);
  assert.equal(c.warnings.length, 2);
  assert.match(c.warnings.join(' '), /rythme/); assert.match(c.warnings.join(' '), /port/);
});

test('reglages.json cassé (virgule en trop) : message avec la ligne, réglages par défaut, aucun plantage', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'reglages.json'), '{\n  "tiktok": "abc",\n  "objectif": 30,\n}\n');
  const c = loadConfig({liveDir: d, env: {}});
  assert.equal(c.settings.objectif, DEFAULTS.objectif);
  assert.match(c.warnings[0], /illisible/);
  assert.match(c.warnings[0], /ligne 4|ligne 3/);
});

test('priorités : arguments > environnement > fichiers ; fichier de clés à double extension trouvé', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'reglages.json'), JSON.stringify({tiktok: 'fichier', objectif: 10, port: 9000}));
  fs.writeFileSync(path.join(d, 'cles.txt.txt'), `ANTHROPIC_API_KEY=${KEY}\nEULER_API_KEY=e1\n`);
  const c = loadConfig({liveDir: d, env: {TIKTOK_USER: 'env_user', EULER_API_KEY: 'e_env'}, argv: ['--user', '@arg_user', '--objectif', '42']});
  assert.equal(c.settings.tiktok, 'arg_user');
  assert.equal(c.settings.objectif, 42);
  assert.equal(c.settings.port, 9000);
  assert.equal(c.env.ANTHROPIC_API_KEY, KEY);
  assert.equal(c.env.EULER_API_KEY, 'e_env', 'la variable d’environnement gagne sur le fichier');
  assert.match(c.warnings.join(' '), /double extension/);
  assert.equal(path.basename(c.sources.cles), 'cles.txt.txt');
});

test('mode test : les fichiers de l’utilisateur (et sa clé) sont ignorés', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'reglages.json'), JSON.stringify({tiktok: 'vrai_compte', objectif: 99}));
  fs.writeFileSync(path.join(d, 'cles.txt'), `ANTHROPIC_API_KEY=${KEY}\n`);
  const c = loadConfig({liveDir: d, env: {ANTHROPIC_API_KEY: ''}, useFiles: false});
  assert.equal(c.settings.tiktok, '');
  assert.equal(c.settings.objectif, DEFAULTS.objectif);
  assert.deepEqual(c.env, {});
});

test('clé mal copiée signalée ; saveSettings garde les autres champs', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'cles.txt'), 'ANTHROPIC_API_KEY=api03-sans-prefixe\n');
  assert.match(loadConfig({liveDir: d, env: {}}).warnings.join(' '), /sk-ant-/);
  saveSettings(d, {objectif: 35});
  saveSettings(d, {tiktok: 'lea_92'});
  const v = JSON.parse(fs.readFileSync(path.join(d, 'reglages.json'), 'utf8'));
  assert.equal(v.objectif, 35); assert.equal(v.tiktok, 'lea_92'); assert.equal(v.rythme, 'auto');
  assert.deepEqual(normalizeSettings({objectif: '25'}).settings.objectif, 25, 'nombre écrit entre guillemets accepté');
});

test('reglages.json d’avant le 01/12 (prioriteAbonne: 0 écrit par le lanceur) : passe à +20 une seule fois ; un 0 choisi ensuite est respecté', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reglages-'));
  const f = path.join(dir, 'reglages.json');
  fs.writeFileSync(f, JSON.stringify({tiktok: 'moncompte', objectif: 30, appel: 'commentaire', prioriteAbonne: 0, rythme: 'auto'}, null, 2));
  const a = loadConfig({liveDir: dir, env: {}});
  assert.equal(a.settings.prioriteAbonne, 20); assert.equal(a.settings.tiktok, 'moncompte'); assert.equal(a.settings.objectif, 30);
  assert.ok(a.warnings.some((w) => /prioriteAbonne.*20/.test(w)), a.warnings.join(' | '));
  const ecrit = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.deepEqual([ecrit.reglagesVersion, ecrit.prioriteAbonne, ecrit.tiktok, ecrit.declencheur], [2, 20, 'moncompte', 'tout']);
  // l'utilisateur remet 0 à la main : plus aucune migration
  fs.writeFileSync(f, JSON.stringify({...ecrit, prioriteAbonne: 0}, null, 2));
  const b = loadConfig({liveDir: dir, env: {}});
  assert.equal(b.settings.prioriteAbonne, 0); assert.ok(!b.warnings.some((w) => /prioriteAbonne/.test(w)));
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).prioriteAbonne, 0);
  fs.rmSync(dir, {recursive: true, force: true});
});
