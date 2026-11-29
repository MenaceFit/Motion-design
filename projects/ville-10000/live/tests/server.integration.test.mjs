// Intégration : vrai serveur (processus séparé) + vraies trames TikTok rejouées par le vrai décodeur + faux CDN de photos.
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fork} from 'node:child_process';
import sharp from 'sharp';
import WebSocket from 'ws';
import {startServer, startAvatarServer, wsClient, waitFor, sleep, ROOT} from './helpers.mjs';
import * as F from './tiktok-frames.mjs';

let av;
before(async () => {av = await startAvatarServer();});
after(async () => {await av.close();});
const user = (i, extra = {}) => F.tiktokUser({id: 5000 + i, nickname: `fan_${i}`, displayId: `fan${i}`, ...extra});
const peints = (srv) => srv.readRegistry().residents.filter((r) => r.peint).length;

test('parcours nominal : abonnements + !moi -> tous peints dans l’ordre, registre complet', async () => {
  const srv = await srv0(['--rythme', 'test']);
  const c = await wsClient(srv.url);
  try {
    await srv.frame(F.frame(
      F.follow(user(1, {avatar: av.url('/ok/selfie.jpg')})),
      F.follow(user(2, {avatar: av.url('/ok/chat.webp')})),
      F.follow(user(3, {avatar: av.url('/404')})),
      F.chat(user(4), '!moi pompier rouge'),
      F.follow(user(1, {avatar: av.url('/ok/selfie.jpg')})),   // même personne qui se réabonne
      F.chat(user(1), '!moi'),                                  // déjà habitant -> message, pas de doublon
    ));
    await waitFor(async () => peints(srv) === 4 && (await srv.health()).enCours === null, {timeout: 20000, what: '4 peints'});
    await srv.flush();
    const reg = srv.readRegistry().residents;
    assert.deepEqual(reg.map((r) => [r.n, r.pseudo]), [[1, 'fan_1'], [2, 'fan_2'], [3, 'fan_3'], [4, 'fan_4']]);
    assert.ok(reg.every((r) => r.peint && r.look && r.source === 'live' && !('_avatarUrl' in r)));
    assert.equal(reg[3].metier, 'pompier'); assert.equal(reg[3].couleurNom, 'rouge');
    const starts = c.of('paint').map((m) => m.item.n);
    assert.deepEqual(starts, [1, 2, 3, 4], 'ordre d’arrivée');
    const byN = Object.fromEntries(c.of('paint').map((m) => [m.item.n, m.item]));
    assert.ok(byN[1].portrait && byN[2].portrait, 'photos -> portrait');
    assert.equal(byN[3].portrait, null); assert.match(byN[3].secours, /404/, 'photo introuvable -> monogramme avec raison');
    assert.ok(c.of('toast').some((t) => /déjà la ville : N°1/.test(t.text)));
    const h = await srv.health();
    assert.equal(h.portraitsEnMemoire, 0, 'aucun portrait gardé après effacement');
    assert.equal(h.liveFollows, 3, 'le même compte réabonné ne compte qu’une fois pour l’objectif du live');
  } finally {c.close(); await srv.stop();}
});

test('portraits servis seulement pour la peinture en cours, la file affichée et la galerie ; jamais archivés', async () => {
  const srv = await srv0(['--rythme', 'normal']);
  try {
    await srv.frame(F.frame(F.follow(user(1, {avatar: av.url('/ok/selfie.jpg')})), F.follow(user(2, {avatar: av.url('/ok/chat.webp')})),
      F.follow(user(3, {avatar: av.url('/ok/cafe.jpg')})), F.follow(user(4, {avatar: av.url('/ok/astronaute.jpg')}))));
    await waitFor(async () => (await srv.health()).phase === 'peinture', {what: 'peinture n°1'});
    await waitFor(async () => (await fetch(`${srv.url}/portrait/3.png`)).status === 200, {what: 'portrait n°3 prêt'});
    const r1 = await fetch(`${srv.url}/portrait/1.png`);
    assert.equal(r1.status, 200); assert.equal(r1.headers.get('cache-control'), 'no-store');
    const m = await sharp(Buffer.from(await r1.arrayBuffer())).metadata();
    assert.deepEqual([m.format, m.width, m.height], ['png', 1024, 512], 'atlas : couleurs + couches');
    await waitFor(async () => (await fetch(`${srv.url}/portrait/4.png`)).status === 200, {what: 'médaillon du 4e (panneau de la file)'});
    assert.equal((await fetch(`${srv.url}/portrait/99.png`)).status, 404);
    // une fois peint, il est accroché sur la corde : toujours servi (en mémoire), avec l'adresse dans « recent »
    const c = await wsClient(srv.url); c.send({cmd: 'skip'}); await sleep(300);
    await waitFor(() => c.last('state')?.recent?.some((r) => r.n === 1 && r.portrait === '/portrait/1.png'), {what: 'n°1 sur la corde'});
    assert.equal((await fetch(`${srv.url}/portrait/1.png`)).status, 200, 'portrait de la corde servi');
    assert.equal((await srv.health()).galerie, 1);
    c.close();
  } finally {await srv.stop();}
});

