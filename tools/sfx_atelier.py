#!/usr/bin/env python3
"""SFX de l'atelier du gentleman (live « Le peintre de Londres ») — synthèse procédurale, 100 % originaux, libres de droits.

Sons (WAV 44,1 kHz mono 16 bits) :
  pinceau1..3   frottement de poils sur la toile (bruit filtré + grain)   → chaque balayage du pinceau
  tapote        petit « tap » feutré                                       → tapotements de la main
  pas1, pas2    pas d'un soulier de cuir sur les pavés                    → chaque pied posé
  harpe         glissando de harpe (Karplus-Strong) en ré majeur           → une carte « rejoint la file »
  cadre         toc de cadre en bois + scintillement                       → la carte se pose
  rideau        froissement de velours + carillon                          → changement de scène
  ting          reflet du monocle (petite cloche aiguë)                    → le gentleman salue
  bravo         applaudissements légers                                    → portrait terminé

Usage : python3 tools/sfx_atelier.py projects/ville-10000/audio/sfx
"""
import os, sys
import numpy as np
import soundfile as sf
from pedalboard import Pedalboard, Reverb, LowpassFilter, HighpassFilter

SR = 44100
rng = np.random.default_rng(1729)


def tt(d):
    return np.arange(int(SR * d)) / SR


def bp(x, lo, hi):
    # filtres du 1er ordre en cascade (×3) : pente plus raide, sinon le bruit garde trop d'aigus
    return Pedalboard([HighpassFilter(lo), HighpassFilter(lo), LowpassFilter(hi), LowpassFilter(hi), LowpassFilter(hi)])(x.astype(np.float32)[None, :], SR)[0]


def verb(x, room=0.35, wet=0.22):
    pad = np.concatenate([x, np.zeros(int(SR * 1.2))]).astype(np.float32)
    return Pedalboard([Reverb(room_size=room, wet_level=wet, dry_level=1.0, damping=0.5)])(pad[None, :], SR)[0]


def norm(x, db=-3.0):
    x = x / (np.max(np.abs(x)) + 1e-9) * 10 ** (db / 20)
    # supprime le silence final (au-dessous de -60 dB) et adoucit la fin
    k = np.where(np.abs(x) > 10 ** (-60 / 20))[0]
    x = x[: (k[-1] + 1 if len(k) else len(x))]
    f = min(len(x), int(SR * 0.01))
    x[-f:] *= np.linspace(1, 0, f)
    return x


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)


def ks(f, d, damp=0.996, bright=0.5):
    """corde pincée (Karplus-Strong)"""
    n, p = int(SR * d), max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p) * bright + (1 - bright) * np.sin(np.linspace(0, 2 * np.pi, p))
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = damp * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return out


def pinceau(seed):
    r = np.random.default_rng(seed)
    d = 0.28 + 0.08 * r.random()
    n = int(SR * d)
    x = bp(r.normal(0, 1, n), 900, 4200)
    grain = 0.55 + 0.45 * np.abs(np.sin(np.cumsum(r.uniform(40, 90, n)) / SR * 2 * np.pi))   # poils qui accrochent
    e = np.sin(np.pi * np.minimum(1, np.arange(n) / n)) ** 1.6
    return norm(x * grain * e, -6)


def tapote():
    n = int(SR * 0.09)
    x = bp(rng.normal(0, 1, n), 300, 1800) * env(n, 0.002, 0.018) + 0.6 * np.sin(2 * np.pi * 190 * tt(0.09)) * env(n, 0.001, 0.025)
    return norm(x, -8)


def pas(seed):
    r = np.random.default_rng(seed)
    n = int(SR * 0.22)
    t = tt(0.22)
    talon = np.sin(2 * np.pi * (95 - 40 * t) * t) * env(n, 0.002, 0.035)
    clic = bp(r.normal(0, 1, n), 2000, 6500) * env(n, 0.0005, 0.008) * 0.6
    gravier = bp(r.normal(0, 1, n), 1200, 4000) * env(n, 0.004, 0.03) * 0.25
    semelle = np.roll(np.sin(2 * np.pi * 140 * t) * env(n, 0.002, 0.02), int(SR * 0.07)) * 0.5   # la pointe se pose après le talon
    return norm(verb(talon + clic + gravier + semelle, 0.2, 0.1), -6)


