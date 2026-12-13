// render-pipeline — stills de contrôle aux frames clés (un seul bundle, rendu parallèle).
// Usage : node scripts/stills.mjs --comp Video01 --seconds 0.5,2.5,5,9,13,16,19 [--safe] [--out stills] [--props props.json]
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const comp = arg('comp', 'Video01');
const out = arg('out', 'stills');
const fps = 30;
const frames = arg('frames') ? arg('frames').split(',').map(Number) : arg('seconds', '0.5,2.5,5,9,13,16,19').split(',').map((s) => Math.round(Number(s) * fps));
const props = { ...(arg('props') ? JSON.parse(fs.readFileSync(arg('props'), 'utf8')) : {}), safeZones: flag('safe') };
const CONTAINER = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const chromium = process.env.CHROMIUM_PATH || (fs.existsSync(CONTAINER) ? CONTAINER : undefined); // sinon : navigateur téléchargé par Remotion

fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: comp, inputProps: props, browserExecutable: chromium, chromiumOptions: { gl: 'swangle' } });
const t0 = Date.now();
const queue = [...frames];
const worker = async () => {
  while (queue.length) {
    const f = queue.shift();
    const file = path.join(out, `${comp}-f${String(f).padStart(4, '0')}${props.safeZones ? '-safe' : ''}.jpg`);
    await renderStill({ serveUrl, composition, frame: f, output: file, inputProps: props, imageFormat: 'jpeg', jpegQuality: 90, browserExecutable: chromium, chromiumOptions: { gl: 'swangle' }, timeoutInMilliseconds: 180000 });
    console.log(`✓ ${file} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
};
await Promise.all(Array.from({ length: Number(arg('jobs', 3)) }, worker));