test('modération et pseudos : insultes, emojis seuls, trop longs, doublons par identifiant ou par pseudo', async () => {
  const srv = await srv0(['--rythme', 'test']);
  try {
    await srv.frame(F.frame(
      F.follow(F.tiktokUser({id: 1, nickname: 'c0nnard du 93', displayId: 'c0nnard93'})),
      F.follow(F.tiktokUser({id: 2, nickname: '🔥🔥🔥', displayId: 'nina.k'})),
      F.follow(F.tiktokUser({id: 3, nickname: 'unpseudovraimenttroplongpourlaville', displayId: 'long'})),
      F.follow(F.tiktokUser({id: 4, nickname: 'Lucas_92', displayId: 'lucas'})),
      F.follow(F.tiktokUser({id: 5, nickname: 'LUCAS.92', displayId: 'autre'})),
      F.follow(F.tiktokUser({id: 4, nickname: 'Lucas nouveau nom', displayId: 'lucas'})),
      F.chat(F.tiktokUser({id: 6, nickname: 'zoe', displayId: 'zoe'}), '!moi salope'),
    ));
    await waitFor(async () => (await srv.health()).enFile === 0 && (await srv.health()).enCours === null, {timeout: 15000, what: 'file vidée'});
    await srv.flush();
    assert.deepEqual(srv.readRegistry().residents.map((r) => r.pseudo), ['nina.k', 'unpseudovraimen…', 'Lucas_92']);
    const rej = JSON.parse(fs.readFileSync(path.join(path.dirname(srv.registry), 'rejected.json'), 'utf8'));
    assert.ok(rej.some((r) => /insultant|interdit/.test(r.reason) && /c0nnard/.test(r.pseudo)));
    assert.ok(rej.some((r) => /salope/.test(r.reason)), 'texte du !moi aussi modéré');
  } finally {await srv.stop();}
});

test('photos de profil en panne (lente, énorme, corrompue, HTML, flux sans fin) : tout le monde passe, dans l’ordre', async () => {
  const srv = await srv0(['--rythme', 'test']);
  const c = await wsClient(srv.url);
  try {
    const paths = ['/slow', '/huge', '/corrupt', '/html', '/stream-bomb', '/gray', '/transparent', '/gif', '/redirect'];
    await srv.frame(F.frame(...paths.map((p, i) => F.follow(user(i + 1, {avatar: av.url(p)})))));
    await waitFor(async () => peints(srv) === paths.length, {timeout: 40000, what: 'tous peints'});
    assert.deepEqual(c.of('paint').map((m) => m.item.n), paths.map((_, i) => i + 1));
    const it = Object.fromEntries(c.of('paint').map((m) => [paths[m.item.n - 1], m.item]));
    for (const p of ['/huge', '/transparent', '/gif', '/redirect']) assert.ok(it[p].portrait, `${p} -> portrait`);
    for (const p of ['/slow', '/corrupt', '/html', '/stream-bomb', '/gray']) assert.ok(!it[p].portrait && it[p].secours, `${p} -> monogramme (${it[p].secours})`);
    assert.ok((await srv.health()).rssMo < 600);
  } finally {c.close(); await srv.stop();}
});

test('régie : pause, effacement immédiat, retrait (bannissement), ajout manuel', async () => {
  const srv = await srv0(['--rythme', 'normal']);
  const c = await wsClient(srv.url);
  try {
    await srv.frame(F.frame(F.follow(user(1, {avatar: av.url('/ok/selfie.jpg')})), F.follow(user(2, {avatar: av.url('/ok/chat.webp')}))));
    await waitFor(async () => (await srv.health()).phase === 'peinture', {what: 'peinture'});
    c.send({cmd: 'pause'}); await sleep(200);
    const p1 = c.last('state').current.elapsed; await sleep(1500);
    assert.ok(Math.abs(c.last('state').current.elapsed - p1) < 0.1, 'temps gelé en pause');
    assert.equal(c.last('state').paused, true);
    c.send({cmd: 'pause'}); await sleep(200);
    c.send({cmd: 'erase'});
    await waitFor(async () => (await srv.health()).phase === 'effacement', {what: 'effacement immédiat'});
    await waitFor(async () => (await srv.health()).enCours === 2, {timeout: 8000, what: 'au suivant'});
    // panique = photo jugée inappropriée : jamais accrochée sur la corde, jamais servie
    const r1 = await waitFor(() => c.last('state')?.recent?.find((r) => r.n === 1), {what: 'n°1 dans les derniers peints'});
    assert.equal(r1.retire, true); assert.equal(r1.portrait, null);
    assert.equal((await fetch(`${srv.url}/portrait/1.png`)).status, 404);
    assert.equal((await srv.health()).galerie, 0);
    c.send({cmd: 'ban', n: 2});
    await waitFor(async () => (await srv.health()).enCours === null, {timeout: 8000, what: 'n°2 retiré'});
    c.send({cmd: 'add', pseudo: 'regie_test', texte: 'boulanger bleu'});
    await waitFor(async () => (await srv.health()).enCours === 3, {timeout: 8000, what: 'ajout manuel peint'});
    await srv.flush();
    const reg = srv.readRegistry().residents;
    assert.equal(reg.find((r) => r.n === 2).banni, true);
    assert.equal(reg.find((r) => r.n === 3).metier, 'boulanger');
    assert.equal(c.last('state').total, 2, 'le retiré ne compte plus');
  } finally {c.close(); await srv.stop();}
});

test('écran qui se (re)connecte en pleine peinture : reçoit la peinture en cours avec le bon temps écoulé', async () => {
  const srv = await srv0(['--rythme', 'normal']);
  try {
    await srv.frame(F.frame(F.follow(user(1, {avatar: av.url('/ok/selfie.jpg')}))));
    await waitFor(async () => (await srv.health()).phase === 'peinture', {what: 'peinture'});
    await sleep(1200);
    const c = await wsClient(srv.url);
    await waitFor(() => c.of('paint').length, {what: 'paint à la connexion'});
    const p = c.of('paint')[0];
    assert.equal(p.item.n, 1);
    assert.ok(p.elapsed > 1.5 && p.elapsed < 4, `écoulé ${p.elapsed}`);
    assert.ok(c.of('state')[0].current, 'état complet envoyé');
    c.close();
  } finally {await srv.stop();}
});

