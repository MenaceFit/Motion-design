#!/usr/bin/env python3
"""Musique des vidéos promo du live « Le peintre de Londres » : composée et synthétisée ici, 100 % originale, libre de droits.

Même univers que les valses de l'atelier (célesta, harpe, pizzicati, cordes), mais en 4/4 et rythmée pour un hook :
  mesure 0          COUP D'ENVOI : accord orchestral + timbale + cymbale sur le 1er temps (aucune intro), groove direct
  mesures 1..N-3    groove : grosse caisse, claps sur 2 et 4, charley en croches, basse pizz qui rebondit,
                    riff de célesta (motif de 2 mesures qui varie), harpe en arpèges, cordes
  mesure N-2        montée : roulement de caisse claire + glissando de harpe, coupure de la grosse caisse
  mesure N-1        FINAL : accords orchestraux sur chaque temps, puis l'accord final qui résonne

Sortie : WAV 48 kHz stéréo + JSON (BPM, temps, mesures) pour caler les coupes et les textes sur la musique.
Loudness visée -16 LUFS (la finition des vidéos remonte le tout à -14 LUFS).

Usage : python3 tools/musique_promo.py out.wav --duree 18 --bpm 128 --ton D --seed 1
"""
import argparse, json, math
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from pedalboard import Pedalboard, Reverb, LowpassFilter, HighpassFilter, Compressor

SR = 48000
TONS = {'C': 60, 'D': 62, 'E': 64, 'F': 65, 'G': 67, 'A': 57, 'Bb': 58}
MAJ = [0, 2, 4, 5, 7, 9, 11]
PROG = [0, 4, 5, 3]                  # I – V – vi – IV : lumineux, efficace
PROG_B = [5, 3, 0, 4]                # vi – IV – I – V : variation


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def triade(deg, ton):
    return [ton + MAJ[(deg + k) % 7] + 12 * ((deg + k) // 7) for k in (0, 2, 4)]


def tt(d):
    return np.arange(int(SR * d)) / SR


def env(n, a, d, sustain=0.0, r=0.03):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * (sustain + (1 - sustain) * np.exp(-np.maximum(0, t - a) / d))
    rn = min(n, int(r * SR))
    if rn:
        e[-rn:] *= np.linspace(1, 0, rn)
    return e


def place(buf, x, start, gain=1.0):
    s = int(round(start * SR))
    if s < 0:
        x, s = x[-s:], 0
    if s >= len(buf) or not len(x):
        return
    e = min(len(buf), s + len(x))
    buf[s:e] += x[: e - s] * gain


def filt(x, *fx):
    return Pedalboard(list(fx))(x.astype(np.float32)[None, :], SR)[0]


def pluck(f, d, rng, damp=0.996, bright=0.5):
    n, p = int(SR * d), max(2, int(round(SR / f)))
    buf = rng.uniform(-1, 1, p) * bright + (1 - bright) * np.sin(np.linspace(0, 2 * np.pi, p, endpoint=False))
    out = np.empty(n)
    i = 0
    while i < n:
        k = min(p, n - i)
        out[i:i + k] = buf[:k]
        buf = damp * 0.5 * (buf + np.roll(buf, -1))
        i += p
    return out


def celesta(f, d):
    n = int(SR * d); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t) + 0.14 * np.sin(2 * np.pi * 4.02 * f * t) * np.exp(-t / 0.12)
    return x * env(n, 0.003, 0.45)


def kick(rng):
    d = 0.32; t = tt(d); n = len(t)
    f = 48 + 90 * np.exp(-t / 0.03)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.12)
    x += filt(rng.normal(0, 1, n), HighpassFilter(1500)) * env(n, 0.0005, 0.004) * 0.5
    return np.tanh(1.6 * x)


def clap(rng):
    d = 0.35; n = int(SR * d)
    x = np.zeros(n)
    for k, dt in enumerate((0, 0.011, 0.022, 0.034)):
        m = int(SR * (0.02 if k < 3 else 0.25))
        b = rng.normal(0, 1, m) * env(m, 0.0005, 0.006 if k < 3 else 0.06)
        place(x, b, dt)
    return filt(x, HighpassFilter(900), LowpassFilter(5000), HighpassFilter(900))


def hat(rng, ouvert=False):
    d = 0.25 if ouvert else 0.06; n = int(SR * d)
    x = rng.normal(0, 1, n) * env(n, 0.0005, 0.07 if ouvert else 0.012)
    return filt(x, HighpassFilter(7000), HighpassFilter(7000))


def caisse_claire(rng):
    d = 0.18; t = tt(d); n = len(t)
    corps = np.sin(2 * np.pi * 190 * t) * env(n, 0.001, 0.03)
    timbre = filt(rng.normal(0, 1, n), HighpassFilter(1800), LowpassFilter(8000)) * env(n, 0.001, 0.05)
    return corps * 0.6 + timbre


