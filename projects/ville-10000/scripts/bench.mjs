// Mesure du coût de rendu par image (un seul navigateur, séquentiel). Usage : node scripts/bench.mjs 10,200,360,500 [variantes]
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import path from 'node:path';
const chromium = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const frames = (process.argv[2] ?? '10,200,360,500').split(',').map(Number);
const variants = JSON.parse(process.argv[3] ?? '{"default": {}}');
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const puppeteerInstance = await openBrowser('chrome', {browserExecutable: chromium, chromiumOptions: {gl: 'swangle'}});
for (const [name, q] of Object.entries(variants)) {
  const inputProps = {q};
  const composition = await selectComposition({serveUrl, id: 'Video01', inputProps, puppeteerInstance});
  for (const frame of frames) {
    const t = Date.now();
    await renderStill({serveUrl, composition, frame, output: `stills/tmp/bench-${name}-${frame}.jpg`, inputProps, puppeteerInstance});
    console.log(name, frame, ((Date.now() - t) / 1000).toFixed(1) + ' s');
  }
}
await puppeteerInstance.close();
