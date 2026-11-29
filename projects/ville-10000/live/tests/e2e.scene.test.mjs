// Bout en bout dans un vrai navigateur (Chromium + WebGL logiciel) : scène, régie, serveur, trames TikTok rejouées.
// La scène expose window.__live (lecture seule) : phase, progression, textures, sons, fps.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
import {startServer, startAvatarServer, waitFor, sleep, ROOT} from './helpers.mjs';
import * as F from './tiktok-frames.mjs';

const SHOTS = path.join(ROOT, 'stills/live-e2e'); fs.mkdirSync(SHOTS, {recursive: true});
let browser, av;
before(async () => {
  if (!fs.existsSync(path.join(ROOT, 'live/scene/dist/index.html'))) throw new Error('scène non construite : npm run live:build');
  browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']});
  av = await startAvatarServer();
});
after(async () => {await browser?.close(); await av?.close();});

// qualité FIXÉE par défaut : en rendu logiciel (1-4 img/s), le mode auto baisserait la qualité pendant les mesures
async function openScene(srv, q = '?qualite=haute') {
  const page = await browser.newPage({viewport: {width: 1080, height: 1920}});
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {if (m.type() === 'error') errors.push(m.text());});
  await page.goto(`${srv.url}/${q}`);
  await waitFor(() => page.evaluate(() => window.__live?.online), {timeout: 30000, what: 'scène connectée'});
  return {page, errors, live: () => page.evaluate(() => window.__live)};
}
const user = (i, avatar) => F.tiktokUser({id: 7000 + i, nickname: `e2e_${i}`, displayId: `e2e${i}`, avatar});

