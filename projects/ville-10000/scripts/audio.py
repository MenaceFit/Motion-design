#!/usr/bin/env python3
"""La Ville des 10 000 — bande son d'un épisode (100 % synthétisée, originale, libre de droits).

Entrée : plan audio JSON produit par scripts/episode.mjs à partir du minutage partagé :
  {"fps":30, "frames":600, "loop":true, "seed":1,
   "sfx":[{"f":0,"sfx":"thump","gain":-6}, ...],
   "lamp":[[frame, niveau], ...],            # niveau du lampadaire héros (grésillement + bourdonnement)
   "music":{"bpm":96, "duck":[[frame, dB], ...]}}
Sortie : WAV stéréo 48 kHz 24 bits, durée exacte = frames / fps.

Musique : berceuse nocturne « cosy » en Fa majeur (pad chaud, boîte à musique, basse douce, balais),
8 mesures à 96 BPM = 20,0 s. En mode loop, la queue de réverb est repliée sur le début => boucle sans couture.
Ambiance : grillons (chirps synthétisés) très bas, pour la ville vide.

Usage : python3 scripts/audio.py plan.json out.wav [--stems dossier]
"""
import json, os, sys
import numpy as np
import soundfile as sf
from pedalboard import Pedalboard, Reverb, Delay, Compressor, Limiter, LowpassFilter, HighpassFilter, Chorus

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'tools'))
import sfx_synth as S  # pop, tick, whoosh, shimmer… (outil du dépôt, testé)

SR = 48000


def T(d):
    return np.arange(int(SR * d)) / SR


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, a, r, hold=0.0):
    a_n, r_n = max(1, int(a * SR)), max(1, int(r * SR))
    h_n = max(0, n - a_n - r_n)
    e = np.concatenate([np.linspace(0, 1, a_n), np.ones(h_n), np.exp(-np.linspace(0, 6, r_n))])
    return e[:n] if len(e) >= n else np.pad(e, (0, n - len(e)))


def place(buf, x, at, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= len(buf) or i + len(x) <= 0:
        return
    if i < 0:
        x = x[-i:]; i = 0
    x = x[: len(buf) - i]
    if buf.ndim == 1:
        buf[i:i + len(x)] += x * gain
    elif x.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        buf[i:i + len(x), 0] += x * gain * l * 1.414
        buf[i:i + len(x), 1] += x * gain * r * 1.414
    else:
        buf[i:i + len(x)] += x * gain


def board(x, *fx):
    return Pedalboard(list(fx))(x.astype(np.float32).T.copy(), SR).T if x.ndim == 2 else Pedalboard(list(fx))(x.astype(np.float32)[None, :], SR)[0]


# ------------------------------------------------------------------ SFX sur mesure
def thump(rng):
    t = T(0.45)
    f = 45 + 45 * np.exp(-t * 14)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    tr = S.lowpass(rng.standard_normal(len(t)), 900) * np.exp(-t * 80)
    return S.norm(np.tanh(1.6 * (body + 0.8 * tr)), -2)


def lamp_on(rng):
    t = T(0.5)
    tink = np.sin(2 * np.pi * 3150 * t) * np.exp(-t * 40) * 0.5 + np.sin(2 * np.pi * 4720 * t) * np.exp(-t * 55) * 0.25
    thunk = np.sin(2 * np.pi * 95 * t) * np.exp(-t * 18)
    return S.norm(tink + thunk, -3)


def power_down(rng):
    t = T(0.7)
    f = 100 * np.exp(-t * 2.2) + 20
    hum = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 4.5)
    clk = np.zeros_like(t); n = int(SR * 0.012); clk[:n] = rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * 0.002))
    return S.norm(hum * 0.8 + clk, -3)


def switch(rng):
    a = S.click(rng)
    out = np.zeros(int(SR * 0.08)); out[:len(a)] += a; b = S.click(rng) * 0.6
    out[int(SR * 0.035):int(SR * 0.035) + len(b)] += b
    return S.norm(S.lowpass(out, 6000), -4)


def warm_glow(rng):
    t = T(2.2)
    x = sum(np.sin(2 * np.pi * mtof(m) * t + rng.uniform(0, 6)) * (0.6 if i else 1) for i, m in enumerate([65, 69, 72, 76]))
    x *= env(len(t), 0.45, 1.5, 0.3)
    return S.norm(x + 0.5 * np.pad(S.shimmer(rng), (0, max(0, len(t) - len(S.shimmer(rng)))))[:len(t)], -6)


def chime(rng):
    t = T(1.2)
    x = 0
    for k, m in enumerate([84, 89]):
        st = int(SR * 0.09 * k)
        tt = t[: len(t) - st]
        y = sum(np.sin(2 * np.pi * mtof(m) * r * tt) * np.exp(-tt * (3 + 3 * i)) / (i + 1) for i, r in enumerate([1, 2.0, 3.01]))
        x = x + np.pad(y, (st, 0))
    return S.norm(x, -6)


