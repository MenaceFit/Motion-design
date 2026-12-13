// render-pipeline — UNE commande par épisode :  npm run episode -- --numero 2
//  1. ingère data/comments.json -> data/residents.json (nouveaux habitants = épisode N)
//  2. construit le minutage (shared/video01.mjs pour le n°1, shared/episode.mjs ensuite)
//  3. bande son (scripts/audio.py)  4. rendu Remotion  5. mux + finition -14 LUFS (tools/finish.sh)
//  6. QC (tools/qc_check.py)  7. stills de contrôle (+ variante zones de sécurité)  8. légende
// Options : --draft (demi-résolution, rapide) --no-render (audio + stills) --dry (n'écrit pas le registre)
//           --remix (réutilise l'image déjà rendue out/tmp-NN/silent.mp4 : nouvelle voix/son sans re-rendu)
//           --comments f.json --registry f.json --out dossier --concurrency 4
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runIngest} from './ingest.mjs';
import {V1, DURATION, FPS} from '../shared/video01.mjs';
import {buildEpisode} from '../shared/episode.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '../..');
process.chdir(ROOT);
const arg = (k, d) => {const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d;};
const flag = (k) => process.argv.includes(`--${k}`);
const numero = Number(arg('numero'));
if (!Number.isInteger(numero) || numero < 1) {console.error('Usage : npm run episode -- --numero <N>'); process.exit(1);}
const ep = String(numero).padStart(2, '0');
const OUT = arg('out', 'out');
const TMP = path.join(OUT, `tmp-${ep}`);
fs.mkdirSync(TMP, {recursive: true});
// Navigateur de rendu : celui du conteneur cloud s'il existe, sinon Remotion télécharge le sien au premier rendu (ton PC).
const CONTAINER_CHROMIUM = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const CHROMIUM = process.env.CHROMIUM_PATH || (fs.existsSync(CONTAINER_CHROMIUM) ? CONTAINER_CHROMIUM : '');
const env = {...process.env, ...(CHROMIUM ? {CHROMIUM_PATH: CHROMIUM} : {})};
// outils de finition et de QC : dans le zip (./tools) ou dans le dépôt Motion-design (../../tools)
const TOOLS = [path.join(ROOT, 'tools'), path.join(REPO, 'tools')].find((d) => fs.existsSync(path.join(d, 'qc_check.py'))) ?? path.join(REPO, 'tools');
const run = (cmd, args, opts = {}) => {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, {stdio: 'inherit', env, ...opts});
  if (r.status !== 0 && !opts.allowFail) {console.error(`✗ échec : ${cmd}`); process.exit(r.status ?? 1);}
  return r.status;
};

// ---------------------------------------------------------------- 1. habitants
const registryPath = arg('registry', 'data/residents.json');
let residents = [];
if (numero >= 2) {
  const {registry, added, rejected} = runIngest({comments: arg('comments', 'data/comments.json'), registry: registryPath,
    rejectedLog: arg('rejected', 'data/rejected.json'), episode: numero, dry: flag('dry')});
  // les habitants ingérés sans numéro d'épisode arrivent dans celui-ci
  for (const r of registry.residents) if (r.episode == null) r.episode = numero;
  if (!flag('dry')) fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n');
  residents = registry.residents.filter((r) => r.episode <= numero && !r.banni); // retirés en régie : jamais montrés
  console.log(`Habitants : +${added.length} nouveaux (épisode ${numero}) · ${rejected.length} écartés · total ${residents.length}`);
}

