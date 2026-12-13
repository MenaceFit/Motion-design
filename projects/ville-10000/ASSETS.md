# ASSETS — sources et licences

**Aucun asset tiers téléchargé.** Toute la 3D, le son et la musique sont générés par le code de ce dossier.

| Élément | Source | Licence |
|---|---|---|
| Ville (maisons, toits, routes, trottoirs, clôtures, arbres, buissons, lampadaires) | procédural — `shared/city.mjs`, `src/scene/City.tsx` | œuvre originale (propriété de l'auteur de la série) |
| Personnages, accessoires de métier, fantôme | procédural — `src/scene/Character.tsx`, `shared/metiers.mjs` | œuvre originale |
| Lampadaire héros, halos, ciel, étoiles, particules | procédural — `src/scene/Stage.tsx`, `src/scene/materials.ts` | œuvre originale |
| Musique « nuit 96 BPM » (boucle 20 s) | synthèse — `scripts/audio.py` (`music()`), export `audio/musique-nuit-96bpm-boucle20s.mp3` | œuvre originale, libre de droits, sans Content ID tiers |
| SFX (pop, tick, whoosh, grésillement, interrupteur, lueur chaude, boing, hop, carillon…) | synthèse — `scripts/audio.py`, `tools/sfx_synth.py` ; exports `audio/sfx/*.wav` | œuvre originale, libre de droits |
| Ambiance grillons | synthèse — `scripts/audio.py` (`crickets()`) | œuvre originale |
| Police Archivo Black | `@fontsource/archivo-black` 5.1.0 (Omnibus-Type) | SIL Open Font License 1.1 — usage commercial OK |
| Emojis des pastilles métier | police système Noto Color Emoji (Google) | SIL Open Font License 1.1 |

## Logiciels (rendu, pas d'assets)
| Outil | Version | Licence |
|---|---|---|
| Remotion (`remotion`, `@remotion/cli`, `@remotion/three`) | 4.0.290 | **Remotion License** : gratuite pour un particulier, une entreprise ≤ 3 salariés ou une association ; **licence entreprise payante au-delà** (remotion.pro/license). Vérifiée dans `node_modules/remotion/LICENSE.md` le 2026-11-28. |
| three.js | 0.171.0 | MIT |
| @react-three/fiber / drei | 8.17.10 / 9.117.3 | MIT |
| pedalboard (mix) | 0.9 | GPLv3 (outil de production, n'affecte pas les fichiers produits) |
| ffmpeg | 6.1 | LGPL/GPL |

Packs CC0 (Kenney, Quaternius) : non utilisés pour l'instant. Si un pack est ajouté un jour, noter ici
le nom, l'URL, la version et la licence CC0 de chaque fichier.