def boing(rng):
    t = T(0.38)
    f = 330 + 260 * np.sin(np.clip(t / 0.12, 0, 1) * np.pi / 2) * np.exp(-np.clip(t - 0.12, 0, None) * 6) + 18 * np.sin(2 * np.pi * 14 * t)
    return S.norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.004, 0.3, 0.02), -5)


def hop(rng):
    t = T(0.14)
    f = 420 + 700 * (t / 0.14) ** 1.5
    return S.norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.003, 0.1, 0.01), -6)


def pop_hi(rng):
    x = S.pop(rng)
    idx = np.arange(0, len(x), 1.45)
    return S.norm(np.interp(idx, np.arange(len(x)), x), -5)


def soft_blip(rng):
    t = T(0.09)
    return S.norm(np.sin(2 * np.pi * 1320 * t) * env(len(t), 0.004, 0.07, 0.0), -8)


GEN = {
    'thump': thump, 'lamp_on': lamp_on, 'power_down': power_down, 'switch': switch, 'warm_glow': warm_glow,
    'chime': chime, 'boing': boing, 'hop': hop, 'pop': S.pop, 'pop_hi': pop_hi, 'tick': S.tick, 'blip': soft_blip,
    'swish': lambda r: S.whoosh(r, d=0.22), 'whoosh_long': lambda r: S.whoosh(r, d=0.85), 'shimmer': S.shimmer,
    'sub_hit': S.sub_hit, 'riser': S.riser, 'click': S.click,
    'sizzle': None,  # rendu à part, piloté par la courbe du lampadaire
}


def lamp_layer(keys, fps, n, rng):
    """Bourdonnement 100 Hz qui suit le niveau du lampadaire + crépitements à chaque saut de niveau."""
    out = np.zeros(n)
    if not keys:
        return out
    fr = np.array([k[0] for k in keys], float) / fps
    lv = np.array([k[1] for k in keys], float)
    t = np.arange(n) / SR
    level = np.interp(t, fr, lv, left=lv[0], right=lv[-1])
    hum = np.sin(2 * np.pi * 100 * t) + 0.5 * np.sin(2 * np.pi * 200 * t) + 0.25 * np.sin(2 * np.pi * 300 * t + 1)
    out += hum * level * 0.035
    for i in range(1, len(keys)):
        jump = abs(lv[i] - lv[i - 1])
        if jump < 0.2:
            continue
        at = int(fr[i] * SR)
        m = int(SR * 0.05)
        cr = rng.standard_normal(m) * np.exp(-np.arange(m) / (SR * 0.006))
        cr[:int(SR * 0.0015)] *= np.linspace(0, 1, int(SR * 0.0015))  # attaque 1,5 ms : évite le débordement AAC
        cr = S.lowpass(cr, 4000) + 0.3 * np.sign(np.sin(2 * np.pi * 100 * np.arange(m) / SR)) * np.exp(-np.arange(m) / (SR * 0.02))
        seg = out[at:at + m]
        seg += cr[:len(seg)] * 0.55 * jump
    return out


# ------------------------------------------------------------------ musique
CHORDS = [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 58],
          [53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 53, 55, 58]]  # F – Dm7 – B♭maj7 – C7 (sus à la fin)
PENTA = [65, 67, 69, 72, 74, 77, 79, 81, 84]  # Fa majeur pentatonique (boîte à musique)