def harpe():
    notes = [62, 66, 69, 74, 78, 81, 86, 90]          # ré majeur, en montant
    out = np.zeros(int(SR * 2.2))
    for i, m in enumerate(notes):
        f = 440 * 2 ** ((m - 69) / 12)
        s = ks(f, 1.6, 0.9975, 0.35) * (0.9 - i * 0.05)
        st = int(SR * 0.045 * i)
        out[st:st + len(s)] += s[: len(out) - st]
    return norm(verb(bp(out, 120, 9000), 0.55, 0.3), -4)


def cadre():
    n = int(SR * 0.5)
    t = tt(0.5)
    bois = (np.sin(2 * np.pi * 220 * t) * 0.8 + np.sin(2 * np.pi * 540 * t) * 0.5 + np.sin(2 * np.pi * 1130 * t) * 0.25) * env(n, 0.001, 0.045)
    clic = bp(rng.normal(0, 1, n), 1500, 8000) * env(n, 0.0005, 0.006) * 0.8
    brille = sum(np.sin(2 * np.pi * f * t) * a for f, a in [(2637, 0.12), (3520, 0.08), (4186, 0.05)]) * env(n, 0.01, 0.18)
    return norm(verb(bois + clic + np.roll(brille, int(SR * 0.05)), 0.3, 0.18), -4)


def rideau():
    d = 1.6
    n = int(SR * d)
    t = tt(d)
    souffle = bp(rng.normal(0, 1, n), 250, 2600) * (np.sin(np.pi * t / d) ** 1.4)
    velours = bp(rng.normal(0, 1, n), 60, 400) * (np.sin(np.pi * t / d) ** 2) * 0.6
    cloche = np.zeros(n)
    for i, (f, at) in enumerate([(1568, 0.95), (2093, 1.08), (2637, 1.2)]):
        k = int(SR * at)
        tb = tt(d - at)
        cloche[k:] += (np.sin(2 * np.pi * f * tb) + 0.3 * np.sin(2 * np.pi * f * 2.76 * tb)) * env(len(tb), 0.002, 0.5) * 0.25
    return norm(verb(souffle * 0.5 + velours + cloche, 0.6, 0.25), -4)


def ting():
    n = int(SR * 0.9)
    t = tt(0.9)
    x = (np.sin(2 * np.pi * 3136 * t) + 0.5 * np.sin(2 * np.pi * 4700 * t) + 0.2 * np.sin(2 * np.pi * 7840 * t)) * env(n, 0.001, 0.22)
    return norm(verb(x, 0.4, 0.25), -8)


def bravo():
    d = 2.4
    n = int(SR * d)
    out = np.zeros(n)
    for _ in range(140):                                   # une petite foule qui applaudit poliment
        st = int(rng.uniform(0, d - 0.1) * SR * (0.6 + 0.4 * rng.random()))
        m = int(SR * 0.03)
        c = bp(rng.normal(0, 1, m), 700 + rng.random() * 800, 3500 + rng.random() * 2500) * env(m, 0.0007, 0.008)
        out[st:st + m] += c * rng.uniform(0.3, 1)
    out *= np.minimum(1, tt(d) / 0.15) * np.minimum(1, (d - tt(d)) / 0.9)
    return norm(verb(out, 0.5, 0.2), -6)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(out, exist_ok=True)
    sons = {'pinceau1': pinceau(1), 'pinceau2': pinceau(2), 'pinceau3': pinceau(3), 'tapote': tapote(), 'pas1': pas(11), 'pas2': pas(12),
            'harpe': harpe(), 'cadre': cadre(), 'rideau': rideau(), 'ting': ting(), 'bravo': bravo()}
    for k, x in sons.items():
        sf.write(os.path.join(out, f'{k}.wav'), x.astype(np.float32), SR, subtype='PCM_16')
        print(f'{k:10s} {len(x) / SR:5.2f} s  crête {20 * np.log10(np.max(np.abs(x)) + 1e-9):6.1f} dBFS')


if __name__ == '__main__':
    main()
