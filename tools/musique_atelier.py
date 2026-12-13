#!/usr/bin/env python3
"""Musiques de fond de l'atelier du gentleman (live « Le peintre de Londres ») — composées et synthétisées ici,
100 % originales, libres de droits. Une valse feutrée (3/4) par scène, qui boucle sans coupure :

  nuit      ré majeur, 92 BPM : boîte à musique/célesta, harpe sur les temps 2-3, pizzicati, cordes douces
  coucher   fa majeur, 88 BPM : « clarinette » chaude avec vibrato, harpe, contrebasse, cordes
  neige     sol majeur, 96 BPM : célesta + glockenspiel, grelots légers, harpe, cordes (ambiance de Noël)

Forme : A (16 mesures) – B (16) – A' (16), soit 48 mesures (~1 min 30 à 2 min), queue de réverbération repliée sur
le début : la boucle est continue. Sortie MP3 (via ffmpeg) + mesure de loudness (pyloudnorm).

Usage : python3 tools/musique_atelier.py projects/ville-10000/audio [--scene nuit|coucher|neige|toutes]
"""
import argparse, os, subprocess, tempfile
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from pedalboard import Pedalboard, Reverb, LowpassFilter, HighpassFilter, Compressor

SR = 44100
MAJ = [0, 2, 4, 5, 7, 9, 11]
# accords par degré (I=0 … VII=6) : triades de la gamme majeure
def triade(deg, ton):
    return [ton + MAJ[(deg + k) % 7] + 12 * ((deg + k) // 7) for k in (0, 2, 4)]

A = [0, 5, 1, 4, 0, 3, 1, 4, 0, 5, 1, 4, 3, 4, 0, 0]          # I vi ii V I IV ii V | I vi ii V IV V I I
B = [3, 4, 2, 5, 1, 4, 0, 0, 3, 3, 2, 5, 1, 1, 4, 4]          # IV V iii vi ii V I I | IV IV iii vi ii ii V V
SCENES = {
    'nuit': dict(ton=62, bpm=92, lead='celesta', seed=3, cloches=False),
    'coucher': dict(ton=65, bpm=88, lead='clarinette', seed=5, cloches=False),
    'neige': dict(ton=67, bpm=96, lead='celesta', seed=8, cloches=True),
}


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, a, d, sustain=0.0, r=0.05):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * (sustain + (1 - sustain) * np.exp(-np.maximum(0, t - a) / d))
    rn = min(n, int(r * SR))
    e[-rn:] *= np.linspace(1, 0, rn)
    return e


def celesta(f, d):
    n = int(SR * d); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 4.02 * f * t) * np.exp(-t / 0.15)
    return x * env(n, 0.004, 0.9)


def glock(f, d):
    n = int(SR * d); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2 * f * t) + 0.35 * np.sin(2 * np.pi * 5.52 * f * t) * np.exp(-t / 0.08)) * env(n, 0.002, 0.5)


def clarinette(f, d):
    n = int(SR * d); t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.4)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    x = np.sin(ph) + 0.38 * np.sin(3 * ph) + 0.16 * np.sin(5 * ph) + 0.07 * np.sin(7 * ph)
    return x * env(n, 0.05, 99, 1.0, 0.12) * 0.55


def pluck(f, d, rng, damp=0.996):
    """harpe / pizzicato : Karplus-Strong vectorisé par période"""
    n, p = int(SR * d), max(2, int(round(SR / f)))
    buf = rng.uniform(-1, 1, p) * 0.5 + 0.5 * np.sin(np.linspace(0, 2 * np.pi, p, endpoint=False))
    out = np.empty(n)
    i = 0
    while i < n:
        k = min(p, n - i)
        out[i:i + k] = buf[:k]
        buf = damp * 0.5 * (buf + np.roll(buf, -1))
        i += p
    return out


def nappe(notes, d, rng):
    n = int(SR * d); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in notes:
        for det in (-0.12, 0.0, 0.11):
            f = mtof(m) * 2 ** (det / 12)
            ph = rng.random()
            x += ((f * t + ph) % 1.0) * 2 - 1                     # dent de scie
    return x / (3 * len(notes)) * env(n, 0.6, 99, 1.0, 0.6)


def place(buf, x, start, gain=1.0):
    s = int(start * SR)
    if s < 0:
        x, s = x[-s:], 0
    if s >= len(buf) or not len(x):
        return
    e = min(len(buf), s + len(x))
    buf[s:e] += x[: e - s] * gain


RYTHMES = [[(0, 3)], [(0, 2), (2, 1)], [(0, 1), (1, 1), (2, 1)], [(0, 1), (1, 0.5), (1.5, 0.5), (2, 1)], [(0, 1.5), (1.5, 0.5), (2, 1)]]


def melodie(prog, ton, rng):
    """une note par temps environ : notes de l'accord (sur le 1er temps) et notes de passage, mouvement surtout conjoint"""
    gamme = sorted({ton + 12 + o + MAJ[i] for o in (0, 12) for i in range(7)} | {ton + 24})
    notes, prev = [], ton + 12 + 4
    for b, deg in enumerate(prog):
        acc = [m % 12 for m in triade(deg, ton)]
        fin_phrase = b % 4 == 3
        rythme = RYTHMES[0] if fin_phrase else RYTHMES[1 + rng.integers(0, len(RYTHMES) - 1)]
        for j, (pos, dur) in enumerate(rythme):
            cands = [m for m in gamme if abs(m - prev) <= (4 if j else 7)]
            if j == 0 or fin_phrase:
                cands = [m for m in cands if m % 12 in acc] or [m for m in gamme if m % 12 in acc]
            # préfère les petits intervalles, un peu de hasard
            w = np.array([1.0 / (1 + abs(m - prev)) ** 1.3 for m in cands])
            m = cands[rng.choice(len(cands), p=w / w.sum())]
            notes.append((b, pos, dur, m)); prev = m
    return notes