test('redémarrage propre ET plantage brutal (kill -9) : la file reprend, dans l’ordre, sans perte ni doublon', async () => {
  const reg = path.join(ROOT, `out/live-test/crash-${process.pid}/residents.json`);
  fs.rmSync(path.dirname(reg), {recursive: true, force: true});
  let srv = await srv0(['--rythme', 'lent'], {registry: reg});
  await srv.frame(F.frame(...Array.from({length: 25}, (_, i) => F.follow(user(i + 1, {avatar: av.url('/ok/chat.webp')})))));
  await waitFor(async () => (await srv.health()).enFile >= 24, {what: 'file remplie'});
  await srv.stop('SIGKILL');                                   // plantage brutal, juste après les entrées
  srv = await srv0(['--rythme', 'test'], {registry: reg});
  try {
    const c = await wsClient(srv.url);
    await waitFor(async () => peints(srv) === 25, {timeout: 30000, what: 'les 25 peints après reprise'});
    const reg2 = srv.readRegistry().residents;
    assert.deepEqual(reg2.map((r) => r.n), Array.from({length: 25}, (_, i) => i + 1), 'aucune perte, numéros continus');
    assert.equal(new Set(reg2.map((r) => r.tiktokId)).size, 25, 'aucun doublon');
    const order = c.of('paint').map((m) => m.item.n);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'ordre conservé après reprise');
    assert.ok(srv.logs.some((l) => /reprise : 2[45] personne/.test(l)));
    c.close();
  } finally {await srv.stop();}
});

test('sécurité : rejeu interdit hors mode test, traversée de répertoires, messages géants, commandes illisibles', async () => {
  const regFile = path.join(ROOT, `out/live-test/secu-${process.pid}/residents.json`);
  const prod = fork(path.join(ROOT, 'live/server.mjs'), ['--port', '18799', '--no-tiktok', '--registry', path.relative(ROOT, regFile)], {cwd: ROOT, stdio: ['ignore', 'ignore', 'ignore', 'ipc']});
  await new Promise((r) => prod.on('message', (m) => m?.ready && r()));
  try {
    assert.equal((await fetch('http://127.0.0.1:18799/test/frame', {method: 'POST', body: 'x'})).status, 403);
    for (const p of ['/audio/../data/residents.json', '/audio/..%2f..%2fdata%2fresidents.json', '/..%2fdata%2fresidents.json', '/../../package.json']) {
      const r = await fetch(`http://127.0.0.1:18799${p}`); const t = await r.text();
      assert.ok(!t.includes('"residents"') && !t.includes('"dependencies"'), `${p} ne doit pas fuiter`);
    }
    const ws = new WebSocket('ws://127.0.0.1:18799/ws');
    await new Promise((r) => ws.on('open', r));
    ws.send('pas du json'); ws.send(JSON.stringify({cmd: 'inconnue'})); ws.send(JSON.stringify(null));
    const closed = new Promise((r) => ws.on('close', r));
    ws.send('x'.repeat(200 * 1024));                       // > maxPayload : connexion fermée, serveur intact
    await closed;
    assert.equal((await (await fetch('http://127.0.0.1:18799/health')).json()).ok, true);
  } finally {prod.kill(); await new Promise((r) => prod.once('exit', r));}
});

