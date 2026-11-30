// Bout en bout dans un vrai navigateur (Chromium + WebGL logiciel) : scène, régie, serveur, trames TikTok rejouées.
// La scène expose window.__live (lecture seule) : phase, progression, textures, sons, fps.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
import {startServer, startAvatarServer, waitFor, sleep, ROOT, wsClient, TEST_CLE} from './helpers.mjs';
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
// décor par défaut : Londres (2D) ; les tests propres à la 3D ajoutent &decor=ville
async function openScene(srv, q = '?qualite=haute&demo=0', viewport = {width: 1080, height: 1920}) {
  const page = await browser.newPage({viewport});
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
    await ctl.goto(`${srv.url}/control?cle=${TEST_CLE}`); // régie ouverte avec sa clé (comme le lanceur)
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

test('pas de fuite : lots de 8 portraits enchaînés — une fois le cache d’étiquettes plein, plus aucune croissance', {timeout: 900000}, async () => {
  const srv = await startServer(['--rythme', 'rush']);
  const {page, live} = await openScene(srv, '?qualite=haute&demo=0&decor=ville'); // mémoire GPU de la scène 3D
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
    // Le cache d'étiquettes (24) se remplit plus ou moins vite selon la vitesse de la machine (images sautées) :
    // on enchaîne des lots jusqu'à ce qu'il soit plein, PUIS un lot de plus ne doit plus rien ajouter.
    const runs = [await batch(1)];
    while (runs.at(-1).labels < 24 && runs.length < 5) runs.push(await batch(runs.length + 1));
    const b = runs.at(-1), c = await batch(runs.length + 1);
    runs.push(c);
    console.log(`  textures : départ ${base.textures} · ${runs.map((r, i) => `après ${8 * (i + 1)} : ${r.textures}`).join(' · ')} (étiquettes en cache : ${c.labels}, portraits en cache : ${c.portraitCache}) · tas JS ${(base.heap / 1e6).toFixed(0)} -> ${(c.heap / 1e6).toFixed(0)} Mo`);
    assert.equal(c.portraitCache, 0, 'aucun portrait gardé');
    assert.ok(b.labels >= 24 && c.labels <= 24, `cache d’étiquettes plein puis plafonné (${b.labels} -> ${c.labels})`);
    assert.ok(c.textures <= b.textures + 1, `les textures croissent encore une fois le cache plein : ${b.textures} -> ${c.textures}`);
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
  const {page, errors, live} = await openScene(srv, '?qualite=haute&demo=0&decor=ville');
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
  const {page, errors, live} = await openScene(srv, '?demo=0&decor=ville'); // qualité automatique : scène 3D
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

test('ville 3D, fenêtre plus petite que 1080×1920 : la 3D remplit tout le cadre 9:16, centré, avec des bandes noires autour', {timeout: 120000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  try {
    for (const viewport of [{width: 723, height: 850}, {width: 1280, height: 720}, {width: 540, height: 960}]) {
      const {page, errors} = await openScene(srv, '?qualite=haute&demo=0&decor=ville', viewport);
      try {
        await sleep(2500);
        const m = await page.evaluate(() => {
          const c = document.querySelector('canvas'), r = c.getBoundingClientRect();
          return {buf: [c.width, c.height], rect: [r.x, r.y, r.width, r.height], stage: window.__stage()};
        });
        const k = Math.min(viewport.width / 1080, viewport.height / 1920);
        assert.deepEqual(m.buf, [1080, 1920], `${viewport.width}×${viewport.height} : rendu 3D en pleine définition (bug : réduit deux fois)`);
        assert.ok(Math.abs(m.rect[2] - 1080 * k) < 2 && Math.abs(m.rect[3] - 1920 * k) < 2, `taille affichée ${m.rect}`);
        assert.ok(Math.abs(m.rect[0] - (viewport.width - 1080 * k) / 2) < 2, 'centré horizontalement');
        assert.ok(Math.abs(m.rect[1] - (viewport.height - 1920 * k) / 2) < 2, 'centré verticalement');
        // pixels : coin bas-droit DU CADRE = la place (bleu nuit), bandes = noir pur
        const png = await page.screenshot();
        const {data, info} = await (await import('sharp')).default(png).raw().toBuffer({resolveWithObject: true});
        const px = (x, y) => {const i = (Math.round(y) * info.width + Math.round(x)) * info.channels; return [data[i], data[i + 1], data[i + 2]];};
        const inside = px(m.rect[0] + m.rect[2] - 6, m.rect[1] + m.rect[3] * 0.8);
        assert.ok(inside[2] > 40, `coin bas-droit du cadre dessiné par la 3D (${inside})`);
        if (m.rect[0] > 10) assert.deepEqual(px(4, viewport.height / 2), [0, 0, 0], 'bande noire à gauche');
        await page.screenshot({path: `${SHOTS}/fenetre-${viewport.width}x${viewport.height}.jpg`, type: 'jpeg', quality: 80});
        assert.deepEqual(errors, []);
      } finally {await page.close();}
    }
  } finally {await srv.stop();}
});

test('file vide : le robot peint l’invitation « TON PORTRAIT ICI ? », l’efface, recommence ; un vrai abonné passe aussitôt devant', {timeout: 150000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv, '?qualite=haute');
  try {
    const seen = [];
    await waitFor(async () => {
      const l = await live();
      assert.equal(l.phase, 'attente', 'l’invitation n’est jamais un vrai passage');
      if (l.demo && seen.at(-1) !== l.demo.phase) seen.push(l.demo.phase);
      return seen.includes('effacement');
    }, {timeout: 60000, every: 100, what: 'boucle d’invitation complète'});
    assert.deepEqual(seen.filter((p, i) => seen.indexOf(p) === i).filter((p) => p !== 'approche'), ['peinture', 'pose', 'effacement']);
    assert.equal((await srv.health()).habitants, 0, 'rien n’est enregistré');
    await waitFor(async () => (await live()).demo?.phase === 'peinture', {timeout: 30000, what: 'nouvelle boucle'});
    await page.screenshot({path: `${SHOTS}/invitation.jpg`, type: 'jpeg', quality: 80});
    await srv.frame(F.frame(F.follow(user(95, av.url('/ok/selfie.jpg')))));
    await waitFor(async () => {const l = await live(); return l.n === 1 && l.demo === null;}, {timeout: 30000, what: 'le vrai abonné remplace l’invitation'});
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

// Vraie fenêtre d'application (arguments exacts du lanceur) sur un écran virtuel : seulement là où Xvfb existe (Linux)
const xvfb = ['/usr/bin/Xvfb', '/usr/local/bin/Xvfb'].find((f) => fs.existsSync(f));
test('fenêtre de capture du lanceur : vraie fenêtre Chrome sans barre d’adresse, 9:16, son actif sans clic', {timeout: 120000, skip: !xvfb && 'Xvfb absent (test Linux uniquement)'}, async () => {
  const {spawn} = await import('node:child_process');
  const {captureArgs} = await import('../core/fenetre.mjs');
  const display = `:${90 + Math.floor(Math.random() * 9)}`;
  const X = spawn(xvfb, [display, '-screen', '0', '1920x1080x24'], {stdio: 'ignore'});
  const srv = await startServer(['--rythme', 'normal']);
  const dbg = 19300 + Math.floor(Math.random() * 400);
  const profile = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'fenetre-'));
  const chrome = spawn(chromium.executablePath(), [...captureArgs(`${srv.url.replace('127.0.0.1', 'localhost')}/?fenetre&qualite=haute`, profile), `--remote-debugging-port=${dbg}`,
    '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], {env: {...process.env, DISPLAY: display}, stdio: 'ignore'});
  let cdp;
  try {
    cdp = await waitFor(async () => {try {return await chromium.connectOverCDP(`http://127.0.0.1:${dbg}`);} catch {return null;}}, {timeout: 30000, what: 'fenêtre lancée'});
    const page = await waitFor(() => cdp.contexts()[0]?.pages().find((p) => p.url().includes('fenetre')), {timeout: 20000, what: 'page de la scène'});
    await waitFor(() => page.evaluate(() => window.__live?.online), {timeout: 30000, what: 'scène connectée'});
    await sleep(2500);
    const m = await page.evaluate(() => ({inner: [innerWidth, innerHeight], toolbar: outerHeight - innerHeight, sounds: window.__live.sounds,
      canvas: (() => {const c = document.querySelector('canvas'); return [c.width, c.height];})()}));
    assert.ok(Math.abs(m.inner[0] / m.inner[1] - 9 / 16) < 0.006, `format 9:16 (${m.inner})`);
    assert.ok(m.inner[1] >= 900, `fenêtre haute (${m.inner})`);
    assert.deepEqual(m.canvas, [1080, 1920]);
    assert.equal(m.sounds.state, 'running', 'son actif sans clic (autoplay)');
    await page.screenshot({path: `${SHOTS}/fenetre-capture-reelle.jpg`, type: 'jpeg', quality: 80});
  } finally {
    await cdp?.close().catch(() => {});
    if (chrome.exitCode === null) {chrome.kill(); await new Promise((r) => chrome.once('exit', r));}
    X.kill(); await srv.stop();
    fs.rmSync(profile, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
  }
});

test('ville 3D : portrait peint en étapes (croquis, encre, couleurs) puis accroché sur la corde ; effacé par la panique : jamais accroché', {timeout: 240000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv, '?qualite=haute&demo=0&decor=ville');
  const regie = await wsClient(srv.url);
  try {
    await srv.frame(F.frame(F.follow(user(120, av.url('/ok/cafe.jpg'))), F.follow(user(121, av.url('/ok/chat.webp')))));
    const seen = new Set();
    await waitFor(async () => {
      const l = await live();
      if (l.n === 1 && l.phase === 'peinture' && l.atlas) seen.add(l.reveal < 0.34 ? 'croquis' : l.reveal < 0.55 ? 'encre' : 'couleurs');
      return l.n === 1 && l.phase === 'effacement';
    }, {timeout: 90000, every: 40, what: 'peinture du n°1'});
    assert.ok(seen.has('couleurs') && seen.size >= 2, `étapes vues : ${[...seen]}`);
    await waitFor(() => page.evaluate(() => !!document.querySelector('[data-testid=carte][data-n="1"]')), {timeout: 15000, what: 'le portrait s’envole vers la corde'});
    await waitFor(async () => {const l = await live(); return l.n === 2 && l.phase === 'peinture';}, {timeout: 60000, what: 'n°2 en peinture'});
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid=carte][data-n="1"] div div')).backgroundImage);
    assert.match(bg, /\/portrait\/1\.png/, 'la carte montre le portrait peint');
    await page.screenshot({path: `${SHOTS}/corde.jpg`, type: 'jpeg', quality: 80});
    regie.send({cmd: 'erase'});                                        // panique sur le n°2
    await waitFor(async () => (await srv.health()).enCours === null, {timeout: 20000, what: 'n°2 effacé'});
    await sleep(1500);
    assert.equal(await page.evaluate(() => document.querySelectorAll('[data-testid=carte][data-n="2"]').length), 0, 'jamais accroché');
    assert.equal(await page.evaluate(() => document.querySelectorAll('[data-testid=carte][data-n="1"]').length), 1);
    assert.deepEqual(errors, []);
  } finally {regie.close(); await page.close(); await srv.stop();}
});

test('Londres : décor animé, Big Ben à l’heure réelle, peintre dont le pinceau suit la peinture, file et likes à l’écran', {timeout: 240000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv);
  const regie = await wsClient(srv.url);
  try {
    assert.equal((await live()).decor, 'londres');
    assert.match(await page.getByTestId('appel').innerText(), /ÉCRIS\s*«\s*MOI\s*»/, 'appel par commentaire (règles TikTok)');
    // animations en cours (CSS) : étoiles, nuages, grande roue, bus, Tamise, guirlande, enseigne, textes
    // (fluidité : animations groupées / calques GPU -> on ne compte plus des centaines d'animations, on vérifie que
    //  chaque élément vivant du décor est bien animé)
    const vivants = await page.evaluate(() => {
      const en = (sel) => [...document.querySelectorAll(sel)].some((e) => e.getAnimations().some((a) => a.playState === 'running'));
      return {etoiles: en('.ldn-star'), nuages: en('.ldn-cloud'), roue: en('.ldn-eye'), bus: en('.ldn-bus'), taxi: en('.ldn-cab'),
        tamise: en('.ldn-shim'), guirlande: en('.ldn-bulb'), fenetres: en('.ldn-win'), total: document.getAnimations().filter((a) => a.playState === 'running').length};
    });
    for (const [k, v] of Object.entries(vivants)) if (k !== 'total') assert.ok(v, `décor : ${k} immobile`);
    assert.ok(vivants.total >= 30, `${vivants.total} animations en cours`);
    // Big Ben donne l'heure réelle (aiguille des minutes)
    const ang = await page.evaluate(() => {const l = document.querySelectorAll('[data-testid=bigben-aiguilles] line')[1];
      return (Math.atan2(+l.getAttribute('x2') - +l.getAttribute('x1'), -(+l.getAttribute('y2') - +l.getAttribute('y1'))) * 180 / Math.PI + 360) % 360;});
    const d = new Date(), attendu = (d.getMinutes() + d.getSeconds() / 60) * 6;
    assert.ok(Math.min(Math.abs(ang - attendu), 360 - Math.abs(ang - attendu)) < 3, `minutes : ${ang.toFixed(1)}° au lieu de ${attendu.toFixed(1)}°`);
    // file d'attente : un médaillon par personne, numérotés
    await srv.frame(F.frame(...[1, 2, 3, 4].map((i) => F.follow(user(140 + i, av.url(i % 2 ? '/ok/selfie.jpg' : '/ok/chat.webp'))))));
    await waitFor(async () => (await page.getByTestId('avatar').count()) === 3 && (await live()).phase === 'peinture', {timeout: 30000, what: '3 en attente + 1 en peinture'});
    // le pinceau suit la peinture : bout du pinceau sur la toile pendant la peinture
    let surToile = 0, mesures = 0;
    for (let i = 0; i < 12; i++) {
      const l = await live();
      if (l.phase === 'peinture') {mesures++; const [x, y] = l.peintre.pinceau; if (x >= 470 && x <= 980 && y >= 850 && y <= 1360) surToile++;}
      await sleep(150);
    }
    assert.ok(mesures > 3 && surToile === mesures, `pinceau sur la toile ${surToile}/${mesures}`);
    assert.equal((await live()).peintre.etat, 'peinture');
    // likes : la barre avance, puis feu d'artifice + bandeau
    regie.send({cmd: 'objectifLikes', value: 30});
    await sleep(300);
    await srv.frame(F.frame(F.like(user(150), 12)));
    await waitFor(async () => /40\s*%/.test(await page.getByTestId('likes').innerText()), {timeout: 10000, what: 'barre de likes à 40 %'});
    await srv.frame(F.frame(F.like(user(150), 20)));
    await waitFor(() => page.getByTestId('likes-atteint').isVisible(), {timeout: 15000, what: 'bandeau MERCI POUR LES LIKES'});
    await waitFor(async () => (await live()).feux > 0, {timeout: 10000, what: 'feu d’artifice'});
    await page.screenshot({path: `${SHOTS}/londres.jpg`, type: 'jpeg', quality: 80});
    const fps = (await live()).fps;
    console.log(`  Londres : ${fps} img/s en rendu logiciel (la ville 3D : 1 à 4)`);
    assert.deepEqual(errors, []);
  } finally {regie.close(); await page.close(); await srv.stop();}
});

test('Londres : la voix du peintre parle à chaque action (bulle = réplique, bouche synchronisée), réactions aux commentaires, album du live', {timeout: 240000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv);
  const regie = await wsClient(srv.url);
  try {
    await waitFor(async () => (await live()).voix?.decodees === 43, {timeout: 30000, what: '43 répliques décodées'});
    assert.equal((await live()).sounds.state, 'running');
    // la régie fait parler le peintre : bulle = texte de la réplique, bouche qui bouge avec le volume
    regie.send({cmd: 'dire', categorie: 'calme'});
    await waitFor(async () => (await live()).voix.derniere === 'calme', {timeout: 8000, what: 'réplique « calme »'});
    const texte = (await live()).voix.texte;
    assert.ok(texte && !texte.includes('['), texte);
    assert.equal(await page.getByTestId('bulle').innerText(), texte);
    let bouche = 0;
    for (let i = 0; i < 20 && !bouche; i++) {if ((await live()).peintre.parle > 0.1) bouche++; await sleep(80);}
    assert.ok(bouche, 'la bouche bouge pendant qu’il parle');
    // des portraits : il parle pendant les actions (début, fin), sans jamais se couper la parole
    await srv.frame(F.frame(...[1, 2, 3].map((i) => F.follow(user(300 + i, av.url('/ok/selfie.jpg'))))));
    await waitFor(async () => (await live()).voix.dites >= 3, {timeout: 90000, what: 'au moins 2 répliques pendant les portraits'});
    // un commentaire : le pseudo monte dans une petite bulle, le peintre hoche la tête
    await srv.frame(F.frame(F.chat(user(320), 'coucou le peintre')));
    await waitFor(async () => (await page.getByTestId('reaction').count()) > 0, {timeout: 8000, what: 'réaction au commentaire'});
    assert.match(await page.getByTestId('reaction').first().innerText(), /e2e_320/);
    assert.doesNotMatch(await page.getByTestId('reaction').first().innerText(), /coucou/, 'jamais le texte du commentaire');
    // album : compteur à l'écran, puis l'album complet montré depuis la régie
    await waitFor(async () => (await live()).album.total >= 2, {timeout: 90000, what: '2 croquis dans l’album'});
    assert.match(await page.getByTestId('album-compteur').innerText(), /portraits?/);
    regie.send({cmd: 'album'});
    await waitFor(() => page.getByTestId('album').isVisible(), {timeout: 8000, what: 'album à l’écran'});
    await sleep(1500);
    assert.ok((await page.getByTestId('album-carte').count()) >= 2);
    const imgsOk = await page.evaluate(() => [...document.querySelectorAll('[data-testid=album-carte] img')].every((i) => i.complete && i.naturalWidth === 192));
    assert.ok(imgsOk, 'vignettes chargées');
    await page.screenshot({path: `${SHOTS}/londres-album.jpg`, type: 'jpeg', quality: 80});
    // voix coupée depuis la régie : il ne parle plus
    regie.send({cmd: 'voix', on: false});
    await waitFor(async () => (await live()).voix.actif === false, {what: 'voix coupée'});
    const n = (await live()).voix.dites;
    regie.send({cmd: 'dire', categorie: 'fin'}); await sleep(1000);
    assert.equal((await live()).voix.dites, n);
    assert.deepEqual(errors, []);
  } finally {regie.close(); await page.close(); await srv.stop();}
});

test('Londres : engagement — vote du chat à l’écran, partage (avions + bandeau), merci aux abonnés, place dans la file, record, bandeau d’appels', {timeout: 240000}, async () => {
  const srv = await startServer(['--rythme', 'normal', '--vote-secondes', '6']);
  const {page, errors, live} = await openScene(srv);
  const regie = await wsClient(srv.url);
  try {
    assert.ok(await page.getByTestId('ticker').isVisible(), 'bandeau d’appels');
    await srv.frame(F.frame(F.follow(user(401, av.url('/ok/selfie.jpg'))), F.share(user(402)), F.chat(user(403), 'moi')));
    await waitFor(() => page.getByTestId('partage').isVisible(), {timeout: 8000, what: 'bandeau partage'});
    assert.match(await page.getByTestId('partage').innerText(), /MERCI E2E_402 POUR LE PARTAGE/);
    await waitFor(async () => (await page.getByTestId('abonne').count()) > 0 && (await page.getByTestId('pile').innerText()).includes('e2e_403'), {timeout: 8000, what: 'merci abonné + file à gauche'});
    assert.match(await page.getByTestId('partages').innerText(), /1/);
    // petite foule de Londoniens : un commentaire fait venir un spectateur (bulle emoji ou « moi ! », jamais le texte ni le pseudo)
    await waitFor(async () => (await page.getByTestId('spectateur').count()) >= 1, {timeout: 8000, what: 'spectateur dans la foule'});
    assert.doesNotMatch(await page.getByTestId('foule').innerText(), /e2e_/i);
    regie.send({cmd: 'vote'});
    await waitFor(() => page.getByTestId('vote').isVisible(), {timeout: 8000, what: 'panneau de vote'});
    const [a] = (await live()).vote.options.map((o) => o.mot);
    await srv.frame(F.frame(F.chat(user(410), a), F.chat(user(411), a)));
    await waitFor(async () => (await page.getByTestId('vote-compte').first().innerText()) === '2', {timeout: 8000, what: '2 votes affichés'});
    await page.screenshot({path: `${SHOTS}/londres-vote.jpg`, type: 'jpeg', quality: 80});
    await waitFor(async () => (await live()).ambiance !== null && (await live()).vote === null, {timeout: 15000, what: 'couleur gagnante appliquée'});
    assert.ok(await page.getByTestId('ambiance').count());
    await srv.frame(F.frame(F.roomUser(15))); await sleep(300); await srv.frame(F.frame(F.roomUser(30)));
    await waitFor(() => page.getByTestId('record').isVisible(), {timeout: 8000, what: 'record à l’écran'});
    await page.screenshot({path: `${SHOTS}/londres-record.jpg`, type: 'jpeg', quality: 80});
    assert.deepEqual(errors, []);
  } finally {regie.close(); await page.close(); await srv.stop();}
});

test('source « Lien » de LIVE Studio laissée en paysage : mode d’emploi « Résolution personnalisée 1080 × 1920 » dans les bandes ; disparaît en 9:16', {timeout: 120000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors} = await openScene(srv, '?qualite=haute&demo=0', {width: 1920, height: 1080});
  try {
    const box = page.getByTestId('studio');
    assert.ok(await box.isVisible(), 'mode d’emploi affiché en paysage');
    assert.match(await box.innerText(), /Résolution personnalisée[\s\S]*1080[\s\S]*1920/);
    const b = await box.boundingBox(), st = await page.evaluate(() => window.__stage());
    assert.ok(b.x >= 1920 - st.x - 1, 'dans la bande noire, jamais sur la scène');
    await page.screenshot({path: `${SHOTS}/lien-paysage.jpg`, type: 'jpeg', quality: 80});
    await page.setViewportSize({width: 1080, height: 1920});
    await waitFor(async () => !(await box.isVisible()), {what: 'mode d’emploi masqué en 9:16'});
    const st2 = await page.evaluate(() => window.__stage());
    assert.deepEqual([st2.x, st2.y, st2.k], [0, 0, 1], 'scène à taille réelle : 1 pixel = 1 pixel, aucun agrandissement');
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

test('refonte : gentleman qui marche (pas posés), scènes qui changent à chaque objectif de likes (rideau, nouvelle musique), sons de l’atelier chargés', {timeout: 180000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv);
  const regie = await wsClient(srv.url);
  try {
    assert.equal((await live()).scene, 'nuit');
    await waitFor(async () => (await live()).sounds.ok >= 22, {timeout: 20000, what: 'SFX de l’atelier + musique'});
    // fluidité : le décor garde une poignée d'animations (groupées, ou calques composés par le GPU) — il en avait ~330
    const nAnim = async () => page.evaluate(() => document.querySelector('[data-testid=decor-londres]').getAnimations({subtree: true}).length);
    assert.ok(await nAnim() <= 60, `animations CSS du décor : ${await nAnim()}`);
    // il se déplace vers la toile en marchant : les pieds bougent
    await srv.frame(F.frame(F.chat(user(901, av.url('/ok/selfie.jpg')), 'moi')));
    await waitFor(async () => (await live()).phase === 'peinture', {timeout: 30000, what: 'peinture'});
    assert.ok(await page.getByTestId('trainee').count(), 'traînée du pinceau pendant qu’il peint');
    // objectif de likes atteint -> rideau -> nouvelle scène
    regie.send({cmd: 'objectifLikes', value: 20}); await sleep(400);
    await srv.frame(F.frame(F.like(user(902), 25)));
    await waitFor(async () => (await live()).rideau > 0.99, {timeout: 8000, what: 'rideau fermé'});
    assert.match(await page.getByTestId('rideau-titre').innerText(), /NOUVELLE SCÈNE[\s\S]*Tower Bridge/);
    await waitFor(async () => (await live()).scene === 'coucher' && (await live()).rideau === 0, {timeout: 10000, what: 'scène coucher de soleil'});
    assert.ok(await page.getByTestId('tower-bridge').count(), 'Tower Bridge dans le décor');
    assert.ok(await nAnim() <= 60, `animations CSS du décor (coucher) : ${await nAnim()}`);
    assert.match(await page.getByTestId('likes').innerText(), /NOUVELLE SCÈNE\s*:\s*LA NEIGE/);
    await page.screenshot({path: `${SHOTS}/londres-coucher.jpg`, type: 'jpeg', quality: 80});
    assert.deepEqual(errors, []);
  } finally {regie.close(); await page.close(); await srv.stop();}
});

test('Londres, tableau peint à la main (référence ref11) : touches de plus en plus fines, pseudo écrit sous le tableau, « Portrait n° », cadre doré, carte encadrée « rejoint la file » et pile à gauche', {timeout: 240000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors, live} = await openScene(srv);
  try {
    await srv.frame(F.frame(F.chat(user(501, av.url('/ok/selfie.jpg')), "Moi, s'il te plaît"), F.chat(user(502, av.url('/ok/chat.webp')), 'mi')));
    await waitFor(() => page.getByTestId('rejoint').isVisible(), {timeout: 8000, what: 'bandeau « rejoint la file »'});
    assert.match(await page.getByTestId('rejoint').innerText(), /e2e_50[12][\s\S]*rejoint la file[\s\S]*n°\s*[12]/, 'carte encadrée : pseudo, ruban, sceau');
    await waitFor(async () => (await page.getByTestId('pile').innerText()).includes('e2e_502'), {what: 'pile à gauche'});
    await waitFor(async () => (await live()).phase === 'peinture' && (await live()).photo, {timeout: 30000, what: 'peinture de la photo'});
    const vus = [];
    for (let i = 0; i < 30; i++) {const l = await live(); if (l.phase === 'peinture') vus.push(l.touches); await sleep(200);}
    assert.ok(vus.length > 5 && vus.at(-1) > vus[0] + 200, `touches posées progressivement : ${vus[0]} -> ${vus.at(-1)}`);
    // pixels du tableau : plus de papier uni, de vraies couleurs variées
    const variete = await page.evaluate(() => {const c = document.querySelector('[data-testid=peinture]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const set = new Set(); for (let i = 0; i < d.length; i += 4 * 97) set.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return set.size;});
    assert.ok(variete > 60, `couleurs du tableau : ${variete}`);
    assert.match(await page.getByTestId('status').innerText(), /Portrait n°1/);
    await waitFor(async () => (await live()).phase === 'pose' && (await live()).ecrit >= 1, {timeout: 60000, what: 'pseudo écrit'});
    assert.equal((await page.getByTestId('signature').innerText()).trim(), 'e2e_501');
    await waitFor(() => page.getByTestId('cadre-dore').isVisible(), {timeout: 15000, what: 'cadre doré'});
    await page.screenshot({path: `${SHOTS}/londres-tableau.jpg`, type: 'jpeg', quality: 85});
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

test('mini-jeu Devine le dessin à l’écran : dessin tracé trait par trait (le crayon suit le trait), mot masqué, « chauffe », gagnant, champions ; la galerie montre le vrai tableau peint', {timeout: 240000}, async () => {
  const srv = await startServer(['--rythme', 'normal', '--devine-secondes', '20', '--devine-pause', '3']);
  const {page, errors, live} = await openScene(srv);
  const regie = await wsClient(srv.url);
  try {
    const {MOTS} = await import('../core/devine.mjs');
    // un portrait d'abord : il finit dans la galerie sous forme du tableau peint
    await srv.frame(F.frame(F.chat(user(601, av.url('/ok/selfie.jpg')), 'moi')));
    await waitFor(async () => (await page.getByTestId('tableau-galerie').count()) === 1, {timeout: 90000, what: 'tableau peint dans la galerie'});
    regie.send({cmd: 'manche'});
    await waitFor(async () => (await live()).devine?.etat === 'jeu', {timeout: 15000, what: 'manche à l’écran'});
    assert.ok(await page.getByTestId('devine').isVisible() && await page.getByTestId('dessin').isVisible());
    const did = (await live()).devine.d;
    const mot = MOTS.find((m) => m.d === did).mot;
    assert.equal((await page.getByTestId('masque').innerText()).replace(/\s/g, ''), '', 'aucune lettre au début');
    const ks = [];
    for (let i = 0; i < 10; i++) {const l = await live(); ks.push(l.devine.k);
      if (l.peintre.etat === 'peinture') {const [x, y] = l.peintre.pinceau; assert.ok(x > 570 && x < 1030 && y > 850 && y < 1290, `crayon sur la toile, à la marge près du ressort qui rejoint le trait suivant (${x}, ${y})`);} await sleep(250);}
    assert.ok(ks.at(-1) > ks[0], 'le dessin avance');
    const colle = mot.replace(/ /g, '');
    if (colle.length >= 4) {   // réponse à 2 lettres près : « ça chauffe »
      await srv.frame(F.frame(F.chat(user(610), colle.slice(0, -2) + 'ZZ')));
      await waitFor(async () => (await page.getByTestId('chauffe').count()) > 0, {timeout: 8000, what: '« chauffe »'});
    }
    await srv.frame(F.frame(F.chat(user(611), mot.toLowerCase())));
    await waitFor(() => page.getByTestId('devine-resultat').isVisible(), {timeout: 8000, what: 'bandeau gagnant'});
    assert.match(await page.getByTestId('devine-resultat').innerText(), new RegExp(`E2E_611 A TROUVÉ[\\s\\S]*${mot}`));
    assert.match(await page.getByTestId('champions').innerText(), /e2e_611/);
    assert.equal((await page.getByTestId('masque').innerText()).replace(/\s/g, ''), mot.replace(/ /g, ''), 'le mot complet à la fin');
    await sleep(800);
    await page.screenshot({path: `${SHOTS}/londres-devine.jpg`, type: 'jpeg', quality: 85});
    assert.ok((await live()).feux > 0, 'feu d’artifice pour le gagnant');
    assert.deepEqual(errors, []);
  } finally {regie.close(); await page.close(); await srv.stop();}
});

test('peintre fluide : le bout du pinceau ne saute jamais (mesuré à chaque image, deux portraits enchaînés)', {timeout: 180000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  const {page, errors} = await openScene(srv, '?qualite=haute&demo=0', {width: 540, height: 960});
  try {
    await page.evaluate(() => {window.__trace = []; const f = () => {const l = window.__live; if (l) window.__trace.push([l.peintre.t * 1000, ...l.peintre.pinceau, ...(l.phase === 'peinture' && l.peintre.cible ? l.peintre.cible : [NaN, NaN])]); requestAnimationFrame(f);}; requestAnimationFrame(f);});
    await srv.frame(F.frame(F.chat(user(701, av.url('/ok/selfie.jpg')), 'moi'), F.chat(user(702, av.url('/ok/chat.webp')), 'moi')));
    await waitFor(async () => (await page.evaluate(() => window.__live.n)) === 2 && (await page.evaluate(() => window.__live.phase)) === 'effacement', {timeout: 90000, what: 'deux portraits'});
    const tr = await page.evaluate(() => window.__trace);
    let sauts = 0, max = 0;
    // vitesse mesurée avec l'horloge du peintre (instant de chaque image calculée) : en navigateur sans écran, les
    // rappels d'affichage tombent à des moments irréguliers et fausseraient la vitesse
    for (let i = 1, j = 0; i < tr.length; i++) {
      if (tr[i][1] === tr[j][1] && tr[i][2] === tr[j][2]) continue;
      const dt = (tr[i][0] - tr[j][0]) / 1000; const d = Math.hypot(tr[i][1] - tr[j][1], tr[i][2] - tr[j][2]); j = i;
      if (dt <= 0 || dt > 0.25) continue;
      const v = d / (dt * 60); max = Math.max(max, v); if (v > 60) sauts++;}
    console.log(`  peintre : ${tr.length} images, déplacement max ${Math.round(max)} px/image (60 i/s), ${sauts} au-delà de 60 px`);
    assert.ok(tr.length > 300);
    // le pinceau touche la peinture qui apparaît (écart médian entre le bout du pinceau et le point peint)
    const ecarts = tr.filter((r) => Number.isFinite(r[3])).map((r) => Math.hypot(r[1] - r[3], r[2] - r[4])).sort((a, b) => a - b);
    const med = ecarts[Math.floor(ecarts.length / 2)];
    console.log(`  pinceau / point peint : écart médian ${Math.round(med)} px sur ${ecarts.length} images`);
    assert.ok(ecarts.length > 100 && med < 45, `le pinceau doit toucher la toile là où la peinture apparaît (médiane ${Math.round(med)} px)`);
    assert.ok(sauts <= 6 && max < 100, `pinceau qui saute : ${sauts} sauts, max ${Math.round(max)} px (avant la correction : 421 sauts, 928 px)`);
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

test('La Tour des 10 000 à l’écran : briques qui tombent de la grue et se posent, brique dorée d’un abonné avec merci, règle des hauteurs, objectif d’abonnés', {timeout: 180000}, async () => {
  const srv = await startServer(['--scene', 'tour', '--palier-grue', '50']);
  const page = await browser.newPage({viewport: {width: 1080, height: 1920}});
  const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => {if (m.type() === 'error') errors.push(m.text());});
  const live = () => page.evaluate(() => window.__live);
  try {
    await page.goto(`${srv.url}/`);
    await waitFor(async () => (await live())?.online && (await live()).decor === 'tour', {timeout: 30000, what: 'scène de la tour'});
    assert.ok(await page.getByTestId('invite-tour').isVisible(), 'tour vide : invitation');
    await srv.frame(F.frame(...[1, 2, 3, 4, 5].map((i) => F.chat(user(800 + i), 'moi')), F.follow(user(810))));
    await waitFor(async () => (await live()).tour.enChute > 0, {timeout: 8000, what: 'briques en chute'});
    await waitFor(async () => (await live()).tour.posees === 6 && (await live()).tour.enChute === 0, {timeout: 20000, what: '6 briques posées'});
    assert.equal(await page.getByTestId('brique').count(), 6);
    assert.equal(await page.locator('[data-testid=brique][data-type=abonne]').count(), 1, 'une brique dorée');
    assert.match(await page.getByTestId('altitude').innerText(), /18\s*m/);
    assert.match(await page.getByTestId('objectif-tour').innerText(), /1\s*\/\s*20 abonnés/);
    await page.screenshot({path: `${SHOTS}/tour.jpg`, type: 'jpeg', quality: 80});
    await srv.frame(F.frame(F.like(user(820), 55)));
    await waitFor(async () => (await live()).tour.total === 7, {timeout: 8000, what: 'étage de la grue'});
    assert.deepEqual(errors, []);
  } finally {await page.close(); await srv.stop();}
});

test('Londres, fenêtre plus petite que 1080×1920 : décor et panneaux remplissent le cadre 9:16 centré', {timeout: 120000}, async () => {
  const srv = await startServer(['--rythme', 'normal']);
  try {
    for (const viewport of [{width: 723, height: 850}, {width: 1280, height: 720}]) {
      const {page, errors} = await openScene(srv, '?demo=0', viewport);
      try {
        await sleep(1500);
        const r = await page.evaluate(() => {const b = document.querySelector('[data-testid=decor-londres]').getBoundingClientRect(); return [b.x, b.y, b.width, b.height];});
        const k = Math.min(viewport.width / 1080, viewport.height / 1920);
        assert.ok(Math.abs(r[2] - 1080 * k) < 2 && Math.abs(r[3] - 1920 * k) < 2 && Math.abs(r[0] - (viewport.width - 1080 * k) / 2) < 2, `décor ${r}`);
        const png = await page.screenshot();
        const {data, info} = await (await import('sharp')).default(png).raw().toBuffer({resolveWithObject: true});
        const px = (x, y) => {const i = (Math.round(y) * info.width + Math.round(x)) * info.channels; return [data[i], data[i + 1], data[i + 2]];};
        assert.ok(px(r[0] + r[2] - 4, r[1] + r[3] * 0.1).some((v) => v > 10), 'ciel dessiné jusqu’au bord droit du cadre');
        if (r[0] > 10) assert.deepEqual(px(3, viewport.height / 2), [0, 0, 0], 'bandes noires');
        assert.deepEqual(errors, []);
      } finally {await page.close();}
    }
  } finally {await srv.stop();}
});