test('déroulé complet vu par l’écran : arrivée -> peinture progressive -> bienvenue -> effacement, sans erreur', {timeout: 180000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv);
  try {
    assert.equal((await live()).phase, 'attente');
    assert.ok(await page.getByTestId('idle').isVisible(), 'appel « TON PORTRAIT ICI ? » sur le mur vide');
    await srv.frame(F.frame(F.follow(user(1, av.url('/ok/selfie.jpg')))));
    const seen = []; let lastReveal = -1, lastErase = -1, monotone = true, photoDuringPaint = false;
    await waitFor(async () => {
      const l = await live();
      if (l.n === 1 && seen.at(-1) !== l.phase) seen.push(l.phase);
      if (l.phase === 'peinture') {if (l.reveal < lastReveal - 1e-6) monotone = false; lastReveal = l.reveal; if (l.portraitLoaded && l.portraitIsPhoto) photoDuringPaint = true;}
      if (l.phase === 'effacement') {if (l.erase < lastErase - 1e-6) monotone = false; lastErase = l.erase;}
      return seen.includes('effacement') && l.phase === 'attente';
    }, {timeout: 60000, every: 40, what: 'cycle complet'});
    const order = seen.filter((p) => p !== 'attente');
    assert.deepEqual(order.filter((p, i) => order.indexOf(p) === i), ['approche', 'peinture', 'pose', 'effacement'].filter((p) => order.includes(p)));
    for (const p of ['peinture', 'pose', 'effacement']) assert.ok(order.includes(p), `phase ${p} affichée`);
    assert.ok(monotone, 'la peinture avance et l’effacement aussi, sans retour en arrière');
    assert.ok(photoDuringPaint, 'c’est bien la photo (pas un monogramme) qui est peinte');
    const l = await live();
    assert.equal(l.sounds.failed, 0); assert.ok(l.sounds.ok >= 10, `sons chargés : ${l.sounds.ok}`);
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

test('photo introuvable -> monogramme peint à la place', {timeout: 120000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv);
  try {
    await srv.frame(F.frame(F.follow(user(2, av.url('/404')))));
    await waitFor(async () => {const l = await live(); return l.phase === 'peinture' && l.portraitLoaded;}, {timeout: 30000, what: 'peinture'});
    assert.equal((await live()).portraitIsPhoto, false);
    await page.screenshot({path: `${SHOTS}/monogramme.jpg`, type: 'jpeg', quality: 80});
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

test('régie : pause (l’écran se fige), effacement immédiat (l’écran efface)', {timeout: 150000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, live} = await openScene(srv);
  const ctl = await browser.newPage({viewport: {width: 1200, height: 900}});
  try {
    await ctl.goto(`${srv.url}/control`);
    await srv.frame(F.frame(F.follow(user(3, av.url('/ok/chat.webp')))));
    await waitFor(async () => (await live()).phase === 'peinture', {timeout: 30000, what: 'peinture'});
    await ctl.getByRole('button', {name: /Pause/}).click();
    await waitFor(async () => (await srv.health()) && (await page.evaluate(() => true)), {what: 'clic'});
    await sleep(800);
    const a = await live(); await sleep(2000); const b = await live();
    assert.equal(a.phase, b.phase); assert.ok(Math.abs(a.reveal - b.reveal) < 0.02, `gel : ${a.reveal} -> ${b.reveal}`);
    await ctl.getByRole('button', {name: /Reprendre/}).click();
    await sleep(500);
    await ctl.getByRole('button', {name: /Effacer maintenant/}).click();
    await waitFor(async () => (await live()).phase === 'effacement', {timeout: 5000, what: 'effacement immédiat à l’écran'});
    await ctl.screenshot({path: `${SHOTS}/regie.jpg`, type: 'jpeg', quality: 80});
  } finally {await ctl.close(); await page.close(); await srv.stop();}
});

test('panne du serveur en plein live : l’écran l’indique, se reconnecte seul, la file reprend', {timeout: 200000}, async () => {
  const reg = path.join(ROOT, `out/live-test/e2e-reco-${process.pid}/residents.json`);
  fs.rmSync(path.dirname(reg), {recursive: true, force: true});
  let srv = await startServer(['--rythme', 'normal'], {registry: reg});
  const port = srv.port;
  const {page, errors, live} = await openScene(srv);
  try {
    await srv.frame(F.frame(F.follow(user(4, av.url('/ok/selfie.jpg'))), F.follow(user(5, av.url('/ok/cafe.jpg')))));
    await waitFor(async () => (await live()).phase === 'peinture', {timeout: 30000, what: 'peinture'});
    await srv.stop('SIGKILL');
    await waitFor(async () => (await live()).online === false, {timeout: 10000, what: 'perte détectée'});
    assert.ok(await page.getByTestId('offline').isVisible());
    // redémarrage sur le même port avec le même registre
    const {fork} = await import('node:child_process');
    const proc = fork(path.join(ROOT, 'live/server.mjs'), ['--test-mode', '--port', String(port), '--registry', path.relative(ROOT, reg), '--rythme', 'normal'], {cwd: ROOT, stdio: ['ignore', 'ignore', 'ignore', 'ipc']});
    await new Promise((r) => proc.on('message', (m) => m?.ready && r()));
    srv = {stop: async () => {proc.kill(); await new Promise((r) => proc.once('exit', r));}};
    await waitFor(async () => (await live()).online === true, {timeout: 15000, what: 'reconnexion automatique'});
    // user(4) et user(5) sont les habitants N°1 et N°2 de ce registre neuf
    await waitFor(async () => {const l = await live(); return l.phase === 'peinture' && (l.n === 1 || l.n === 2);}, {timeout: 40000, what: 'la file reprend'});
    assert.ok(errors.every((e) => /WebSocket|ERR_CONNECTION_REFUSED|Failed to load resource/.test(e)), `erreurs inattendues : ${errors.join(' | ')}`);
  } finally {await page.close(); await srv.stop();}
});

test('pas de fuite : 3 × 8 portraits enchaînés — une fois le cache d’étiquettes plein, plus aucune croissance', {timeout: 600000}, async () => {
  const srv = await startServer(['--rythme', 'rush']);
  const {page, live} = await openScene(srv);
  try {
    await sleep(2000);
    const base = await live();
    const pics = ['/ok/selfie.jpg', '/ok/chat.webp', '/ok/cafe.jpg', '/ok/astronaute.jpg', '/404', '/gif', '/transparent', '/ok/selfie.jpg'];
    const batch = async (k) => {
      await srv.frame(F.frame(...pics.map((p, i) => F.follow(user(100 * k + i, av.url(p))))));
      await waitFor(async () => {const l = await live(); const h = await srv.health(); return h.enFile === 0 && h.enCours === null && l.phase === 'attente';},
        {timeout: 200000, every: 250, what: `lot ${k}`});
      await sleep(2500); // > délai de libération différée (1,5 s)
      return live();
    };
    const a = await batch(1), b = await batch(2), c = await batch(3);
    console.log(`  textures : départ ${base.textures} · après 8 : ${a.textures} · 16 : ${b.textures} · 24 : ${c.textures} (étiquettes en cache : ${c.labels}, portraits en cache : ${c.portraitCache}) · tas JS ${(base.heap / 1e6).toFixed(0)} -> ${(c.heap / 1e6).toFixed(0)} Mo`);
    assert.equal(c.portraitCache, 0, 'aucun portrait gardé');
    assert.ok(c.labels <= 24, 'cache d’étiquettes plafonné');
    assert.ok(c.textures <= b.textures + 1, `les textures croissent encore : ${b.textures} -> ${c.textures}`);
    assert.ok(c.textures <= base.textures + 24 + 3, `textures au-delà du plafond : ${c.textures}`);
    assert.ok(c.geometries <= b.geometries + 10, `géométries : ${b.geometries} -> ${c.geometries}`);
  } finally {await page.close(); await srv.stop();}
});

test('ville à 5 000 habitants : la scène se charge et affiche le bon compteur', {timeout: 200000}, async () => {
  const reg = path.join(ROOT, `out/live-test/e2e-big-${process.pid}/residents.json`);
  fs.mkdirSync(path.dirname(reg), {recursive: true});
  fs.writeFileSync(reg, JSON.stringify({goal: 10000, residents: Array.from({length: 5000}, (_, i) => ({n: i + 1, pseudo: `h${i + 1}`, key: `h${i + 1}`, source: 'live', peint: true, look: null}))}));
  fs.rmSync(`${reg}.journal`, {force: true});
  const srv = await startServer(['--rythme', 'normal'], {registry: reg});
  const {page, errors, live} = await openScene(srv);
  try {
    await waitFor(async () => (await live()).total === 5000, {timeout: 30000, what: 'compteur 5000'});
    assert.equal(await page.getByTestId('total').innerText(), '5 000');
    await sleep(3000);
    const l = await live();
    console.log(`  5 000 habitants : ${l.fps} img/s en rendu LOGICIEL (sans carte graphique) · ${l.geometries} géométries · ${l.textures} textures`);
    assert.ok(l.fps >= 1, 'la scène s’anime');
    await page.screenshot({path: `${SHOTS}/ville-5000.jpg`, type: 'jpeg', quality: 80});
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

test('qualité automatique : machine lente -> la scène baisse d’elle-même (haute -> moyenne -> basse) et le dit à la régie', {timeout: 120000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv, '');
  try {
    assert.equal((await live()).qualiteAuto, true);
    const seen = new Set();
    await waitFor(async () => {const l = await live(); seen.add(l.qualite); return l.qualite === 'basse';}, {timeout: 90000, every: 500, what: 'passage en qualité basse'});
    assert.ok(seen.has('haute'), 'démarre en haute');
    const h = await waitFor(async () => {const x = await srv.health(); return x.ecrans.find((e) => e.qualite === 'basse') ? x : null;}, {timeout: 10000, what: 'régie informée'});
    const e = h.ecrans.find((x) => x.qualite === 'basse');
    assert.equal(e.auto, true); assert.ok(e.fps >= 0);
    await srv.frame(F.frame(F.follow(user(80, av.url('/ok/chat.webp')))));
    await waitFor(async () => (await live()).phase === 'peinture', {timeout: 30000, what: 'peinture après changement de qualité'});
    assert.deepEqual(errors, [], 'recréer le rendu 3D ne provoque aucune erreur');
    await page.screenshot({path: `${SHOTS}/qualite-basse.jpg`, type: 'jpeg', quality: 80});
  } finally {await page.close(); await srv.stop();}
});

test('objectif du live : barre à l’écran, célébration visible quand il est atteint', {timeout: 120000}, async () => {
  const srv = await startServer(['--rythme', 'normal', '--objectif', '2']);
  const {page, errors} = await openScene(srv);
  try {
    await waitFor(async () => /0\s*\/\s*2/.test(await page.getByTestId('objectif').innerText()), {timeout: 30000, what: 'objectif 0 / 2 affiché'});
    await srv.frame(F.frame(F.follow(user(91)), F.follow(user(92))));
    await waitFor(() => page.getByTestId('objectif-atteint').isVisible(), {timeout: 30000, what: 'bandeau OBJECTIF ATTEINT'});
    assert.match(await page.getByTestId('objectif-atteint').innerText(), /OBJECTIF ATTEINT[\s\S]*2 ABONNÉS[\s\S]*PROCHAIN OBJECTIF\s*: 4/);
    await page.screenshot({path: `${SHOTS}/objectif-atteint.jpg`, type: 'jpeg', quality: 80});
    await waitFor(async () => !(await page.getByTestId('objectif-atteint').count()), {timeout: 30000, what: 'fin de la célébration'});
    assert.match(await page.getByTestId('objectif').innerText(), /2\s*\/\s*4/);
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});