// ---------------------------------------------------------------- 2. minutage + props
let comp, props, tl, plan, keySeconds;
if (numero === 1) {
  comp = 'Video01'; props = {};
  plan = {fps: FPS, frames: DURATION, loop: true, seed: 1, sfx: V1.sfx, lamp: [...V1.lampFlickerOn, [100, 1], ...V1.lampFlickerOff], music: {bpm: V1.music.bpm, duck: V1.music.duck},
    voice: V1.voice, voice_dir: 'voix/video-01'};
  keySeconds = [0.5, 2.5, 5, 9, 13, 16, 19];
} else {
  comp = 'Episode'; props = {numero, residents};
  tl = buildEpisode(props);
  plan = {fps: FPS, frames: tl.frames, loop: false, seed: numero, sfx: tl.sfx, lamp: [], music: tl.music};
  const firstClose = tl.events.find((e) => e.close);
  keySeconds = [0.5, firstClose ? (firstClose.label + 8) / FPS : 2, (tl.frames - 150) / FPS, (tl.frames - 40) / FPS].filter((s) => s > 0 && s < tl.frames / FPS);
}
const propsPath = path.join(TMP, 'props.json');
fs.writeFileSync(propsPath, JSON.stringify(props));
fs.writeFileSync(path.join(TMP, 'audio-plan.json'), JSON.stringify(plan, null, 1));
fs.writeFileSync(path.join(TMP, 'events.json'), JSON.stringify(plan.sfx.filter((c) => !['whoosh_long', 'swish', 'warm_glow', 'shimmer'].includes(c.sfx)).map((c) => ({start: c.f / FPS, word: c.sfx}))));
console.log(`Composition ${comp} · ${(plan.frames / FPS).toFixed(1)} s · ${plan.sfx.length} SFX`);

// ---------------------------------------------------------------- 3. son
const wav = path.join(TMP, 'audio.wav');
run('python3', ['scripts/audio.py', path.join(TMP, 'audio-plan.json'), wav, '--stems', path.join(TMP, 'stems')]);

// ---------------------------------------------------------------- 4-6. rendu, finition, QC
const final = path.join(OUT, `video-${ep}.mp4`);
if (!flag('no-render')) {
  const silent = path.join(TMP, 'silent.mp4');
  const rargs = ['remotion', 'render', 'src/index.ts', comp, silent, `--props=${propsPath}`, `--concurrency=${arg('concurrency', '4')}`, '--muted'];
  if (flag('draft')) rargs.push('--scale=0.5');
  const t0 = Date.now();
  if (flag('remix') && !fs.existsSync(silent) && fs.existsSync(final)) // conteneur neuf : on repart de l'image du MP4 livré
    run('ffmpeg', ['-v', 'error', '-y', '-i', final, '-map', '0:v', '-c', 'copy', silent]);
  if (flag('remix') && fs.existsSync(silent)) console.log(`--remix : image réutilisée (${silent}), seul le son est refait`);
  else run('npx', rargs);
  console.log(`Rendu : ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  const mux = path.join(TMP, 'mux.mov');
  run('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'pcm_s24le', '-shortest', mux]);
  run('bash', [path.join(TOOLS, 'finish.sh'), mux, final]);
  const qc = run('python3', [path.join(TOOLS, 'qc_check.py'), final, '--fps', '30', '--target', flag('draft') ? '540x960' : '1080x1920', '--events', path.join(TMP, 'events.json')], {allowFail: true});
  if (qc !== 0) console.error('⚠ QC en échec : ne pas publier avant correction (voir rapport ci-dessus).');
}

// ---------------------------------------------------------------- 7. stills de contrôle
const stillsDir = path.join(OUT, `video-${ep}-stills`);
const sec = keySeconds.map((s) => s.toFixed(2)).join(',');
run('node', ['scripts/stills.mjs', '--comp', comp, '--seconds', sec, '--out', stillsDir, '--props', propsPath, '--jobs', '3']);
run('node', ['scripts/stills.mjs', '--comp', comp, '--seconds', sec, '--out', stillsDir, '--props', propsPath, '--jobs', '3', '--safe']);

// ---------------------------------------------------------------- 8. légende
const tags = '#VilleDes10000 #Animation3D #LowPoly #CommenteTonPseudo #CityBuilder';
let legend;
if (numero === 1) legend = `Cette ville est vide. Commente ton pseudo pour devenir l'habitant n°1 🏠\n\n${tags}\n`;
else if (tl.K === 0) legend = `Toujours personne… Commente ton pseudo pour devenir l'habitant n°${tl.total + 1} 🏠\n\n${tags}\n`;
else legend = `${tl.K} nouve${tl.K > 1 ? 'aux habitants' : 'l habitant'} ! La ville compte ${tl.total} / 10 000 habitants. Commente ton pseudo pour devenir le n°${tl.total + 1} 🏠\n\n${tags}\n`;
fs.writeFileSync(path.join(OUT, `video-${ep}-legende.txt`), legend);
console.log(`\n✓ Épisode ${numero} : ${final}\n  légende : ${path.join(OUT, `video-${ep}-legende.txt`)}\n  stills  : ${stillsDir}/`);
