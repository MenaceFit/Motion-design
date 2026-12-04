#!/usr/bin/env python3
"""Exporte les sons de la série dans audio/ (SFX individuels + boucle musicale 20 s) pour réutilisation/montage manuel."""
import os, sys, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(__file__))
import audio as A
os.makedirs('audio/sfx', exist_ok=True)
for name, gen in A.GEN.items():
    if gen is None: continue
    x = gen(np.random.default_rng(1))
    sf.write(f'audio/sfx/{name}.wav', x.astype(np.float32), A.SR, subtype='PCM_16')
n = 20 * A.SR; tail = 3 * A.SR
m = A.music(96, n + tail, 1); m[:tail] += m[n:n + tail]; m = m[:n] * 10 ** (-8 / 20)
amb = A.crickets(n, 1)
sf.write('audio/musique-nuit-96bpm-boucle20s.wav', (m + amb).astype(np.float32), A.SR, subtype='PCM_16')
print('ok', sorted(os.listdir('audio/sfx')))
