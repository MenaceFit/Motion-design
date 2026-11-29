---
name: tiktok-live
description: Live TikTok interactif « La Grande Place » — chaque nouvel abonné rejoint une file, le graffeur (robot) peint sa photo de profil en pochoir sur un mur, la laisse admirer, l'efface et passe au suivant ; régie web, répétition simulée, Claude en modération des photos, suite de tests complète. À utiliser pour lancer, modifier, tester ou dépanner un live interactif, ou pour brancher d'autres événements de live.
---

# tiktok-live — La Grande Place

Code : `projects/ville-10000/live/`. Mode d'emploi : `live/README-LIVE.md`. Rapport de tests : `live/TESTS.md`.

## Commandes
```bash
npm run live:build                      # construit la scène (live/scene/dist)
npm run live:sim                        # répétition : faux abonnés avec photos d'exemple -> out/live-sim/ (jamais data/)
npm run live -- --user <compte>         # live réel ; --sign-key <Euler> --host 0.0.0.0 --port --rythme --prep
npm test                                # 56 tests (~1 min) ; npm run test:complet (+ endurance + navigateur, ~6 min)
npm run live:review                     # captures de chaque phase (rythme « lent »)
```
Scène `?fps` (images/s), `?zones` (zones couvertes par l'interface TikTok), `?cam=dist,hauteur,profondeur,elevation`, `?son=0`, `?debug`.

## Architecture (modules purs et testables)
| Module | Rôle |
|---|---|
| `core/entrants.mjs` | utilisateur TikTok v1/v3 → `{tiktokId, uniqueId, nickname, avatarUrl}` ; séries de cadeaux (`gift.type === 1` en v3) ; `!moi` |
| `core/queue.mjs` | `LiveQueue` : machine à états à **horloge injectée** ; phases `approche / peinture / pose / effacement` ; rythmes `normal` 10,6 s, `soutenu` (>3 en file) 6,8 s, `rush` (>10) 4,2 s, `lent` (revues), `test`/`eclair` (tests) ; ordre strict ; secours si la tête n'est pas prête 12 s **après être arrivée en tête** ; pause, `eraseNow` (panique), `skip`, `remove` |
| `core/portrait.mjs` | téléchargement borné (5 s, 8 Mo, types, flux sans fin) ; pochoir 512 px : `normalise`, saturation ×1,35, médiane 5, flou 0,8, **k-means en Lab, centre ×3**, filtre majoritaire 5×5, contours Sobel > 150 dilatés ; avatar gris par défaut → monogramme ; `limitInputPixels` 40 Mpx |
| `core/portrait-pool.mjs` | calcul en `worker_threads` (2) : fil principal libre (latence p99 240 → 35 ms) ; 3 redémarrages max puis repli |
| `core/claude.mjs` | `client.beta.messages.parse`, `claude-opus-5-5`, effort `low`, `betaZodOutputFormat(Apparence)` avec `photo_ok`, `fallbacks: 'default'` + bêta `server-side-fallback-2026-07-01` ; refus → photo non diffusable |
| `core/artist.mjs` | ne lève jamais : photo → portrait (pool) + Claude (si clé) ; sinon couleurs locales ; raison de secours précise |
| `core/registry.mjs` | **journal en ajout seul** (synchrone) + instantané atomique regroupé ; rejeu au démarrage ; `Registry.load` en lecture seule |
| `sources/tiktok.mjs` | `attachHandlers`, `connectTikTok` (dépendances injectables, reconnexion 5→60 s, indicateur explicite), `replaySource` (trames binaires → vrai décodeur) |
| `server.mjs` | file de préparation FIFO ×3, portraits **en mémoire** servis seulement pour l'item en cours et les 2 suivants (`no-store`), `/health`, `/test/frame` (mode test uniquement), reprise de la file au démarrage, 127.0.0.1 par défaut |
| `scene/` | Vite + r3f : `Mural.tsx` (mur de briques, shader de peinture en zigzag + brouillard de bombe + buff avec coulures, tag), robot sur nacelle ciseaux qui vise le front de peinture, file de fantômes, HUD |

## Leçons (toutes issues des tests)
- **GLSL** : `smoothstep` exige des bornes croissantes (inversées = indéfini → le portrait s'affichait d'un coup sous SwiftShader).
- **r3f = second moteur React** : ne jamais `dispose()` une texture dans un effet du composant parent : la scène peut encore la
  référencer pendant un rendu → elle est renvoyée au GPU puis orpheline (fuite). Libération différée (1,5 s) + caches LRU bornés
  (`setLabelCacheLimit`, `setMaterialCacheLimit`) ; l'étiquette relit le cache à chaque rendu pour rester « récente ».
- **Synchronisation écran ↔ serveur** : un message n'arrive qu'en retard → `t0 = min(t0, candidat)` ; réaligner seulement à la
  sortie d'une pause ; en pause, figer le temps écoulé envoyé par le serveur.
- **Perspective** : la tête d'un personnage devant le mur se projette ~0,55 m plus bas sur le mur → texte au-dessus de 0,8 m.
- **Rendu logiciel** : les captures prennent 2–3 s ; vérifier une phase avec le rythme `lent` et des attentes sur `window.__live`.
- **Tests navigateur** : `playwright` en devDependency à la **même version** que l'installation globale (1.63.0) ; lancer Chromium
  avec `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- **Trames TikTok de test** : `tests/tiktok-frames.mjs`. Compléter les objets avec `T.decode(new Uint8Array())`.
  `createBaseWebcastPushFrame` renvoie un `BinaryWriter` déjà encodé (`.finish()`). Le type interne `Text` (displayText)
  n'est pas exporté sous ce nom : écrire l'objet complet (`pieces: []`).

## Règles
Tout abonné du live est peint, dans l'ordre. Les cadeaux ne donnent jamais de priorité. Les photos restent en mémoire
seulement le temps du portrait et ne sont jamais écrites. Claude vérifie qu'une photo est diffusable (sans clé : bouton
panique de la régie). Une simulation ou un test n'écrit jamais dans `data/residents.json` (garde-fou testé).
