# SOUND_CUES — Vidéo n°1 « La ville est vide »

Généré depuis `shared/video01.mjs` (source unique : l'animation et le son lisent les mêmes frames).
Tous les sons sont **synthétisés** par `scripts/audio.py` (aucun échantillon externe). Fichiers isolés : `audio/sfx/`.

| Temps | Frame (30 fps) | Son | Gain | Fonction |
|---|---|---|---|---|
| 0,00 s | 0 | `thump` | -6 dB | punch du hook |
| 0,20 s | 6 | `sizzle` | -8 dB | lampadaire qui grésille |
| 0,93 s | 28 | `lamp_on` | -7 dB | le lampadaire s'allume |
| 1,13 s | 34 | `whoosh_long` | -11 dB | dolly arrière (révélation) |
| 2,00 s | 60 | `tick` | -9 dB | compteur tick sur 0 |
| 2,40 s | 72 | `tick` | -9 dB | compteur tick sur 0 |
| 2,80 s | 84 | `tick` | -8 dB | compteur tick sur 0 |
| 3,53 s | 106 | `blip` | -14 dB | emplacement vide clignote |
| 3,87 s | 116 | `blip` | -14 dB | emplacement vide clignote |
| 4,20 s | 126 | `blip` | -14 dB | emplacement vide clignote |
| 4,40 s | 132 | `pop` | -6 dB | pop du personnage fantôme |
| 4,70 s | 141 | `boing` | -10 dB | étiquette qui rebondit |
| 6,93 s | 208 | `swish` | -14 dB | push-in sur la maison |
| 7,40 s | 222 | `switch` | -8 dB | interrupteur de la fenêtre |
| 7,47 s | 224 | `warm_glow` | -10 dB | lumière chaude qui s'étend |
| 7,87 s | 236 | `chime` | -15 dB | salut de la main |
| 10,87 s | 326 | `swish` | -13 dB | le fantôme laisse place aux variantes |
| 11,13 s | 334 | `pop` | -6 dB | boulanger pop |
| 11,30 s | 339 | `pop_hi` | -10 dB | accessoire (toque) pop |
| 11,60 s | 348 | `hop` | -13 dB | petit saut de joie |
| 12,17 s | 365 | `swish` | -13 dB | swap de tenue |
| 12,27 s | 368 | `pop` | -6 dB | DJ pop |
| 12,43 s | 373 | `pop_hi` | -10 dB | accessoire (casque) pop |
| 12,73 s | 382 | `hop` | -13 dB | petit saut de joie |
| 13,30 s | 399 | `swish` | -13 dB | swap de tenue |
| 13,40 s | 402 | `pop` | -6 dB | pompier pop |
| 13,57 s | 407 | `pop_hi` | -10 dB | accessoire (casque) pop |
| 13,87 s | 416 | `hop` | -12 dB | saut de joie |
| 14,80 s | 444 | `whoosh_long` | -13 dB | retour plan large |
| 15,67 s | 470 | `shimmer` | -15 dB | halo qui pulse |
| 16,67 s | 500 | `shimmer` | -16 dB | halo qui pulse |
| 17,67 s | 530 | `shimmer` | -17 dB | halo qui pulse |
| 18,07 s | 542 | `whoosh_long` | -12 dB | retour au lampadaire |
| 19,00 s | 570 | `sizzle` | -9 dB | le lampadaire grésille |
| 19,47 s | 584 | `power_down` | -9 dB | le lampadaire s'éteint |

## Couches continues
- **Bourdonnement du lampadaire** (100 Hz + harmoniques) qui suit exactement la courbe de lumière `lampFlickerOn` / `lampFlickerOff`, avec un crépitement à chaque saut de niveau ≥ 0,2 (frames 0, 6, 7, 8, 10, 11, 13, 16, 17, 18, 21, 22, 25, 26, 28 puis 570, 572, 573, 575, 577, 578, 581, 584).
- **Musique** : berceuse nocturne originale, Fa majeur, 96 BPM, 8 mesures = 20,0 s, boucle sans couture (queue de réverb repliée sur le début). Atténuée de 9 dB aux extrémités (raccord de boucle), pleine de 1 s à 18,7 s.
- **Ambiance** : grillons synthétisés (4,1–4,7 kHz), très bas — la ville est vide mais vivante.

## Mix
SFX +3 dB / musique -8 dB avant bus master (compresseur 2,2:1, limiteur -1 dB), puis `tools/finish.sh` : -14 LUFS intégré, true peak -1,5 dBTP.
