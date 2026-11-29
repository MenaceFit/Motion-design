// Lanceur du live « La Grande Place » : appelé par LANCER-LE-LIVE.bat (Windows), LANCER-LE-LIVE.command (Mac),
// lancer-le-live.sh (Linux), ou « npm run lancer ». Menu en français, aucune commande à taper.
//   1. vérifie la machine (rapide)   2. construit la scène si besoin   3. menu : répétition / live / diagnostic complet
//   4. démarre le serveur, ouvre la régie (et la scène en répétition), REDÉMARRE le serveur s'il plante (la file reprend
//      grâce au journal), s'arrête proprement avec Ctrl+C.
// Options (tests, utilisateurs avancés) : --mode sim|live|check  --user <pseudo>  --port <n>  --no-open  --duree <s>
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import {fork, spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runChecks, printReport} from './check.mjs';
import {loadConfig, saveSettings, normalizeTikTok, KEY_TEMPLATE} from './core/config.mjs';
import {openCaptureWindow} from './core/fenetre.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = path.join(ROOT, 'live');
const argv = process.argv.slice(2);
const arg = (k) => {const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined;};
const COLORS = process.stdout.isTTY && !process.env.NO_COLOR;
const c = (code, s) => (COLORS ? `\x1b[${code}m${s}\x1b[0m` : s);
const say = (s = '') => console.log(s);

export function openUrl(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {const p = spawn(cmd, args, {detached: true, stdio: 'ignore', windowsHide: true}); p.on('error', () => {}); p.unref();} catch {}
}

async function ask(q) {
  if (!process.stdin.isTTY && !process.env.LANCER_STDIN) return '';
  const rl = readline.createInterface({input: process.stdin, output: process.stdout});
  try {return (await rl.question(q)).trim();} finally {rl.close();}
}

async function buildScene() {
  say(c(36, '• Construction de la scène 3D (une seule fois, ~30 s)…'));
  let build;
  try {({build} = await import('vite'));} catch {
    // installation légère (live seul) : l'outil de construction n'est pas installé ; la scène est livrée construite dans le zip
    throw new Error('la scène 3D (live/scene/dist) manque et l’outil de construction n’est pas installé.\n'
      + '  → Retélécharge le zip complet (la scène y est déjà construite), ou installe tout : « npm ci » puis « npm run live:build ».');
  }
  await build({configFile: path.join(LIVE, 'scene/vite.config.mjs'), logLevel: 'warn'});
  say(c(32, '✓ Scène construite'));
}

function ensureUserFiles() {
  // fichiers que l'utilisateur modifie : créés au premier lancement, jamais écrasés ensuite
  if (!fs.existsSync(path.join(LIVE, 'reglages.json'))) saveSettings(LIVE, {});
  if (!['cles.txt', 'cles.txt.txt', 'clés.txt', '.env'].some((f) => fs.existsSync(path.join(LIVE, f)))) fs.writeFileSync(path.join(LIVE, 'cles.txt'), KEY_TEMPLATE);
}

/** Démarre le serveur et le relance s'il plante (5 fois max en 10 min). Résout quand il s'arrête pour de bon. */
function supervise(serverArgs, {onReady}) {
  return new Promise((resolve) => {
    let stopping = false, child = null, crashes = [], firstReady = true;
    const start = (restart = false) => {
      // après un plantage : --reprise (même en répétition, la file n'est pas remise à zéro)
      child = fork(path.join(LIVE, 'server.mjs'), restart ? [...serverArgs, '--reprise'] : serverArgs, {cwd: ROOT, stdio: ['inherit', 'inherit', 'inherit', 'ipc']});
      child.on('message', (m) => {if (m?.ready) {onReady(m, firstReady); firstReady = false;}});
      child.on('exit', (code, signal) => {
        if (stopping || code === 0) return resolve(code ?? 0);
        if (code === 2) return resolve(2); // erreur de démarrage (port occupé…) : relancer ne servirait à rien
        const now = Date.now();
        crashes = crashes.filter((t) => now - t < 10 * 60000).concat(now);
        if (crashes.length > 5) {say(c(31, '✗ Le serveur s’est arrêté 6 fois en 10 minutes : arrêt. Envoie le journal ci-dessus pour obtenir de l’aide.')); return resolve(1);}
        say(c(33, `⚠ Le serveur s’est arrêté (${signal ?? `code ${code}`}) : redémarrage dans 2 s. La file d’attente reprend où elle en était.`));
        setTimeout(() => start(true), 2000);
      });
    };
    const stop = () => {if (stopping) return; stopping = true; if (child?.exitCode === null) child.kill('SIGINT');};
    process.on('SIGINT', stop); process.on('SIGTERM', stop); process.on('SIGHUP', stop);
    if (arg('duree')) setTimeout(stop, Number(arg('duree')) * 1000).unref();
    start();
  });
}