def timbale(f, rng):
    d = 1.4; t = tt(d); n = len(t)
    x = np.sin(2 * np.pi * f * t * (1 + 0.04 * np.exp(-t / 0.05))) * env(n, 0.002, 0.45)
    x += 0.4 * np.sin(2 * np.pi * f * 1.5 * t) * env(n, 0.002, 0.2)
    x += filt(rng.normal(0, 1, n), LowpassFilter(900)) * env(n, 0.001, 0.03) * 0.6
    return x


def cymbale(rng, d=2.2):
    n = int(SR * d)
    x = rng.normal(0, 1, n) * env(n, 0.002, 0.7)
    return filt(x, HighpassFilter(4000), HighpassFilter(3000))


def accord_orchestre(notes, d, rng):
    """« stab » : cuivres (dents de scie désaccordées, filtre qui se referme) + cordes, attaque nette"""
    n = int(SR * d); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in notes:
        for det in (-0.09, 0.0, 0.08):
            f = mtof(m) * 2 ** (det / 12)
            x += ((f * t + rng.random()) % 1.0) * 2 - 1
    x /= 3 * len(notes)
    # filtre qui se referme : 2 bandes mélangées
    clair = filt(x, LowpassFilter(5000)); sombre = filt(x, LowpassFilter(900), LowpassFilter(900))
    k = np.exp(-t / 0.12)
    return (clair * k + sombre * (1 - k)) * env(n, 0.004, d * 0.5, 0.0, 0.08)


def nappe(notes, d, rng):
    n = int(SR * d); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in notes:
        for det in (-0.1, 0.1):
            f = mtof(m) * 2 ** (det / 12)
            x += ((f * t + rng.random()) % 1.0) * 2 - 1
    return filt(x / (2 * len(notes)), LowpassFilter(1500), LowpassFilter(1500)) * env(n, 0.15, 99, 1.0, 0.2)


# riff de célesta : positions en croches (0..15 sur 2 mesures) et degré dans l'accord (0, 1, 2 = fondamentale, tierce, quinte ; 3 = octave)
RIFFS = [
    [(0, 3), (2, 2), (3, 1), (4, 2), (6, 0), (8, 3), (10, 2), (11, 3), (12, 2), (14, 1)],
    [(0, 2), (1, 3), (3, 2), (4, 1), (6, 2), (8, 0), (9, 1), (10, 2), (12, 3), (13, 2), (14, 1)],
    [(0, 0), (2, 1), (4, 2), (5, 3), (6, 2), (8, 1), (10, 2), (12, 3), (14, 2), (15, 1)],
]


