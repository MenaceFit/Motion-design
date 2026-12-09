// Mesure de fluidité de la scène du live (Londres, 1080×1920) : images/s et ms par image (script, styles, mise en page),
// processeur ralenti ×4 pour simuler un PC modeste. PAUSE='<sélecteur CSS>' met en pause des animations (diagnostic).
//   node scripts/perf-scene.mjs
import {chromium} from 'playwright';
import {startServer, waitFor, sleep} from '../live/tests/helpers.mjs';
const srv = await startServer(['--rythme', 'normal']);
const b = await chromium.launch({args: ['--window-size=1080,1920', '--hide-scrollbars']});
const p = await b.newPage({viewport: {width: 1080, height: 1920}});
await p.goto(`${srv.url}/?fenetre&demo=1`);
await waitFor(() => p.evaluate(() => window.__live?.online), {timeout: 30000});
await sleep(6000);
if (process.env.PAUSE) await p.addStyleTag({content: process.env.PAUSE + ' { animation-play-state: paused !important; }'});
const cdp = await p.context().newCDPSession(p);
await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
await cdp.send('Performance.enable');
const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
const r = await p.evaluate(() => new Promise((res) => {const d = []; let last = performance.now(); const t0 = last; const f = () => {const n = performance.now(); d.push(n - last); last = n; if (n - t0 < 8000) requestAnimationFrame(f); else res(d);}; requestAnimationFrame(f);}));
const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
const d = (k) => +((m1[k] - m0[k]) * 1000 / r.length).toFixed(2);
console.log('ms par image :', JSON.stringify({script: d('ScriptDuration'), layout: d('LayoutDuration'), style: d('RecalcStyleDuration'), tache: d('TaskDuration'), nodes: m1.Nodes, layoutCount: m1.LayoutCount - m0.LayoutCount, styleCount: m1.RecalcStyleCount - m0.RecalcStyleCount}));
r.sort((a, b) => a - b);
const moy = r.reduce((a, b) => a + b, 0) / r.length;
console.log(JSON.stringify({ips: +(1000 / moy).toFixed(1), mediane: +r[r.length >> 1].toFixed(1), p95: +r[Math.floor(r.length * 0.95)].toFixed(1), sur33ms: r.filter((x) => x > 33.4).length, n: r.length}));
await b.close(); await srv.stop();