async function main() {
  say(c(1, '\n  🎨  LA GRANDE PLACE — live TikTok interactif\n'));
  ensureUserFiles();
  // 1. vérification rapide (sans réseau ni essai à blanc : quelques dixièmes de seconde)
  const rs = await runChecks({essai: false, reseau: false, port: arg('port') ? Number(arg('port')) : undefined});
  const portRunning = rs.find((r) => r.id === 'port' && r.niveau === 'warn');
  const {err} = printReport(rs, {quiet: true});
  if (portRunning) {
    const p = Number(arg('port') ?? loadConfig({liveDir: LIVE}).settings.port);
    say(c(33, `\n  Un live tourne déjà : j'ouvre sa régie (http://localhost:${p}/control).`));
    if (!argv.includes('--no-open')) openUrl(`http://localhost:${p}/control`);
    return 0;
  }
  if (err) {say(c(31, '\n✗ Corrige le(s) point(s) ci-dessus puis relance.')); return 1;}
  if (!fs.existsSync(path.join(LIVE, 'scene/dist/index.html'))) await buildScene();

  // 2. choix
  let mode = arg('mode');
  const cfg = loadConfig({liveDir: LIVE, argv});
  if (!mode) {
    say(`  Que veux-tu faire ?\n`);
    say(`    ${c(1, '1')}  Répétition : faux abonnés de test (rien n'est ajouté à la vraie ville)`);
    say(`    ${c(1, '2')}  Live TikTok${cfg.settings.tiktok ? ` : @${cfg.settings.tiktok}` : ''}`);
    say(`    ${c(1, '3')}  Vérifier ma machine (diagnostic complet, ~10 s)`);
    say(`    ${c(1, '4')}  Quitter\n`);
    mode = {1: 'sim', 2: 'live', 3: 'check'}[await ask('  Ton choix (1, 2, 3 ou 4) : ')] ?? 'quit';
  }
  if (mode === 'quit') return 0;
  if (mode === 'check') {
    say('');
    const all = await runChecks({essai: true, reseau: true});
    const r = printReport(all);
    say(r.err ? c(31, `\n✗ ${r.err} point(s) bloquant(s).`) : c(32, '\n✓ Cette machine peut faire tourner le live.'));
    say('  Reste à vérifier à l’œil pendant la répétition : « Écran : … img/s » dans la régie (30 ou plus).');
    return r.err ? 1 : 0;
  }
  const serverArgs = [];
  if (arg('port')) serverArgs.push('--port', arg('port'));
  if (mode === 'sim') serverArgs.push('--simulate');
  if (mode === 'live') {
    let user = cfg.settings.tiktok;
    if (!user) {
      user = normalizeTikTok(await ask('  Ton pseudo TikTok (sans @) : '));
      if (!user) {say(c(31, '  Pseudo invalide (lettres, chiffres, point et _ seulement). Tu peux aussi l’écrire dans live/reglages.json.')); return 1;}
      saveSettings(LIVE, {tiktok: user});
      say(c(32, `  ✓ Enregistré dans live/reglages.json : @${user}`));
    }
    serverArgs.push('--user', user);
    say(c(33, `\n  Lance d'abord ton live sur TikTok (LIVE Studio ou l'appli), puis garde cette fenêtre ouverte.`));
  }
  const open = !argv.includes('--no-open') && cfg.settings.ouvrirNavigateur;
  const code = await supervise(serverArgs, {onReady: ({port}, first) => {
    const base = `http://localhost:${port}`;
    if (!first) return;
    say(c(32, `\n  ✓ C'est parti !`));
    say(`    Régie (tes boutons)          : ${c(1, `${base}/control`)}`);
    say(`    Fenêtre de capture 9:16      : s'ouvre toute seule (« La Grande Place — live »)`);
    say(`      → TikTok LIVE Studio : Ajouter une source > Capture de fenêtre > « La Grande Place — live »`);
    say(`    OBS : source « Navigateur », ${base}/ , 1080 × 1920`);
    say(c(90, `    Pour arrêter : Ctrl+C dans cette fenêtre (tout est enregistré).\n`));
    if (open) {
      openUrl(`${base}/control`);
      setTimeout(() => {
        const r = openCaptureWindow(`${base}/?fenetre`, {profileDir: path.join(ROOT, 'out/fenetre-capture'), fallback: openUrl});
        if (!r.ok) say(c(33, `  ⚠ Fenêtre de capture : ${r.reason} ; la scène s'ouvre dans ton navigateur (cadre 9:16 centré).`));
      }, 800);
    }
  }});
  return code;
}

main().then((code) => process.exit(code ?? 0), (e) => {console.error(c(31, `\n✗ Erreur : ${e?.stack ?? e}`)); process.exit(1);});
