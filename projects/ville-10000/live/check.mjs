// Diagnostic de la machine pour le live « La Grande Place » : est-ce que tout tourne ICI ?
//   npm run live:check            vérifications + essai à blanc (portrait, serveur, file, registre) + réseau (TikTok, Claude)
//   node live/check.mjs --rapide  sans essai à blanc ni réseau (utilisé par le lanceur)
// Chaque point donne un verdict (✓ ok, ⚠ attention, ✗ bloquant) et, si besoin, la solution en clair.
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import {fork, spawnSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {loadConfig} from './core/config.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE_MIN = [20, 10], NODE_OK = 22;

const portFree = (port, host = '127.0.0.1') => new Promise((res) => {
  const s = net.createServer();
  s.once('error', (e) => res(e.code === 'EADDRINUSE' ? 'occupe' : `erreur ${e.code}`));
  s.listen(port, host, () => s.close(() => res('libre')));
});
async function liveAlreadyRunning(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/health`, {signal: AbortSignal.timeout(800)});
    const j = await r.json();
    return j?.ok ? j : null;
  } catch {return null;}
}
const freePort = () => new Promise((res) => {const s = net.createServer(); s.listen(0, '127.0.0.1', () => {const p = s.address().port; s.close(() => res(p));});});
const has = (cmd, args = ['-version']) => {try {return spawnSync(cmd, args, {stdio: 'ignore', timeout: 5000, shell: process.platform === 'win32'}).status === 0;} catch {return false;}};

/**
 * @param {{root?: string, essai?: boolean, reseau?: boolean, port?: number, deps?: object}} o
 * @returns {Promise<Array<{id: string, niveau: 'ok'|'info'|'warn'|'err', titre: string, detail?: string, solution?: string}>>}
 */
export async function runChecks({root = ROOT, configDir, env = process.env, essai = true, reseau = false, port, deps = {}} = {}) {
  const out = [];
  const add = (id, niveau, titre, detail, solution) => {out.push({id, niveau, titre, ...(detail ? {detail} : {}), ...(solution ? {solution} : {})}); return niveau;};

  // 1. Node.js
  const [maj, min] = process.versions.node.split('.').map(Number);
  if (maj > NODE_MIN[0] || (maj === NODE_MIN[0] && min >= NODE_MIN[1])) {
    if (maj >= NODE_OK) add('node', 'ok', `Node.js ${process.versions.node}`);
    else add('node', 'warn', `Node.js ${process.versions.node} : fonctionne, mais la version ${NODE_OK} LTS est recommandée`, null, 'Installe la version LTS sur https://nodejs.org');
  } else add('node', 'err', `Node.js ${process.versions.node} est trop ancien (minimum ${NODE_MIN.join('.')})`, null, `Installe la version ${NODE_OK} LTS sur https://nodejs.org puis relance.`);

  // 2. Machine
  const ram = os.totalmem() / 2 ** 30;
  add('machine', ram < 4 ? 'warn' : 'info', `${({win32: 'Windows', darwin: 'macOS', linux: 'Linux'})[process.platform] ?? process.platform} ${os.release()} (${process.arch}), ${os.cpus().length} cœurs, ${ram.toFixed(1)} Go de mémoire`,
    ram < 4 ? 'moins de 4 Go : ferme les autres programmes pendant le live' : null);

  // 3. Modules installés pour CET ordinateur (sharp contient un programme compilé propre à chaque système)
  const missing = [];
  for (const m of ['ws', 'zod', 'tiktok-live-connector', '@anthropic-ai/sdk']) {
    try {await import(m);} catch {missing.push(m);}
  }
  let sharpOk = false;
  try {
    const sharp = (await import('sharp')).default;
    const png = await sharp({create: {width: 8, height: 8, channels: 3, background: '#ffc24a'}}).png().toBuffer();
    sharpOk = png.length > 0;
  } catch (e) {missing.push(`sharp (${String(e?.message ?? e).split('\n')[0].slice(0, 120)})`);}
  if (missing.length) add('modules', 'err', `Modules manquants : ${missing.join(', ')}`,
    'l’installation n’est pas allée au bout (disque plein, coupure internet) ou les modules viennent d’un autre ordinateur',
    'Double-clique sur REPARER-L-INSTALLATION (supprime et réinstalle tout), ou relance simplement LANCER-LE-LIVE qui réinstalle désormais tout seul. Ne copie jamais node_modules d’un ordinateur à un autre.');
  else add('modules', 'ok', 'Modules installés (traitement d’image sharp opérationnel)');

  // 4. Scène 3D construite
  const dist = path.join(root, 'live/scene/dist/index.html');
  if (fs.existsSync(dist)) add('scene', 'ok', 'Scène 3D prête');
  else add('scene', 'warn', 'Scène 3D pas encore construite', null, 'Le lanceur la construit tout seul ; sinon : npm run live:build');

  // 5. Réglages et clés
  const cfg = loadConfig({liveDir: configDir ?? path.join(root, 'live'), env});
  const p = port ?? cfg.settings.port;
  for (const w of cfg.warnings) add('reglages', 'warn', `Réglages : ${w}`, null, 'Corrige live/reglages.json (ou supprime-le : il sera recréé).');
  if (cfg.settings.tiktok) add('tiktok', 'ok', `Compte TikTok : @${cfg.settings.tiktok}`);
  else add('tiktok', 'info', 'Compte TikTok pas encore réglé', 'le lanceur te le demandera au premier live (choix 2)');
  add('objectif', 'info', `Objectif d'abonnés par live : ${cfg.settings.objectif} (puis +${cfg.settings.palier} à chaque palier)`);
  const key = cfg.env.ANTHROPIC_API_KEY;
  let claudeLevel;
  if (!key) claudeLevel = add('claude', 'warn', 'Pas de clé Claude : les photos ne seront pas vérifiées automatiquement',
    'le live fonctionne quand même ; garde le bouton « Effacer maintenant » de la régie sous la main', 'Colle ta clé dans live/cles.txt (voir le mode d’emploi).');
  else claudeLevel = add('claude', 'ok', `Clé Claude trouvée (${env.ANTHROPIC_API_KEY ? 'variable d’environnement' : path.basename(cfg.sources.cles ?? '')})`);

  // 6. Port réseau local
  const running = await liveAlreadyRunning(p);
  if (running) add('port', 'warn', `Un live tourne déjà sur le port ${p} (${running.mode})`, `régie : http://localhost:${p}/control`, 'Utilise la fenêtre déjà ouverte, ou ferme-la avant d’en relancer un.');
  else {
    const st = await portFree(p);
    if (st === 'libre') add('port', 'ok', `Port ${p} libre`);
    else add('port', 'err', `Le port ${p} est utilisé par un autre programme (${st})`, null, `Mets « "port": ${p + 1} » dans live/reglages.json.`);
  }

  // 6 bis. Place sur le disque (installation, registre, bilans)
  const {diskCheck} = await import('./preinstall.mjs');
  const dk = diskCheck(root, deps.statfs ? {statfs: deps.statfs} : {});
  if (dk.freeMb === null) add('place', 'info', 'Place libre sur le disque : inconnue');
  else if (dk.freeMb < 100) add('place', 'err', `Disque ${dk.drive} presque plein : ${dk.freeMb} Mo libres`, 'le registre des habitants pourrait ne plus s’écrire', 'Vide la Corbeille ou supprime des fichiers inutiles (au moins 250 Mo libres conseillés).');
  else if (!dk.ok) add('place', 'warn', `Peu de place sur le disque ${dk.drive} : ${dk.freeMb} Mo libres`, null, 'Libère de la place (250 Mo libres conseillés).');
  else add('place', 'ok', `Place sur le disque ${dk.drive} : ${dk.freeMb >= 10000 ? `${Math.round(dk.freeMb / 1000)} Go` : `${dk.freeMb} Mo`} libres`);

  // 7. Écriture sur le disque (registre des habitants)
  for (const d of ['data', 'out']) {
    try {
      fs.mkdirSync(path.join(root, d), {recursive: true});
      const f = path.join(root, d, `.ecriture-${process.pid}`);
      fs.writeFileSync(f, 'ok'); fs.rmSync(f);
    } catch (e) {add('disque', 'err', `Impossible d’écrire dans le dossier « ${d} » (${e.code ?? e.message})`, null, 'Déplace le dossier du live dans « Documents » (pas dans « Programmes » ni sur une clé en lecture seule).');}
  }
  if (!out.some((r) => r.id === 'disque')) add('disque', 'ok', 'Écriture sur le disque possible');

  // 8. Essai à blanc : vrai calcul de portrait en thread + vrai serveur + file + registre (dans out/live-test, jamais data/)
  if (essai && sharpOk && !missing.length) {
    try {
      const {PortraitPool} = await import('./core/portrait-pool.mjs');
      const pool = new PortraitPool(1);
      const photo = fs.readFileSync(path.join(root, 'live/tests/fixtures/selfie.jpg'));
      const t0 = Date.now();
      const r = await Promise.race([pool.run(photo), new Promise((_, j) => setTimeout(() => j(new Error('plus de 20 s')), 20000).unref())]);
      const ms = Date.now() - t0;
      if (!r?.png) throw new Error(r?.secours ?? 'pas de portrait');
      add('portrait', ms > 4000 ? 'warn' : 'ok', `Portrait graffiti calculé en ${ms} ms${pool.broken ? ' (sans threads)' : ''}`, ms > 4000 ? 'machine lente : le rythme s’adapte, mais ferme les programmes lourds' : null);
    } catch (e) {add('portrait', 'err', `Calcul du portrait impossible : ${e?.message ?? e}`, null, 'Supprime node_modules et relance l’installation.');}
    try {
      const ms = await dryRunServer(root, deps);
      add('serveur', 'ok', `Essai à blanc réussi : serveur, file d’attente, peinture et registre (${(ms / 1000).toFixed(1)} s)`);
    } catch (e) {add('serveur', 'err', `L’essai à blanc du serveur a échoué : ${e?.message ?? e}`, null, 'Envoie ce message tel quel pour obtenir de l’aide.');}
  }

  // 9. Réseau (facultatif) : Claude et TikTok
  if (reseau) {
    if (key && claudeLevel === 'ok') {
      try {
        const {default: Anthropic} = await import('@anthropic-ai/sdk');
        const c = new Anthropic({apiKey: key, maxRetries: 0, timeout: 10000, ...(env.ANTHROPIC_BASE_URL ? {baseURL: env.ANTHROPIC_BASE_URL} : {})});
        await c.models.list({limit: 1});
        add('claude-reseau', 'ok', 'Claude répond : la clé est valide (vérification gratuite)');
      } catch (e) {
        const st = e?.status;
        if (st === 401 || st === 403) add('claude-reseau', 'err', `Clé Claude refusée (${st})`, null, 'Recopie la clé depuis console.anthropic.com dans live/cles.txt.');
        else add('claude-reseau', 'warn', `Claude injoignable : ${String(e?.message ?? e).slice(0, 120)}`, 'le live passera en graffeur local si ça persiste', 'Vérifie ta connexion internet, un pare-feu ou un VPN.');
      }
    }
    if (cfg.settings.tiktok) {
      const {isLive} = await import('./sources/tiktok.mjs');
      const r = await (deps.isLive ?? isLive)(cfg.settings.tiktok, {signApiKey: cfg.env.EULER_API_KEY});
      if (r.ok) add('tiktok-reseau', r.live ? 'ok' : 'info', r.live ? `@${cfg.settings.tiktok} est en live : prêt à se connecter` : `TikTok répond ; @${cfg.settings.tiktok} n’est pas en live en ce moment`,
        r.live ? null : 'normal si tu n’as pas encore lancé ton live');
      else add('tiktok-reseau', 'warn', `TikTok injoignable depuis cette machine : ${r.error}`, 'le connecteur n’est pas officiel : TikTok peut le bloquer ou le casser',
        'Vérifie ta connexion (pas de VPN), puis mets à jour : npm install tiktok-live-connector@latest. Sinon : ajout manuel depuis la régie.');
    }
  }

  // 10. Vidéos d'épisodes (facultatif, pas nécessaire au live)
  const ff = has('ffmpeg'), py = has(process.platform === 'win32' ? 'python' : 'python3', ['--version']);
  add('videos', 'info', `Vidéos d'épisodes (facultatif) : ffmpeg ${ff ? '✓' : '✗'} · Python ${py ? '✓' : '✗'}`,
    ff && py ? null : 'inutile pour le live ; nécessaire seulement pour « npm run episode »');
  return out;
}

/** Démarre un vrai serveur en mode test sur un port libre, fait peindre un habitant ajouté par la régie, puis l'arrête. */
async function dryRunServer(root, {timeoutMs = 30000} = {}) {
  const t0 = Date.now();
  const p = await freePort();
  const dir = path.join(root, `out/live-test/diagnostic-${process.pid}`);
  const cle = 'diagnostic-' + process.pid;
  const proc = fork(path.join(root, 'live/server.mjs'), ['--test-mode', '--port', String(p), '--registry', path.relative(root, path.join(dir, 'residents.json')), '--rythme', 'test', '--cle', cle],
    {cwd: root, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: {...process.env, ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: ''}});
  const logs = [];
  proc.stdout.on('data', (d) => logs.push(String(d))); proc.stderr.on('data', (d) => logs.push(String(d)));
  const timer = setTimeout(() => proc.kill(), timeoutMs);
  try {
    await new Promise((res, rej) => {proc.on('message', (m) => m?.ready && res()); proc.on('exit', (c) => rej(new Error(`serveur arrêté (code ${c}) ${logs.join('').slice(-300)}`)));});
    const {default: WebSocket} = await import('ws');
    const ws = new WebSocket(`ws://127.0.0.1:${p}/ws?cle=${cle}`);
    await new Promise((res, rej) => {ws.on('open', res); ws.on('error', rej);});
    const painted = new Promise((res, rej) => {
      ws.on('message', (b) => {const m = JSON.parse(String(b)); if (m.type === 'state' && m.recent?.some((r) => r.pseudo === 'essai_diagnostic')) res();});
      setTimeout(() => rej(new Error('la peinture n’a pas abouti en 20 s')), 20000).unref();
    });
    ws.send(JSON.stringify({cmd: 'add', pseudo: 'essai_diagnostic'}));
    await painted;
    ws.close();
    const h = await (await fetch(`http://127.0.0.1:${p}/health`)).json();
    if (h.habitants !== 1) throw new Error(`registre inattendu (${h.habitants} habitant(s))`);
    return Date.now() - t0;
  } finally {
    clearTimeout(timer);
    if (proc.exitCode === null) {proc.kill('SIGTERM'); await new Promise((r) => proc.once('exit', r));}
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

const COLORS = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, s) => (COLORS ? `\x1b[${code}m${s}\x1b[0m` : s);
const ICON = {ok: c(32, '✓'), info: c(36, '•'), warn: c(33, '⚠'), err: c(31, '✗')};
export function printReport(rs, {quiet = false} = {}) {
  for (const r of rs) {
    if (quiet && (r.niveau === 'ok' || r.niveau === 'info')) continue;
    console.log(` ${ICON[r.niveau]} ${r.titre}${r.detail ? c(90, ` — ${r.detail}`) : ''}`);
    if (r.solution && (r.niveau === 'warn' || r.niveau === 'err')) console.log(`     ${c(1, '→')} ${r.solution}`);
  }
  const err = rs.filter((r) => r.niveau === 'err').length, warn = rs.filter((r) => r.niveau === 'warn').length;
  return {err, warn};
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const rapide = process.argv.includes('--rapide');
  console.log(`\nLa Grande Place — diagnostic de cette machine${rapide ? ' (rapide)' : ''}\n`);
  const rs = await runChecks({essai: !rapide, reseau: process.argv.includes('--reseau')});
  const {err, warn} = printReport(rs);
  console.log(err ? c(31, `\n✗ ${err} point(s) bloquant(s) : suis les flèches → ci-dessus.\n`)
    : c(32, `\n✓ Cette machine peut faire tourner le live${warn ? ` (${warn} point(s) à surveiller)` : ''}.`) + (rapide ? '\n' : `\n  Reste à vérifier à l'œil : la fluidité de l'écran (« Écran : … img/s » dans la régie, pendant la répétition).\n`));
  process.exit(err ? 1 : 0);
}