def music(bpm, total, seed):
    rng = np.random.default_rng(seed)
    beat = 60 / bpm; bar = 4 * beat
    pad = np.zeros(total); box = np.zeros(total); bass = np.zeros(total); perc = np.zeros(total)
    nbars = int(np.ceil(total / SR / bar))
    for b in range(nbars):
        ch = CHORDS[b % 8]
        t0 = b * bar
        # pad : triangles désaccordés, attaque lente
        tt = T(bar + 0.6)
        y = sum(2 / np.pi * np.arcsin(np.sin(2 * np.pi * mtof(m) * (1 + d) * tt)) for m in ch for d in (-0.003, 0.003))
        place(pad, y * env(len(tt), 0.6, 0.8, bar - 0.6) * 0.06, t0)
        # basse douce : fondamentale temps 1, quinte temps 3
        for k, m in enumerate([ch[0] - 12, ch[0] - 5]):
            tb = T(beat * 1.8)
            yb = np.sin(2 * np.pi * mtof(m) * tb) + 0.2 * np.sin(4 * np.pi * mtof(m) * tb)
            place(bass, yb * env(len(tb), 0.01, 1.2, 0.2) * 0.22, t0 + k * 2 * beat)
        # boîte à musique : croches, notes de l'accord + pentatonique, motif qui respire
        pattern = [0, 2, 1, 3, 2, 4, 3, 1] if b % 2 == 0 else [4, 2, 3, 1, 2, 0, 1, None]
        for k, deg in enumerate(pattern):
            if deg is None or (b % 4 == 3 and k > 5):
                continue
            cands = [p for p in PENTA if (p - ch[0]) % 12 in [(c - ch[0]) % 12 for c in ch] or rng.random() < 0.15]
            m = cands[min(deg + (2 if b % 4 >= 2 else 0), len(cands) - 1)]
            tn = T(1.4)
            f = mtof(m)
            yn = (np.sin(2 * np.pi * f * tn) + 0.35 * np.sin(2 * np.pi * 2 * f * tn) * np.exp(-tn * 4) + 0.12 * np.sin(2 * np.pi * 3.01 * f * tn) * np.exp(-tn * 7))
            yn *= np.exp(-tn * 3.2) * (1 - np.exp(-tn * 900))
            place(box, yn * (0.11 if k % 2 == 0 else 0.08), t0 + k * beat / 2 + rng.uniform(-0.004, 0.004))
        # balais : bruit filtré en contretemps + « tock » bois sur 2 et 4
        for k in range(8):
            if k % 2 == 1:
                nn = int(SR * 0.09)
                h = rng.standard_normal(nn) * np.exp(-np.arange(nn) / (SR * 0.025))
                place(perc, h * 0.018, t0 + k * beat / 2)
        for k in (1, 3):
            tw = T(0.08)
            place(perc, np.sin(2 * np.pi * 820 * tw) * np.exp(-tw * 70) * 0.05, t0 + k * beat)
    pad = board(pad, LowpassFilter(1400))
    perc = board(perc, HighpassFilter(3500))
    box_st = np.stack([box, box], 1)
    box_st = board(box_st, Delay(delay_seconds=beat * 0.75, feedback=0.28, mix=0.22), Reverb(room_size=0.7, wet_level=0.32, dry_level=0.8, width=1.0))
    pad_st = board(np.stack([pad, pad], 1), Chorus(rate_hz=0.3, depth=0.3, mix=0.4), Reverb(room_size=0.85, wet_level=0.35, dry_level=0.7))
    mix = pad_st + box_st + np.stack([bass, bass], 1) + np.stack([perc * 0.9, perc * 1.1], 1)
    return mix


def crickets(total, seed):
    rng = np.random.default_rng(seed + 7)
    out = np.zeros((total, 2))
    t = 0.3
    while t < total / SR:
        f = rng.uniform(4100, 4700)
        pulses = rng.integers(3, 6)
        pan = rng.uniform(-0.8, 0.8)
        for p in range(pulses):
            tc = T(0.018)
            y = np.sin(2 * np.pi * f * tc) * np.sin(np.pi * tc / 0.018) ** 2
            place(out, y * rng.uniform(0.006, 0.012), t + p * 0.032, pan=pan)
        t += rng.uniform(0.35, 1.1)
    return out


# ------------------------------------------------------------------ voix (prises ElevenLabs, 1 fichier par réplique)
def load_any(path):
    """Décode mp3/wav/flac/m4a en mono 48 kHz via ffmpeg (aucune dépendance de codec côté Python)."""
    import subprocess
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def trim_silence(x, db=-42):
    e = np.abs(x) > 10 ** (db / 20)
    if not e.any():
        return x
    i, j = np.argmax(e), len(e) - np.argmax(e[::-1])
    return x[max(0, i - int(SR * 0.015)): min(len(x), j + int(SR * 0.08))]


def voice_layer(P, n):
    """Place chaque réplique sur sa frame de départ. Retourne (piste voix, rapport)."""
    out, report = np.zeros(n), []
    vdir = P.get('voice_dir')
    for v in P.get('voice', []):
        f = next((os.path.join(vdir, v['id'] + ext) for ext in ('.wav', '.mp3', '.flac', '.m4a', '.ogg') if vdir and os.path.exists(os.path.join(vdir, v['id'] + ext))), None)
        if not f:
            report.append(f"  · {v['id']} absente ({v['text']})")
            continue
        x = trim_silence(load_any(f))
        x = x / (np.abs(x).max() + 1e-9) * 0.7
        d = len(x) / SR
        flag = '' if d <= v['max'] + 0.05 else f'  ⚠ trop longue de {d - v["max"]:.2f} s (régénérer plus vite ou raccourcir)'
        report.append(f"  · {v['id']} {d:.2f} s / max {v['max']:.2f} s{flag}")
        place(out, x, v['f'] / P['fps'])
    return out, report