def render(duree, bpm, ton, seed):
    rng = np.random.default_rng(seed)
    beat = 60 / bpm; bar = 4 * beat; e8 = beat / 2
    nb = max(4, math.ceil((duree - 1.2) / bar))        # la dernière mesure laisse résonner l'accord final
    L = nb * bar + 2.2
    n = int(SR * L)
    pistes = {k: np.zeros(n) for k in ('kick', 'clap', 'hat', 'basse', 'cel', 'harpe', 'nappe', 'stab', 'perc')}
    riff = RIFFS[seed % len(RIFFS)]
    prog = lambda b: (PROG if (b // 4) % 2 == 0 else PROG_B)[b % 4]
    for b in range(nb):
        t0 = b * bar
        acc = triade(prog(b), ton)
        final, montee = b == nb - 1, b == nb - 2
        # batterie
        for k in range(4):
            if not montee or k < 2:
                place(pistes['kick'], kick(rng), t0 + k * beat, 1.0)
            if k in (1, 3) and not final:
                place(pistes['clap'], clap(rng), t0 + k * beat, 0.8)
        if not final:
            for k in range(8):
                place(pistes['hat'], hat(rng, ouvert=(k % 2 == 1 and k in (3, 7))), t0 + k * e8, 0.35 if k % 2 else 0.22)
        if montee:                                                       # roulement qui accélère + glissando
            for k, s in enumerate(np.concatenate([np.arange(0, 2, 0.5), np.arange(2, 3, 0.25), np.arange(3, 4, 0.125)])):
                place(pistes['perc'], caisse_claire(rng), t0 + s * beat, 0.25 + 0.5 * s / 4)
            for k in range(12):
                m = ton + MAJ[k % 7] + 12 * (k // 7)
                place(pistes['harpe'], pluck(mtof(m), 1.2, rng, 0.997, 0.35), t0 + 2 * beat + k * beat * 2 / 12, 0.5)
        # basse pizz : fondamentale / octave en croches (rebond)
        if not final:
            for k in range(8):
                m = acc[0] - 24 + (12 if k % 2 else 0)
                place(pistes['basse'], pluck(mtof(m), e8 * 1.6, rng, 0.993, 0.4), t0 + k * e8, 0.9 if k % 2 == 0 else 0.55)
        # riff de célesta sur 2 mesures
        if not final:
            for pos, deg in riff:
                if (pos >= 8) != (b % 2 == 1):
                    continue
                m = acc[deg] + 12 if deg < 3 else acc[0] + 24
                place(pistes['cel'], celesta(mtof(m), 0.6), t0 + (pos % 8) * e8, 0.5)
        # harpe en arpège montant sur les temps 1 et 3
        if not final and not montee:
            for k in (0, 2):
                for j, m in enumerate(acc + [acc[0] + 12]):
                    place(pistes['harpe'], pluck(mtof(m), 1.0, rng, 0.997, 0.35), t0 + k * beat + j * e8 / 4, 0.28)
        place(pistes['nappe'], nappe([m - 12 for m in acc], bar + 0.2, rng), t0, 0.35 if not final else 0.0)
        # coups d'orchestre : envoi (mesure 0) et final
        if b == 0:
            place(pistes['stab'], accord_orchestre([acc[0] - 12] + acc + [acc[0] + 12], 1.0, rng), t0, 1.0)
            place(pistes['perc'], timbale(mtof(acc[0] - 24), rng), t0, 0.9)
            place(pistes['perc'], cymbale(rng), t0, 0.35)
        if final:
            tonique = triade(0, ton)
            for k in range(3):
                place(pistes['stab'], accord_orchestre([tonique[0] - 12] + tonique, beat * 0.9, rng), t0 + k * beat, 0.75)
                place(pistes['perc'], timbale(mtof(tonique[0] - 24), rng), t0 + k * beat, 0.6)
            place(pistes['stab'], accord_orchestre([tonique[0] - 12] + tonique + [tonique[0] + 12], 2.4, rng), t0 + 3 * beat, 1.0)
            place(pistes['perc'], timbale(mtof(tonique[0] - 24), rng), t0 + 3 * beat, 1.0)
            place(pistes['perc'], cymbale(rng, 2.6), t0 + 3 * beat, 0.4)
            place(pistes['cel'], celesta(mtof(tonique[0] + 24), 1.6), t0 + 3 * beat, 0.6)
    p = pistes
    p['basse'] = filt(p['basse'], LowpassFilter(1200), LowpassFilter(1200))
    p['cel'] = filt(p['cel'], HighpassFilter(250), LowpassFilter(7000))
    p['harpe'] = filt(p['harpe'], HighpassFilter(150), LowpassFilter(6000))
    batt = 1.0 * p['kick'] + 0.5 * p['clap'] + 0.28 * p['hat'] + 0.6 * p['perc']
    mel = 0.85 * p['cel'] + 0.7 * p['harpe'] + 0.55 * p['nappe'] + 0.8 * p['stab']
    left = batt + 0.85 * p['basse'] + mel + 0.15 * p['harpe'] - 0.1 * p['cel']
    right = batt + 0.85 * p['basse'] + mel - 0.15 * p['harpe'] + 0.1 * p['cel']
    st = np.stack([left, right]).astype(np.float32)
    # réverbération uniquement sur l'orchestre (la batterie reste sèche et punchy)
    mel_st = np.stack([mel, mel]).astype(np.float32)
    wet = Pedalboard([Reverb(room_size=0.55, damping=0.5, wet_level=1.0, dry_level=0.0, width=1.0)])(mel_st, SR)
    st = st + 0.22 * wet
    st = Pedalboard([Compressor(threshold_db=-14, ratio=3, attack_ms=8, release_ms=120)])(st, SR)
    st = st[:, : int(SR * max(duree, nb * bar + 1.2))]
    fin = int(SR * 0.6)
    st[:, -fin:] *= np.linspace(1, 0, fin) ** 2
    meter = pyln.Meter(SR)
    lufs = meter.integrated_loudness(st.T)
    st = st * 10 ** ((-16 - lufs) / 20)
    pk = np.max(np.abs(st))
    if pk > 0.84:
        st *= 0.84 / pk
    temps = [round(k * beat, 4) for k in range(int(nb * 4))]
    info = dict(bpm=bpm, ton=ton, beat=beat, mesure=bar, mesures=nb, temps=temps,
                montee=round((nb - 2) * bar, 4), final=round((nb - 1) * bar, 4), accord_final=round((nb - 1) * bar + 3 * beat, 4),
                duree=round(st.shape[1] / SR, 3), lufs=round(meter.integrated_loudness(st.T), 2))
    return st, info


def main():
    p = argparse.ArgumentParser()
    p.add_argument('out'); p.add_argument('--duree', type=float, default=18); p.add_argument('--bpm', type=float, default=128)
    p.add_argument('--ton', default='D', choices=list(TONS)); p.add_argument('--seed', type=int, default=1)
    a = p.parse_args()
    st, info = render(a.duree, a.bpm, TONS[a.ton], a.seed)
    sf.write(a.out, st.T, SR, subtype='PCM_24')
    with open(a.out.rsplit('.', 1)[0] + '.json', 'w') as f:
        json.dump(info, f, indent=1)
    print(f"{a.out}  {info['duree']} s  {info['mesures']} mesures à {a.bpm:g} BPM  {info['lufs']} LUFS  montée {info['montee']} s  accord final {info['accord_final']} s")


if __name__ == '__main__':
    main()
