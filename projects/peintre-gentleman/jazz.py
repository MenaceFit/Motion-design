"""Génère une boucle de jazz originale (libre de droits) pour le live : public/assets/jazz.mp3
Trio swing feutré : contrebasse en walking bass, piano (comping + petites mélodies), ride + balais.
Usage : python jazz.py [graine]   (changer la graine = autre morceau)"""
import sys, os, subprocess, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

SR, BPM, BARS = 44100, 104, 32
rng = np.random.default_rng(int(sys.argv[1]) if len(sys.argv) > 1 else 7)
BEAT = 60 / BPM; BAR = 4 * BEAT; N = int(SR * BAR * (BARS + 2))
L, R = np.zeros(N), np.zeros(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# grille 32 mesures en Fa (forme AABA)
A = ['Fmaj7', 'D7', 'Gm7', 'C7', 'Am7', 'D7', 'Gm7', 'C7']
A2 = ['Fmaj7', 'D7', 'Gm7', 'C7', 'Cm7', 'F7', 'Bbmaj7', 'Bbm6']
B = ['Am7', 'D7', 'Gm7', 'C7', 'Am7', 'D7', 'Gm7', 'C7']
GRID = A + A2 + B + A2
ROOT = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
QUAL = {'maj7': [0, 4, 7, 11, 14], 'm7': [0, 3, 7, 10, 14], '7': [0, 4, 7, 10, 14], 'm6': [0, 3, 7, 9, 14]}
def parse(c):
    r = c[:2] if len(c) > 1 and c[1] == 'b' else c[:1]
    return ROOT[r], QUAL[c[len(r):]]


def add(sig, t, pan=0.0, gain=1.0):
    i = max(0, int(t * SR)); j = min(N, i + len(sig))
    if i >= N: return
    s = sig[:j - i] * gain
    L[i:j] += s * np.sqrt(0.5 * (1 - pan)); R[i:j] += s * np.sqrt(0.5 * (1 + pan))


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(t / a, 1) * np.exp(-t / d)


def piano(m, dur, vel):
    n = int(SR * (dur + 1.2)); t = np.arange(n) / SR; f = hz(m); s = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 9000: break
        s += np.sin(2 * np.pi * fk * t + rng.random()) * (1 / k ** 1.4) * np.exp(-t * (0.9 + 0.55 * k) * (1 + f / 900))
    rel = np.ones(n); off = int(SR * dur); rel[off:] = np.exp(-np.arange(n - off) / SR / 0.12)
    return s * env(n, 0.004, 9) * rel * vel


def bass(m, dur, vel):
    n = int(SR * (dur + 0.25)); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 12)
    thump = np.exp(-t * 60) * np.sin(2 * np.pi * f * 0.5 * t) * 0.6
    rel = np.ones(n); off = int(SR * dur); rel[off:] = np.exp(-np.arange(n - off) / SR / 0.05)
    return (s + thump) * env(n, 0.006, 0.9) * rel * vel