def duck_gain(voice, depth_db=9.0, attack=0.02, release=0.3):
    """Gain (linéaire) à appliquer à la musique : -depth_db quand la voix parle (enveloppe suivie)."""
    env = np.abs(voice)
    a, r = np.exp(-1 / (SR * attack)), np.exp(-1 / (SR * release))
    hop = 240
    e = env[: len(env) // hop * hop].reshape(-1, hop).max(1)
    sm = np.zeros_like(e); acc = 0.0
    for i, v in enumerate(e):
        c = a ** hop if v > acc else r ** hop
        acc = c * acc + (1 - c) * v; sm[i] = acc
    k = np.clip(sm / 0.05, 0, 1)
    g = 10 ** (-depth_db * k / 20)
    return np.interp(np.arange(len(env)), np.arange(len(g)) * hop, g)


# ------------------------------------------------------------------ main
def main():
    plan_path, out_path = sys.argv[1], sys.argv[2]
    stems = sys.argv[sys.argv.index('--stems') + 1] if '--stems' in sys.argv else None
    P = json.load(open(plan_path))
    fps, frames, loop = P['fps'], P['frames'], P.get('loop', False)
    n = int(round(frames / fps * SR))
    tail = int(SR * 3)
    rng = np.random.default_rng(P.get('seed', 1))

    # musique + ambiance, avec repli de la queue (boucle)
    mus = music(P['music']['bpm'], n + tail, P.get('seed', 1))
    amb = crickets(n + tail, P.get('seed', 1))
    bed = mus + amb
    if loop:
        bed[:tail] += bed[n:n + tail]
    bed = bed[:n]
    duck = P['music'].get('duck', [[0, 0]])
    tt = np.arange(n) / SR
    g = 10 ** (np.interp(tt, [d[0] / fps for d in duck], [d[1] for d in duck]) / 20)
    bed *= g[:, None] * 10 ** (P['music'].get('db', -8) / 20)

    sfx = np.zeros((n, 2))
    for i, c in enumerate(P['sfx']):
        if GEN.get(c['sfx']) is None:
            continue
        x = GEN[c['sfx']](np.random.default_rng(P.get('seed', 1) * 1000 + i))
        pan = c.get('pan', 0.0)
        place(sfx, x, c['f'] / fps, 10 ** (c.get('gain', -8) / 20), pan)
    lamp = lamp_layer(P.get('lamp', []), fps, n, rng)
    sfx[:, 0] += lamp; sfx[:, 1] += lamp

    voice, vrep = voice_layer(P, n)
    if P.get('voice'):
        print('voix :'); print('\n'.join(vrep))
    if np.abs(voice).max() > 0:
        bed *= duck_gain(voice)[:, None]                       # la musique s'efface sous la voix
        voice = board(voice, HighpassFilter(90), Compressor(threshold_db=-20, ratio=3, attack_ms=5, release_ms=120))
    mix = bed + sfx * 10 ** (P.get('sfx_db', 3) / 20) + np.stack([voice, voice], 1) * 10 ** (P.get('voice_db', 0) / 20)
    mix = board(mix, HighpassFilter(30), Compressor(threshold_db=-16, ratio=2.2, attack_ms=8, release_ms=160))
    # mastering : -14 LUFS puis limiteur, et contrôle du true peak (suréchantillonnage ×4) ≤ -2,5 dBTP
    # => tools/finish.sh n'a presque plus rien à corriger (sinon il remonte le niveau au-dessus du limiteur)
    import pyloudnorm as pyln
    from scipy.signal import resample_poly
    for _ in range(4):
        lufs = pyln.Meter(SR).integrated_loudness(mix)
        mix = mix * 10 ** ((-14.0 - lufs) / 20)
        mix = board(mix, Limiter(threshold_db=-3.0, release_ms=80))
        tp = 20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max() + 1e-9)
        if tp > -2.5:
            mix = mix * 10 ** ((-2.5 - tp) / 20)
        if abs(pyln.Meter(SR).integrated_loudness(mix) + 14) < 0.3:
            break
    print(f'master : {pyln.Meter(SR).integrated_loudness(mix):.1f} LUFS, true peak {20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()):.1f} dBTP')
    sf.write(out_path, mix.astype(np.float32), SR, subtype='PCM_24')
    if stems:
        os.makedirs(stems, exist_ok=True)
        sf.write(os.path.join(stems, 'music.wav'), bed.astype(np.float32), SR, subtype='PCM_24')
        sf.write(os.path.join(stems, 'sfx.wav'), sfx.astype(np.float32), SR, subtype='PCM_24')
        sf.write(os.path.join(stems, 'voice.wav'), voice.astype(np.float32), SR, subtype='PCM_24')
    print(f'OK {out_path} — {n / SR:.2f} s, {len(P["sfx"])} SFX, boucle={loop}')


if __name__ == '__main__':
    main()
