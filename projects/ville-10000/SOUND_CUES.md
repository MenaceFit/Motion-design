# SOUND_CUES — Vidéo n°1 « La ville est vide »

Généré depuis `shared/video01.mjs` (source unique : l'animation et le son lisent les mêmes frames).
Tous les sons sont **synthétisés** par `scripts/audio.py` (aucun échantillon externe). Fichiers isolés : `audio/sfx/`.

## Voix off (ElevenLabs — script : `voix/video-01/SCRIPT-ELEVENLABS.md`)

| Début | Réplique | Durée max | Texte |
|---|---|---|---|
| 0,10 s | `v1` | 1,5 s | Cette ville est vide. |
| 1,40 s | `v2` | 2,1 s | Zéro habitant… sur dix mille. |
| 3,73 s | `v3` | 3,0 s | Commente ton pseudo… et ton personnage apparaît ici. |
| 7,20 s | `v4` | 3,4 s | Abonne-toi… ta fenêtre s'allume. Tu vis ici. |
| 11,13 s | `v5` | 3,6 s | Ajoute ton métier : boulanger… DJ… pompier. |
| 15,27 s | `v6` | 2,9 s | Le premier qui commente devient l'habitant numéro un. |
| 18,27 s | `v7` | 1,7 s | Abonne-toi pour te voir demain. |

La musique baisse de 9 dB sous la voix (enveloppe : attaque 20 ms, relâche 300 ms).

## SFX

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
| 8,73 s | 262 | `click` | -9 dB | tap sur S'ABONNER |
| 8,83 s | 265 | `blip` | -12 dB | devient ABONNÉ |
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
| 18,80 s | 564 | `click` | -9 dB | tap sur S'ABONNER |
| 18,90 s | 567 | `blip` | -12 dB | devient ABONNÉ |
| 19,00 s | 570 | `sizzle` | -9 dB | le lampadaire grésille |
| 19,47 s | 584 | `power_down` | -9 dB | le lampadaire s'éteint |

## Couches continues
- **Bourdonnement du lampadaire** (100 Hz + harmoniques) qui suit la courbe de lumière, crépitement (attaque 1,5 ms) à chaque saut de niveau ≥ 0,2.
- **Musique** : berceuse nocturne originale, Fa majeur, 96 BPM, 8 mesures = 20,0 s, boucle sans couture. -9 dB aux extrémités (raccord).
- **Ambiance** : grillons synthétisés (4,1–4,7 kHz), très bas.

## Mix
Mastering dans `audio.py` : -14 LUFS, limiteur, true peak ≤ -2,5 dBTP ; `tools/finish.sh` n'applique ensuite qu'un gain linéaire.
