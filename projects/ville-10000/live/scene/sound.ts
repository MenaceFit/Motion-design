// Son du live : SFX synthétisés de la série (audio/sfx) + boucle musicale, via Web Audio.
// Navigateur classique : un clic débloque le son. OBS (source navigateur) : lecture automatique.
const NAMES = ['pop', 'pop_hi', 'boing', 'tick', 'hop', 'chime', 'shimmer', 'whoosh_long', 'swish', 'blip',
  // atelier du gentleman (tools/sfx_atelier.py, sons originaux)
  'pinceau1', 'pinceau2', 'pinceau3', 'tapote', 'pas1', 'pas2', 'harpe', 'cadre', 'rideau', 'ting', 'bravo'];
// musiques de fond (tools/musique_atelier.py) : une valse feutrée par scène, en fondu enchaîné
const MUSIQUES: Record<string, string> = {nuit: '/audio/musique-atelier-nuit.mp3', coucher: '/audio/musique-atelier-coucher.mp3', neige: '/audio/musique-atelier-neige.mp3'};
const VOL_MUSIQUE = 0.34;
let piste: {nom: string; src: AudioBufferSourceNode; g: GainNode} | null = null;
let musiqueVoulue = 'nuit';
let ctx: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();
let master: GainNode | null = null;
let failures = 0;
let musicGain: GainNode | null = null;
let voice: {src: AudioBufferSourceNode; an: AnalyserNode; data: Float32Array} | null = null;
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
    // chaîne de sortie : compresseur doux (homogène) puis limiteur (aucune saturation quand voix + musique + SFX se superposent)
    master = ctx.createGain(); master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.25;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    const sortie = ctx.createGain(); sortie.gain.value = 0.92;
    master.connect(comp).connect(lim).connect(sortie).connect(ctx.destination);
    NAMES.forEach((n) => load(n, `/audio/sfx/${n}.wav`));
    musicGain = ctx.createGain(); musicGain.gain.value = 1; musicGain.connect(master);   // bus musique (baissé pendant la voix)
    sound.musique(musiqueVoulue);
  },
  /** décode un fichier audio (voix) ; null si impossible */
  async decode(url: string): Promise<AudioBuffer | null> {
    if (!ctx) return null;
    try {const r = await fetch(url); if (!r.ok) return null; return await ctx.decodeAudioData(await r.arrayBuffer());} catch {return null;}
  },
  /** joue une réplique : coupe la précédente, baisse la musique pendant qu'il parle, mesure le volume (bouche) */
  say(b: AudioBuffer, gain = 1) {
    if (!ctx || !master || ctx.state !== 'running') return false;
    try {voice?.src.stop();} catch {}
    const src = ctx.createBufferSource(); src.buffer = b;
    const g = ctx.createGain(); g.gain.value = gain;
    const an = ctx.createAnalyser(); an.fftSize = 512;
    src.connect(g).connect(an).connect(master);
    const t = ctx.currentTime;
    if (musicGain) {musicGain.gain.cancelScheduledValues(t); musicGain.gain.setTargetAtTime(0.35, t, 0.08); musicGain.gain.setTargetAtTime(1, t + b.duration + 0.2, 0.4);}
    const v = {src, an, data: new Float32Array(an.fftSize)}; voice = v;
    src.onended = () => {if (voice === v) voice = null;};
    src.start();
    return true;
  },
  /** volume instantané de la voix, 0..1 */
  level() {
    if (!voice) return 0;
    voice.an.getFloatTimeDomainData(voice.data);
    let e = 0; for (const x of voice.data) e += x * x;
    return Math.min(1, Math.sqrt(e / voice.data.length) * 5);
  },
  get ctxState() {return ctx?.state ?? 'absent';},
  /** change la musique de fond (fondu enchaîné de 2,5 s) ; charge la piste à la demande */
  async musique(nom: string) {
    musiqueVoulue = nom;
    if (!ctx || !musicGain || piste?.nom === nom) return;
    const cle = `musique-${nom}`;
    if (!buffers.has(cle)) await load(cle, MUSIQUES[nom] ?? MUSIQUES.nuit);
    const b = buffers.get(cle);
    if (!b || !ctx || !musicGain || musiqueVoulue !== nom || piste?.nom === nom) return;
    const t = ctx.currentTime;
    if (piste) {const old = piste; old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + 2.5); setTimeout(() => {try {old.src.stop();} catch {}}, 2800);}
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(VOL_MUSIQUE, t + 2.5);
    src.connect(g).connect(musicGain); src.start(t);
    piste = {nom, src, g};
  },
  get musiqueActuelle() {return piste?.nom ?? null;},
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
