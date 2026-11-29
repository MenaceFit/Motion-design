// Son du live : SFX synthétisés de la série (audio/sfx) + boucle musicale, via Web Audio.
// Navigateur classique : un clic débloque le son. OBS (source navigateur) : lecture automatique.
const NAMES = ['pop', 'pop_hi', 'boing', 'tick', 'hop', 'chime', 'shimmer', 'whoosh_long', 'swish', 'blip'];
let ctx: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();
let master: GainNode | null = null;
let failures = 0;
const muted = new URLSearchParams(location.search).get('son') === '0';

async function load(name: string, url: string) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    buffers.set(name, await ctx!.decodeAudioData(await r.arrayBuffer()));
  } catch {failures++;}
}
export const sound = {
  init() {
    if (ctx || muted) return;
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    NAMES.forEach((n) => load(n, `/audio/sfx/${n}.wav`));
    load('music', '/audio/musique-nuit-96bpm-boucle20s.mp3').then(() => {
      const b = buffers.get('music'); if (!b || !ctx || !master) return;
      const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
      const g = ctx.createGain(); g.gain.value = 0.3; src.connect(g).connect(master); src.start();
    });
  },
  loaded: () => ({ok: buffers.size, failed: failures, state: ctx?.state ?? (muted ? 'muet' : 'absent')}),
  get blocked() {return !!ctx && ctx.state === 'suspended';},
  resume() {ctx?.resume();},
  play(name: string, gain = 1) {
    if (!ctx || !master || ctx.state !== 'running') return;
    const b = buffers.get(name); if (!b) return;
    const src = ctx.createBufferSource(); src.buffer = b;
    const g = ctx.createGain(); g.gain.value = gain; src.connect(g).connect(master); src.start();
  },
  /** cloche grave synthétisée (partiels inharmoniques, longue décroissance) : « bong » de Big Ben pour les objectifs */
  bell(gain = 0.5, f0 = 110) {
    if (!ctx || !master || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    for (const [r, a, d] of [[0.5, 0.6, 5], [1, 1, 4], [2.0, 0.55, 3], [2.4, 0.4, 2.2], [3.0, 0.3, 1.6], [4.2, 0.18, 1.0]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f0 * r;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * a / 3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.05);
    }
  },
  /** bombe de peinture : bruit filtré avec pulsations (pschhht… pschht) */
  spray(ms: number, gain = 0.12) {
    if (!ctx || !master || ctx.state !== 'running' || ms < 60) return;
    const n = Math.floor(ctx.sampleRate * ms / 1000);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {const t = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin(t * 9) ** 2) * Math.min(1, t * 20, (n - i) / ctx.sampleRate * 10);}
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(bp).connect(g).connect(master); src.start();
  },
};