test('garde-fou : une simulation ou un test ne peut jamais écrire dans data/residents.json', async () => {
  const before = fs.readFileSync(path.join(ROOT, 'data/residents.json'), 'utf8');
  const p = fork(path.join(ROOT, 'live/server.mjs'), ['--test-mode', '--port', '18798', '--registry', 'data/residents.json'], {cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe', 'ipc']});
  let err = ''; p.stderr.on('data', (d) => (err += d));
  const code = await new Promise((r) => p.on('exit', r));
  assert.notEqual(code, 0); assert.match(err, /interdits sur data\/residents\.json/);
  assert.equal(fs.readFileSync(path.join(ROOT, 'data/residents.json'), 'utf8'), before);
});

test('aucune photo de profil n’est écrite sur disque', async () => {
  const t0 = Date.now() - 1000;
  const srv = await srv0(['--rythme', 'test']);
  try {
    await srv.frame(F.frame(...['/ok/selfie.jpg', '/ok/chat.webp', '/gif'].map((p, i) => F.follow(user(i + 1, {avatar: av.url(p)})))));
    await waitFor(async () => peints(srv) === 3, {timeout: 15000, what: 'peints'});
  } finally {await srv.stop();}
  const found = [];
  const walk = (d) => {for (const e of fs.readdirSync(d, {withFileTypes: true})) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {if (!['node_modules', 'stills', 'dist', 'fixtures', '.git'].includes(e.name)) walk(p);}
    else if (/\.(png|jpe?g|webp|gif)$/i.test(e.name) && fs.statSync(p).mtimeMs > t0) found.push(p);
  }};
  walk(ROOT);
  assert.deepEqual(found, []);
});

test('objectif du live : abonnés uniques, célébration envoyée aux écrans, objectif réglable par la régie', async () => {
  const srv = await srv0(['--rythme', 'test', '--objectif', '3']);
  const c = await wsClient(srv.url);
  try {
    await waitFor(() => c.last('state')?.session?.objectif === 3, {what: 'état initial (objectif 3)'});
    await srv.frame(F.frame(F.follow(user(31)), F.follow(user(32)), F.follow(user(31)), F.chat(user(40), '!moi')));
    await waitFor(() => c.last('state')?.session?.abonnes === 2, {what: '2 abonnés'});
    assert.equal(c.of('objectif').length, 0, '!moi et réabonnement ne comptent pas');
    await srv.frame(F.frame(F.follow(user(33))));
    await waitFor(() => c.of('objectif').length === 1, {what: 'célébration'});
    assert.deepEqual(c.of('objectif')[0], {type: 'objectif', atteint: 3, prochain: 6, abonnes: 3});
    c.send({cmd: 'objectif', value: 10});
    await waitFor(() => c.last('state')?.session?.objectif === 10, {what: 'objectif réglé'});
    c.send({cmd: 'objectif', value: 'n importe quoi'});
    await sleep(100);
    const h = await srv.health();
    assert.equal(h.session.objectif, 10); assert.equal(h.session.abonnes, 3); assert.equal(h.session.atteints, 1);
    assert.ok(srv.logs.some((l) => /OBJECTIF ATTEINT : 3 abonnés/.test(l)));
  } finally {c.close(); await srv.stop();}
});

test('fluidité des écrans : la scène annonce ses images/s, la régie et /health les voient ; valeurs folles bornées', async () => {
  const srv = await srv0(['--rythme', 'test']);
  const scene = await wsClient(srv.url), scene2 = await wsClient(srv.url), regie = await wsClient(srv.url);
  try {
    scene.send({cmd: 'ecran', fps: 58.6, qualite: 'haute', auto: true, cadre: [607.4, 1080]});
    scene2.send({cmd: 'ecran', fps: 1e9, qualite: '<script>', auto: 'oui', cadre: ['x', 3]});
    await waitFor(async () => (await srv.health()).ecrans.length === 2, {what: '2 écrans'});
    const e = (await srv.health()).ecrans;
    assert.deepEqual(e[0], {fps: 59, qualite: 'haute', auto: true, cadre: [607, 1080]});
    assert.deepEqual(e[1], {fps: 240, qualite: null, auto: false, cadre: null});
    await waitFor(() => regie.last('log')?.sante?.affichage?.length === 2, {timeout: 5000, what: 'affichage dans la régie'});
    scene.send({cmd: 'ecran', fps: 9, qualite: 'basse', auto: true});
    await waitFor(() => srv.logs.some((l) => /écran lent : 9 img\/s \(basse\)/.test(l)), {timeout: 5000, what: 'alerte écran lent'});
  } finally {scene.close(); scene2.close(); regie.close(); await srv.stop();}
});

test('port déjà utilisé : message clair en français et arrêt (code 2), sans toucher au registre', {timeout: 30000}, async () => {
  const srv = await srv0(['--rythme', 'test']);
  try {
    const proc = fork(path.join(ROOT, 'live/server.mjs'), ['--test-mode', '--port', String(srv.port), '--registry', 'out/live-test/port-occupe/residents.json'],
      {cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: {...process.env, ANTHROPIC_API_KEY: ''}});
    let err = '';
    proc.stderr.on('data', (d) => {err += d;});
    const code = await new Promise((r) => proc.on('exit', r));
    assert.equal(code, 2);
    assert.match(err, /port \d+ est déjà utilisé/);
    assert.equal((await srv.health()).ok, true, 'le premier serveur continue');
  } finally {await srv.stop();}
});

test('régie protégée : sans clé ou via un tunnel public, aucune commande ; scène servie mais pas la régie ni la santé', async () => {
  const srv = await srv0(['--rythme', 'normal']);
  const sansCle = await wsClient(srv.url, {cle: null});
  const mauvaise = await wsClient(srv.url, {cle: 'pas-la-bonne-cle'});
  const tunnel = await wsClient(srv.url, {headers: {'cf-connecting-ip': '203.0.113.9'}}); // bonne clé, mais arrivée par le tunnel
  const regie = await wsClient(srv.url);
  try {
    await srv.frame(F.frame(F.follow(user(61)), F.follow(user(62))));
    await waitFor(async () => (await srv.health()).phase === 'peinture', {what: 'peinture'});
    for (const c of [sansCle, mauvaise, tunnel]) c.send({cmd: 'pause'});
    await sleep(400);
    assert.equal((await srv.health()).phase, 'peinture', 'pause refusée sans la clé');
    assert.ok(sansCle.of('toast-regie').length >= 1, 'la régie sans clé est prévenue');
    regie.send({cmd: 'pause'});
    await waitFor(() => regie.last('state')?.paused === true, {what: 'pause avec la clé'});
    const pub = {'cf-connecting-ip': '203.0.113.9', 'cf-ray': 'abc'};
    assert.equal((await fetch(`${srv.url}/control`, {headers: pub})).status, 403);
    assert.equal((await fetch(`${srv.url}/health`, {headers: pub})).status, 403);
    assert.equal((await fetch(`${srv.url}/`, {headers: pub})).status, 200, 'la scène reste servie');
    assert.ok(!(await (await fetch(`${srv.url}/health`)).text()).includes('cle-de-test'), 'la clé n’apparaît jamais dans /health');
  } finally {for (const c of [sansCle, mauvaise, tunnel, regie]) c.close(); await srv.stop();}
});

test('objectif de likes : la barre avance, feu d’artifice une fois atteint, réglable depuis la régie', async () => {
  const srv = await srv0(['--rythme', 'test']);
  const c = await wsClient(srv.url);
  try {
    c.send({cmd: 'objectifLikes', value: 50});
    await waitFor(() => c.last('state')?.session?.likesObjectif === 50, {what: 'objectif de likes 50'});
    const fan = user(70);
    await srv.frame(F.frame(F.like(fan, 30)));
    await waitFor(() => c.last('state')?.session?.likes === 30, {timeout: 5000, what: '30 likes'});
    assert.equal(c.of('likes-objectif').length, 0);
    await srv.frame(F.frame(F.like(fan, 25)));
    await waitFor(() => c.of('likes-objectif').length === 1, {timeout: 5000, what: 'feu d’artifice'});
    assert.deepEqual(c.of('likes-objectif')[0], {type: 'likes-objectif', atteint: 50, prochain: 100, likes: 55});
  } finally {c.close(); await srv.stop();}
});

test('likes : un feu d’artifice à CHAQUE palier (500, 1000, 1500…), même après un réglage de la régie', async () => {
  const srv = await srv0(['--rythme', 'test']);
  const c = await wsClient(srv.url);
  try {
    const fan = user(71);
    for (let i = 0; i < 16; i++) await srv.frame(F.frame(F.like(fan, 100)));   // 1 600 likes, par paquets de 100
    await waitFor(() => c.of('likes-objectif').length === 3, {timeout: 8000, what: '3 feux (500, 1000, 1500)'});
    assert.deepEqual(c.of('likes-objectif').map((m) => m.atteint), [500, 1000, 1500]);
    // la régie double l'objectif suivant (2000 -> 2500 : écart 1000), puis les paliers gardent cet écart
    c.send({cmd: 'objectifLikes', value: 2500});
    await waitFor(() => c.last('state')?.session?.likesObjectif === 2500, {what: 'objectif 2500'});
    for (let i = 0; i < 20; i++) await srv.frame(F.frame(F.like(fan, 100)));   // 3 600
    await waitFor(() => c.of('likes-objectif').length === 5, {timeout: 8000, what: 'feux 2500 et 3500'});
    assert.deepEqual(c.of('likes-objectif').slice(3).map((m) => m.atteint), [2500, 3500]);
  } finally {c.close(); await srv.stop();}
});

test('commentaires : petite réaction à l’écran (pseudo seulement, modéré, débit limité) ; voix et album servis ; régie voix/album/dire', async () => {
  const srv = await srv0(['--rythme', 'test']);
  const c = await wsClient(srv.url), scene = await wsClient(srv.url, {cle: null});
  try {
    await srv.frame(F.frame(F.chat(user(80), 'trop beau ce live'), F.chat(user(81), 'salut')));
    await waitFor(() => scene.of('comment').length >= 1, {what: 'réaction au commentaire'});
    assert.deepEqual(scene.of('comment')[0], {type: 'comment', pseudo: 'fan_80'}, 'le pseudo, jamais le texte');
    await sleep(800);
    await srv.frame(F.frame(F.chat(F.tiktokUser({id: 9001, nickname: 'connard', displayId: 'x9001'}), 'hello')));
    await sleep(900);
    assert.ok(!scene.of('comment').some((m) => /connard/.test(m.pseudo)), 'pseudo insultant : aucune réaction');
    assert.ok(scene.of('comment').length <= 2, 'débit limité');
    // voix du peintre : 43 répliques, fichiers servis, rien d'autre
    const man = await (await fetch(`${srv.url}/voix/repliques.json`)).json();
    assert.equal(man.repliques.filter((r) => r.audio).length, 43, '43 répliques enregistrées');
    assert.ok(man.repliques.filter((r) => !r.audio).every((r) => r.texte && !('aGenerer' in r)), 'répliques à générer : texte seul');
    for (const cat of ['debut', 'couleur', 'fin', 'croquis', 'calme', 'cadeau', 'feu', 'objectif', 'rush', 'efface']) assert.ok(man.repliques.some((r) => r.categorie === cat), cat);
    for (const r of man.repliques) assert.ok(!/\[/.test(r.texte), 'pas de balise dans le texte affiché');
    const mp3 = await fetch(`${srv.url}/voix/${man.repliques.find((r) => r.audio).fichier}`);
    assert.equal(mp3.status, 200); assert.equal(mp3.headers.get('content-type'), 'audio/mpeg'); assert.ok((await mp3.arrayBuffer()).byteLength > 5000);
    assert.equal((await fetch(`${srv.url}/voix/SCRIPT-ELEVENLABS.md`)).status, 404);
    assert.equal((await fetch(`${srv.url}/voix/..%2F..%2Fpackage.json`)).status, 404);
    // régie : voix coupée / remise, faire dire, montrer l'album
    assert.equal(c.last('state').voix, true);
    c.send({cmd: 'voix', on: false}); await waitFor(() => c.last('state')?.voix === false, {what: 'voix coupée'});
    c.send({cmd: 'voix', on: true}); await waitFor(() => c.last('state')?.voix === true, {what: 'voix remise'});
    c.send({cmd: 'dire', categorie: 'calme'}); c.send({cmd: 'dire', categorie: '../x'}); c.send({cmd: 'album'});
    await waitFor(() => scene.of('dire').length === 1 && scene.of('album-show').length === 1, {what: 'dire + album'});
    assert.equal(scene.of('dire')[0].categorie, 'calme');
    scene.send({cmd: 'album'}); await sleep(300);
    assert.equal(scene.of('album-show').length, 1, 'sans clé : refusé');
  } finally {c.close(); scene.close(); await srv.stop();}
});

test('album du live : chaque croquis terminé y entre (vignette en mémoire), jamais ceux effacés par la panique ni les retirés', async () => {
  const srv = await srv0(['--rythme', 'test']);
  const c = await wsClient(srv.url);
  try {
    await srv.frame(F.frame(F.follow(user(91, {avatar: av.url('/ok/selfie.jpg')})), F.follow(user(92, {avatar: av.url('/ok/chat.webp')})), F.follow(user(93, {avatar: av.url('/ok/cafe.jpg')}))));
    await waitFor(() => c.last('state')?.album?.total === 3, {timeout: 25000, what: '3 croquis dans l’album'});
    const st = c.last('state').album;
    assert.deepEqual(st.items.map((i) => [i.n, i.pseudo]), [[1, 'fan_91'], [2, 'fan_92'], [3, 'fan_93']]);
    const r = await fetch(srv.url + st.items[0].src);
    assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'no-store');
    const m = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
    assert.deepEqual([m.width, m.height], [192, 192]);
    c.send({cmd: 'ban', n: 2});
    await waitFor(() => c.last('state')?.album?.total === 2, {what: 'retiré de l’album'});
    assert.equal((await fetch(`${srv.url}/album/2.png`)).status, 404);
    // panique : jamais dans l'album
    await srv.frame(F.frame(F.follow(user(94, {avatar: av.url('/ok/astronaute.jpg')}))));
    await waitFor(async () => (await srv.health()).enCours === 4, {timeout: 15000, what: 'n°4 en cours'});
    c.send({cmd: 'erase'});
    await waitFor(async () => (await srv.health()).enCours === null, {timeout: 15000, what: 'fin du n°4'});
    await sleep(500);
    assert.equal(c.last('state').album.total, 2);
    assert.equal((await (await fetch(`${srv.url}/health`)).json()).album, 2);
    // page album : sur l'ordinateur oui, par le tunnel public non
    assert.equal((await fetch(`${srv.url}/album`)).status, 200);
    const pub = await fetch(`${srv.url}/album`, {headers: {'x-forwarded-for': '1.2.3.4'}});
    assert.equal(pub.status, 403);
  } finally {c.close(); await srv.stop();}
});

test('abonnements et partages : remerciements publics, place dans la file annoncée, record de spectateurs, vote de couleur du chat', async () => {
  const srv = await srv0(['--rythme', 'normal', '--vote-secondes', '3']);
  const c = await wsClient(srv.url), scene = await wsClient(srv.url, {cle: null});
  try {
    await srv.frame(F.frame(F.follow(user(101)), F.share(user(102)), F.chat(user(103), 'moi'), F.chat(user(104), 'moi')));
    await waitFor(() => scene.of('abonne').length && scene.of('share').length && scene.of('place').length === 3, {what: 'merci + partage + places'});
    assert.deepEqual(scene.of('abonne')[0], {type: 'abonne', pseudo: 'fan_101'});
    assert.deepEqual(scene.of('share')[0], {type: 'share', pseudo: 'fan_102', total: 1});
    assert.deepEqual(scene.of('place').map((m) => [m.pseudo, m.rang]), [['fan_101', 1], ['fan_103', 2], ['fan_104', 3]]);
    assert.equal(scene.of('place')[0].attenteS, 0); assert.ok(scene.of('place')[2].attenteS > 10, 'attente estimée');
    await waitFor(() => c.last('state')?.partages === 1, {what: 'compteur de partages'});
    // record de spectateurs : la 1re valeur sert de référence, puis une fête quand elle est dépassée
    await srv.frame(F.frame(F.roomUser(12))); await sleep(200);
    await srv.frame(F.frame(F.roomUser(18)));
    await waitFor(() => scene.of('record').length === 1, {what: 'record'});
    assert.equal(scene.of('record')[0].n, 18);
    await srv.frame(F.frame(F.roomUser(25))); await sleep(400);
    assert.equal(scene.of('record').length, 1, 'au plus une fête toutes les 2 min');
    // vote : seulement depuis la régie (avec clé), une voix par compte, gagnant = couleur de l'atelier
    scene.send({cmd: 'vote'}); await sleep(300);
    assert.equal(scene.of('vote').length, 0, 'sans clé : refusé');
    c.send({cmd: 'vote'});
    await waitFor(() => scene.of('vote').length === 1, {what: 'vote lancé'});
    const [a, b] = scene.of('vote')[0].options.map((o) => o.mot);
    await srv.frame(F.frame(F.chat(user(110), a.toLowerCase()), F.chat(user(111), `go ${a} !`), F.chat(user(112), b), F.chat(user(110), a)));
    await waitFor(() => c.last('state')?.vote?.compte?.[a] === 2, {what: '2 votes pour ' + a});
    assert.equal(c.last('state').vote.compte[b], 1);
    await waitFor(() => scene.of('vote-fin').length === 1, {timeout: 8000, what: 'fin du vote'});
    assert.equal(scene.of('vote-fin')[0].gagnant.mot, a);
    await waitFor(() => c.last('state')?.ambiance?.mot === a && c.last('state').vote === null, {what: 'couleur de l’atelier'});
  } finally {c.close(); scene.close(); await srv.stop();}
});

test('tableau : la photo ENTIÈRE en JPEG carré servie pendant la peinture (et la file), jamais après ; place dans la file avec numéro', async () => {
  const srv = await srv0(['--rythme', 'normal']);
  const c = await wsClient(srv.url, {cle: null});
  try {
    await srv.frame(F.frame(F.chat(user(120, {avatar: av.url('/ok/selfie.jpg')}), 'Moi stp'), F.chat(user(121, {avatar: av.url('/ok/chat.webp')}), 'mi')));
    await waitFor(() => c.of('place').length === 2, {what: '2 entrées'});
    assert.deepEqual(c.of('place').map((m) => [m.pseudo, m.n, m.rang]), [['fan_120', 1, 1], ['fan_121', 2, 2]]);
    await waitFor(() => c.last('state')?.current?.item?.peinture === '/portrait/1-p.jpg', {timeout: 15000, what: 'tableau du n°1'});
    const r = await fetch(`${srv.url}/portrait/1-p.jpg`);
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal(r.headers.get('cache-control'), 'no-store');
    const m = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
    assert.deepEqual([m.format, m.width, m.height], ['jpeg', 384, 384]);
    await waitFor(async () => (await srv.health()).enCours === 2, {timeout: 40000, what: 'n°1 terminé'});
    assert.equal((await fetch(`${srv.url}/portrait/1-p.jpg`)).status, 404, 'plus servi une fois peint');
    assert.equal((await fetch(`${srv.url}/portrait/99-p.jpg`)).status, 404);
  } finally {c.close(); await srv.stop();}
});

test('mini-jeu Devine le dessin : manche depuis la régie, réponses du chat, points, mot jamais envoyé aux écrans pendant la manche (mais à la régie), file en attente', async () => {
  const srv = await srv0(['--rythme', 'test', '--devine-secondes', '6', '--devine-pause', '1']);
  const c = await wsClient(srv.url), scene = await wsClient(srv.url, {cle: null});
  try {
    const {MOTS} = await import('../core/devine.mjs');
    scene.send({cmd: 'manche'}); await sleep(300);
    assert.equal(scene.of('devine').length, 0, 'sans clé : refusé');
    c.send({cmd: 'manche'});
    await waitFor(() => scene.of('devine').length === 1, {what: 'manche lancée'});
    const st = scene.of('devine')[0];
    const mot = MOTS.find((m) => m.d === st.manche.d).mot;
    assert.equal(st.manche.mot, null);
    await waitFor(() => c.of('log').some((m) => m.sante?.reponse === mot), {timeout: 5000, what: 'réponse visible dans la régie'});
    assert.ok(!scene.msgs.some((m) => JSON.stringify(m).includes(`"${mot}"`) || m.sante), 'la scène (publique) ne reçoit jamais la réponse');
    // un spectateur inscrit pendant la manche attend la fin
    await srv.frame(F.frame(F.chat(user(130, {avatar: av.url('/ok/selfie.jpg')}), 'moi')));
    await srv.frame(F.frame(F.chat(user(131), 'chien'), F.chat(user(132), mot.replace(/ /g, '').length >= 4 ? mot.replace(/ /g, '').slice(0, -2) + 'ZZ' : 'zzz')));
    await sleep(600);
    assert.equal((await srv.health()).enCours, null, 'pas de portrait pendant la manche');
    await srv.frame(F.frame(F.chat(user(133), `c'est ${mot.toLowerCase()} !`), F.chat(user(134), mot)));
    await waitFor(() => scene.of('devine-gagne').length === 1, {what: 'gagnant'});
    assert.equal(scene.of('devine-gagne')[0].pseudo, 'fan_133', 'le premier qui trouve');
    assert.equal(scene.of('devine-gagne').length, 1, 'un seul gagnant');
    await waitFor(() => c.last('state')?.devine?.manche?.mot === mot, {what: 'mot dévoilé après la manche'});
    assert.deepEqual(c.last('state').devine.top.map((x) => x.pseudo), ['fan_133']);
    // fin de l'affichage : la file reprend, le portrait est peint
    await waitFor(async () => (await srv.health()).enCours === 1 || peints(srv) >= 1, {timeout: 15000, what: 'la file reprend après la manche'});
    // manche sans réponse : « perdu » puis fin
    await waitFor(async () => (await srv.health()).enCours === null, {timeout: 15000, what: 'portrait fini'});
    c.send({cmd: 'manche'});
    await waitFor(() => scene.of('devine').length === 2, {what: '2e manche'});
    await waitFor(() => scene.of('devine-perdu').length === 1, {timeout: 12000, what: 'personne n’a trouvé'});
    // arrêt depuis la régie
    c.send({cmd: 'manche'}); await waitFor(() => scene.of('devine').length === 3, {timeout: 8000, what: '3e manche'});
    c.send({cmd: 'stopManche'}); await waitFor(() => c.last('state')?.devine?.manche === null, {what: 'manche arrêtée'});
    assert.equal((await srv.health()).manches, 3);
  } finally {c.close(); scene.close(); await srv.stop();}
});

test('mode alterné : une manche démarre toute seule quand la file est vide, et après N portraits (la file attend puis reprend)', async () => {
  const srv = await srv0(['--rythme', 'test', '--jeu', 'alterne', '--devine-secondes', '3', '--devine-pause', '1', '--devine-attente', '1', '--devine-tous', '2']);
  const c = await wsClient(srv.url, {cle: null});
  try {
    await waitFor(() => c.of('devine').length === 1, {timeout: 8000, what: 'manche toute seule (file vide)'});
    await waitFor(() => c.last('state')?.devine?.manche === null, {timeout: 10000, what: 'fin de manche'});
    await srv.frame(F.frame(...[1, 2, 3, 4].map((i) => F.follow(user(140 + i)))));
    await waitFor(() => c.of('devine').length === 2, {timeout: 30000, what: 'manche après 2 portraits'});
    assert.equal(peints(srv), 2, 'exactement 2 portraits avant la manche');
    await waitFor(() => peints(srv) === 4, {timeout: 40000, what: 'les 2 autres après la manche'});
  } finally {c.close(); await srv.stop();}
});

test('La Tour des 10 000 (--scene tour) : « moi » pose une brique (une par live), un abonné une brique dorée, la grue des likes, la régie ; la tour est gardée au redémarrage', async () => {
  const fichier = `out/live-test/tour-integ-${process.pid}.json`;
  fs.rmSync(path.join(ROOT, fichier), {force: true});
  const args = ['--scene', 'tour', '--tour-fichier', fichier, '--palier-grue', '100'];
  let srv = await srv0(args);
  let c = await wsClient(srv.url), scene = await wsClient(srv.url, {cle: null});
  try {
    const html = await (await fetch(`${srv.url}/`)).text();
    assert.match(html, /window\.__SCENE="tour"/, 'la page dit à la scène quel jeu afficher');
    await srv.frame(F.frame(F.chat(user(201), 'moi stp'), F.chat(user(201), 'moi'), F.follow(user(202)), F.chat(user(203), 'salut'), F.chat(F.tiktokUser({id: 9002, nickname: 'connard', displayId: 'c9'}), 'moi')));
    await waitFor(() => scene.of('tour-bloc').length === 2, {what: '2 briques'});
    await sleep(400);
    assert.deepEqual(scene.of('tour-bloc').map((m) => [m.bloc.n, m.bloc.pseudo, m.bloc.type]), [[1, 'fan_201', 'chat'], [2, 'fan_202', 'abonne']], 'une brique par personne, insulte refusée, « salut » ne pose rien');
    assert.ok(scene.of('abonne').some((m) => m.pseudo === 'fan_202'));
    await srv.frame(F.frame(F.follow(user(201))));
    await waitFor(() => scene.of('tour-dore').length === 1, {what: 'brique devenue dorée'});
    await srv.frame(F.frame(F.like(user(204), 60), F.like(user(204), 50)));
    await waitFor(() => scene.of('tour-bloc').length === 3, {what: 'étage de la grue'});
    assert.equal(scene.of('tour-bloc')[2].bloc.type, 'bonus');
    await waitFor(() => c.last('state')?.tour?.total === 3, {what: 'état à jour'});
    const st = c.last('state');
    assert.equal(st.scene, 'tour'); assert.equal(st.tour.total, 3); assert.equal(st.tour.hauteur, 9); assert.equal(st.tour.likes, 10);
    assert.equal((await srv.health()).enCours, null, 'aucun portrait dans ce jeu'); assert.equal((await srv.health()).briques, 3);
    c.send({cmd: 'add', pseudo: 'Ajout_regie'}); await waitFor(() => c.last('state')?.tour?.total === 4, {what: 'ajout depuis la régie'});
    c.send({cmd: 'brique', n: 3}); await waitFor(() => c.last('state')?.tour?.total === 3, {what: 'brique retirée'});
    scene.send({cmd: 'add', pseudo: 'pirate'}); await sleep(300); assert.equal(c.last('state').tour.total, 3, 'sans clé : refusé');
  } finally {c.close(); scene.close(); await srv.stop();}
  assert.ok(fs.existsSync(path.join(ROOT, fichier)), 'tour enregistrée');
  srv = await srv0(args); c = await wsClient(srv.url);
  try {
    await waitFor(() => c.last('state')?.tour, {what: 'état'});
    assert.equal(c.last('state').tour.total, 3, 'la tour continue au live suivant');
    assert.equal(c.last('state').tour.lives, 2);
    await srv.frame(F.frame(F.chat(user(201), 'moi')));
    await waitFor(() => c.last('state')?.tour?.total === 4, {what: 'nouveau live : il peut reposer une brique'});
  } finally {c.close(); await srv.stop(); fs.rmSync(path.join(ROOT, fichier), {force: true});}
});

test('option prioriteAbonne (désactivée par défaut) : un abonné déjà dans la file avance de N places ; sans l’option, rien ne change', async () => {
  for (const [args, attendu] of [[[], null], [['--priorite-abonne', '3'], 3]]) {
    const srv = await srv0(['--rythme', 'normal', ...args]);
    const c = await wsClient(srv.url, {cle: null});
    try {
      await srv.frame(F.frame(...[1, 2, 3, 4, 5, 6].map((i) => F.chat(user(150 + i), 'moi'))));
      await waitFor(() => c.last('state')?.queue?.length === 5, {what: '1 en peinture + 5 en attente'});
      assert.equal(c.last('state').prioriteAbonne, attendu ?? 0);
      await srv.frame(F.frame(F.follow(user(156))));          // le 6e s'abonne
      await waitFor(() => c.of('abonne').length === 1, {what: 'merci à l’abonné'});
      const m = c.of('abonne')[0];
      await sleep(200);
      const ordre = c.last('state').queue.map((w) => w.pseudo);
      if (attendu) {assert.deepEqual([m.places, m.rang], [3, 3]); assert.equal(ordre.indexOf('fan_156'), 1, ordre.join(','));}
      else {assert.equal(m.places, undefined); assert.equal(ordre.indexOf('fan_156'), 4, 'aucun passe-droit par défaut');}
    } finally {c.close(); await srv.stop();}
  }
});

async function srv0(args, opts) {return startServer(args, opts);}