def noise_hit(dur, lo, hi, decay, vel):
    n = int(SR * dur); x = rng.standard_normal(n)
    x = sosfilt(butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
    return x * env(n, 0.002, decay) * vel


def ride(vel):
    n = int(SR * 1.2); t = np.arange(n) / SR
    x = sosfilt(butter(2, 5000, 'highpass', fs=SR, output='sos'), rng.standard_normal(n)) * 0.5
    for f in (3150, 4270, 5530, 6880):
        x += 0.12 * np.sin(2 * np.pi * f * t + rng.random() * 6)
    return x * env(n, 0.001, 0.35) * vel


swing = lambda beat, eighth: beat * BEAT + (BEAT * 0.64 if eighth else 0)

# ---- walking bass
prev = 41
for b, c in enumerate(GRID):
    r, q = parse(c); nr, _ = parse(GRID[(b + 1) % len(GRID)])
    root = 41 + ((r - 5) % 12); root = root - 12 if root > 47 else root
    target = 41 + ((nr - 5) % 12); target = target - 12 if target > 47 else target
    notes = [root, root + rng.choice([q[1], q[2]]), root + q[2] + rng.choice([0, 12 - q[2] - 12 + q[3]]),
             target + rng.choice([-1, 1])]
    for k, m in enumerate(notes):
        add(bass(int(m), BEAT * 0.92, rng.uniform(0.75, 0.95)), (b * 4 + k) * BEAT + rng.normal(0, 0.004), -0.15, 0.55)

# ---- piano : voicings sans fondamentale, rythme « Charleston » variable
for b, c in enumerate(GRID):
    r, q = parse(c); base = 57 + ((r - 9) % 12)
    voicing = sorted({base + q[1], base + q[2] + (0 if rng.random() < .5 else -12) + 12, base + q[3], base + q[4]})
    hits = [(0, False, 1.3), (1, True, 0.5)] if rng.random() < .5 else [(1, True, 0.6), (3, False, 0.9)]
    if rng.random() < .3: hits.append((2, True, 0.4))
    for beat, eighth, d in hits:
        t0 = b * BAR + swing(beat, eighth)
        for i, m in enumerate(voicing):
            add(piano(m, d * BEAT, rng.uniform(.10, .14)), t0 + i * 0.006, 0.2, 1)

# ---- petite mélodie au piano (phrases sur les notes de l'accord, avec silences)
for b, c in enumerate(GRID):
    if b % 8 in (6, 7) or rng.random() < .35: continue
    r, q = parse(c); scale = sorted({72 + ((r - 0) % 12) + x for x in q} | {72 + ((r - 0) % 12) + x - 12 for x in q})
    scale = [m for m in scale if 67 <= m <= 84]
    pos = rng.integers(len(scale))
    for k in range(rng.integers(2, 6)):
        beat = k * 0.5 + rng.choice([0, 0.5]); eighth = (k % 2 == 1)
        if beat >= 4: break
        pos = int(np.clip(pos + rng.choice([-1, 1, 1, 2, -2]), 0, len(scale) - 1))
        add(piano(scale[pos], BEAT * 0.55, rng.uniform(.16, .22)), b * BAR + swing(int(beat), eighth), 0.05, 1)

# ---- batterie : ride swing + charleston au pied + balais
for b in range(BARS):
    for beat in range(4):
        add(ride(0.10 if beat % 2 == 0 else 0.13), b * BAR + beat * BEAT + rng.normal(0, .003), 0.4)
        if beat % 2: add(ride(0.07), b * BAR + swing(beat, True), 0.4)
        if beat % 2: add(noise_hit(0.08, 1500, 7000, 0.03, 0.10), b * BAR + beat * BEAT, -0.3)      # charleston
        add(noise_hit(BEAT * 0.9, 2000, 8000, 0.12, 0.05), b * BAR + beat * BEAT, -0.1)            # balais

# ---- réverbe de salle, boucle sans couture, master
ir_n = int(SR * 1.6); ir = rng.standard_normal((2, ir_n)) * np.exp(-np.arange(ir_n) / SR / 0.35)
ir = sosfilt(butter(1, 4500, 'lowpass', fs=SR, output='sos'), ir)
mix = np.stack([L, R]); wet = np.stack([fftconvolve(mix[i], ir[i])[:N] for i in range(2)])
out = mix + 0.06 * wet / np.abs(wet).max() * np.abs(mix).max()
loop = int(SR * BAR * BARS); out[:, :N - loop] += out[:, loop:]; out = out[:, :loop]   # la queue revient au début
out = sosfilt(butter(1, 9000, 'lowpass', fs=SR, output='sos'), out)
out = np.tanh(out / np.abs(out).max() * 1.3) * 0.7
here = os.path.dirname(os.path.abspath(__file__)); wav = os.path.join(here, 'jazz_tmp.wav')
import wave
with wave.open(wav, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out.T * 32767).astype(np.int16).tobytes())
dst = os.path.join(here, 'public', 'assets', 'jazz.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', 'loudnorm=I=-18:TP=-1.5', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', dst], check=True)
os.remove(wav); print(f'jazz.mp3 : {loop / SR:.1f} s, {BARS} mesures à {BPM} bpm')