def render(scene, out_mp3):
    c = SCENES[scene]
    rng = np.random.default_rng(c['seed'])
    beat = 60 / c['bpm']; bar = 3 * beat
    ton = c['ton']
    prog = A + B + A
    mel = melodie(A, ton, rng); mel_b = melodie(B, ton, rng)
    mel = mel + [(b + 16, p, d, m) for b, p, d, m in mel_b] + [(b + 32, p, d, m + (12 if (b % 8 == 4 and scene != 'coucher') else 0)) for b, p, d, m in mel]
    L = len(prog) * bar
    n = int(SR * (L + 4))
    lead, harpe, basse, cordes, perc = (np.zeros(n) for _ in range(5))
    for b, deg in enumerate(prog):
        t0 = b * bar
        acc = triade(deg, ton)
        place(basse, pluck(mtof(acc[0] - 24), bar * 0.9, rng, 0.993), t0, 0.9)                 # pizz sur le 1er temps
        if b % 2:
            place(basse, pluck(mtof(acc[2] - 24), beat * 0.9, rng, 0.99), t0 + 2 * beat, 0.45)
        for k in (1, 2):                                                                        # « poum-tchak-tchak »
            for j, m in enumerate(acc):
                place(harpe, pluck(mtof(m), beat * 1.6, rng, 0.997), t0 + k * beat + j * 0.012, 0.32)
        place(cordes, nappe([m - 12 for m in acc], bar + 0.4, rng), t0 - 0.1, 0.5)
        if c['cloches']:
            for k in (1, 2):
                g = rng.normal(0, 1, int(SR * 0.12)) * np.exp(-np.arange(int(SR * 0.12)) / SR / 0.03)
                place(perc, g, t0 + k * beat, 0.12)
    for b, pos, dur, m in mel:
        f = mtof(m)
        x = clarinette(f, dur * beat * 0.98) if c['lead'] == 'clarinette' else celesta(f, max(1.2, dur * beat * 1.6))
        place(lead, x, b * bar + pos * beat, 0.55)
        if c['cloches'] and pos == 0 and b % 2 == 0:
            place(lead, glock(f, 1.2), b * bar, 0.18)
    sr32 = lambda x: x.astype(np.float32)[None, :]
    lead = Pedalboard([HighpassFilter(180), LowpassFilter(6500)])(sr32(lead), SR)[0]
    harpe = Pedalboard([HighpassFilter(120), LowpassFilter(5000)])(sr32(harpe), SR)[0]
    basse = Pedalboard([LowpassFilter(900), LowpassFilter(900)])(sr32(basse), SR)[0]
    cordes = Pedalboard([LowpassFilter(1400), LowpassFilter(1400), HighpassFilter(90)])(sr32(cordes), SR)[0]
    perc = Pedalboard([HighpassFilter(5000), HighpassFilter(5000)])(sr32(perc), SR)[0]
    mix = 0.9 * lead + 0.75 * harpe + 0.8 * basse + 0.32 * cordes + 0.6 * perc
    # stéréo légère : la harpe et les cordes un peu écartées
    g = 0.9 * lead + 0.8 * basse
    left = g + 0.85 * harpe + 0.25 * cordes + 0.6 * perc
    right = g + 0.65 * harpe + 0.39 * cordes + 0.6 * perc
    st = np.stack([left, right]).astype(np.float32)
    st = Pedalboard([Reverb(room_size=0.62, damping=0.55, wet_level=0.24, dry_level=0.85, width=0.9), Compressor(threshold_db=-18, ratio=2.5, attack_ms=20, release_ms=250)])(st, SR)
    # boucle continue : la queue (réverbération) est repliée sur le début
    N = int(L * SR)
    loop = st[:, :N].copy()
    tail = st[:, N:N + int(3 * SR)]
    loop[:, :tail.shape[1]] += tail
    meter = pyln.Meter(SR)
    lufs = meter.integrated_loudness(loop.T)
    loop = (loop.T * 10 ** ((-18 - lufs) / 20)).T                                               # -18 LUFS (la scène baisse encore)
    pk = np.max(np.abs(loop))
    if pk > 0.89:                                                                               # jamais plus de -1 dBFS en crête
        loop *= 0.89 / pk
    # raccord sans clic : l'écart entre la dernière et la première image est absorbé en 8 ms
    m = int(0.008 * SR)
    loop[:, :m] += (loop[:, -1] - loop[:, 0])[:, None] * np.linspace(1, 0, m)[None, :]
    lufs2 = meter.integrated_loudness(loop.T)
    raccord = float(np.max(np.abs(loop[:, -1] - loop[:, 0])))
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'm.wav')
        sf.write(w, loop.T, SR, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-b:a', '160k', out_mp3], check=True)
    print(f'{scene:8s} {L:6.1f} s  {len(prog)} mesures à {c["bpm"]} BPM  {lufs2:6.1f} LUFS  crête {20 * np.log10(np.max(np.abs(loop))):5.1f} dBFS  saut au raccord {raccord:.4f}')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('out'); p.add_argument('--scene', default='toutes')
    a = p.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for s in (SCENES if a.scene == 'toutes' else [a.scene]):
        render(s, os.path.join(a.out, f'musique-atelier-{s}.mp3'))


if __name__ == '__main__':
    main()
