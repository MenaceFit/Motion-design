---
name: render-pipeline
description: Pipeline de rendu Remotion 3D (react-three-fiber, WebGL logiciel) pour vidéos verticales 1080×1920 — commande unique par épisode, stills de contrôle aux frames clés, vérification des zones de sécurité TikTok/Reels/Shorts (220 px haut, 420 px bas, 160 px droite), coûts de rendu mesurés, mux audio, finition -14 LUFS H.264 et QC. À utiliser pour tout rendu/export/vérification avant livraison.
---

# render-pipeline — du minutage au MP4 livrable

Projet de référence : `projects/ville-10000/`. Une commande :
```bash
cd projects/ville-10000 && npm run episode -- --numero 2          # final 1080×1920
npm run episode -- --numero 2 --draft                              # brouillon 540×960 (4× plus rapide)
npm run episode -- --numero 2 --no-render                          # son + stills seulement
```
Étapes : ingestion → minutage (`shared/*.mjs`, source unique image + son) → `scripts/audio.py` →
`remotion render --muted` → mux (ffmpeg) → `tools/finish.sh` (loudnorm 2 passes -14 LUFS / -1,5 dBTP,
H.264 High CRF 17, yuv420p, GOP 2 s, faststart) → `tools/qc_check.py` → stills (+ variante zones) → légende.
Sorties : `out/video-NN.mp4`, `out/video-NN-legende.txt`, `out/video-NN-stills/`, `out/tmp-NN/` (props,
plan audio, stems, événements QC).

## Voix off (ElevenLabs ou autre)
Répliques déclarées dans le minutage (`voice: [{id, f, max, text}]`), fichiers `voix/<vidéo>/<id>.(wav|mp3)`.
`audio.py` décode via ffmpeg, coupe les silences (-42 dB), cale chaque réplique sur sa frame, signale celles qui
dépassent `max`, compresse la voix et baisse la musique de 9 dB sous elle. Nouvelle voix sans re-rendu :
`npm run episode -- --numero N --remix` (réutilise `out/tmp-NN/silent.mp4`, sinon l'image du MP4 livré).

## Environnement (conteneur cloud)
```bash
export CHROMIUM_PATH=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
# remotion.config.ts : setChromiumOpenGlRenderer('swangle') (WebGL sans GPU) ; GL=angle en local avec GPU
```

## Coûts mesurés (4 CPU, SwiftShader, 1080×1920, ville 36 maisons)
| Configuration | s / image (1 navigateur) |
|---|---|
| EffectComposer (RenderPass HalfFloat + tilt-shift H/V + Output + MSAA 4) | 15–17 |
| idem sans MSAA + FXAA | 9–10 |
| **rendu direct + antialias natif + flou DOM `backdrop-filter` (retenu)** | **5,5–7** |
| sans post du tout | 4,5–6,5 |
| ombres 2048 → 1024 | −0,1 (négligeable) ; sans ombres −1,5 |
Concurrence 4 ≈ ×2,5 de débit. ⇒ 20 s à 30 fps ≈ 25–35 min. **Toujours profiler avec
`node scripts/bench.mjs <frames> '<variantes JSON>'` avant un long rendu** : une estimation « 2 h » au
départ d'un rendu est un signal pour arrêter et optimiser, pas pour attendre.

Leçons :
- En WebGL logiciel, chaque passe plein écran coûte ~1 s : éviter EffectComposer. Faux bloom = sprites
  additifs ; profondeur de champ = `DepthBlur` (2 bandes `backdrop-filter: blur()` masquées en dégradé,
  1 px en gros plan → 6 px en plan large), calculé par le compositeur du navigateur.
- Lumières dynamiques : ≤ 2 `PointLight` par plan. Le reste en émissif + sprites.
- `InstancedMesh` pour tout objet répété (≈ 30 draw calls pour une ville entière).
- Cutaway caméra : `camera.near = dist − max(3.4, 0.55·dist)` supprime les objets entre la caméra et le
  sujet (rangée de maisons de devant) sans toucher aux ombres.

## Stills de contrôle (obligatoires avant le rendu final)
```bash
node scripts/stills.mjs --comp Video01 --seconds 0.5,2.5,5,9,13,16,19 --out stills/v1 [--safe] [--props p.json]
python3 scripts/sheet.py planche.jpg stills/v1/*.jpg --cols 4 --w 320   # planche contact à relire
```
Un seul bundle, 3–4 rendus parallèles (~20 s/still). Les regarder réellement (outil Read) et vérifier :
1. texte lisible en vignette 320 px de large ; 2. rien d'important dans les zones rouges (`--safe`) ;
3. sujet non masqué (accessoire sur les yeux, caméra dans un mur, étiquette sous le compteur) ;
4. continuité : la frame de fin raccorde à la frame 0 si la vidéo boucle.

## Zones de sécurité 1080×1920 (`src/overlay/Overlay.tsx` → `SAFE`)
| Zone | Réservée | Contenu interdit |
|---|---|---|
| haut | 0–220 px | texte, compteur, visages |
| bas | 1500–1920 px (420 px) | légende plateforme, boutons |
| droite | 920–1080 px (160 px) | colonne like/commentaire/partage |
Boîte utile : x 60–920, y 220–1500, **centre horizontal x = 490** (pas 540). Les textes sont auto-ajustés
(`fitSize`) à 860 px de large ⇒ débordement impossible. Compteur à y 238, hooks y 300–620, textes bas y 1236–1480.
Les étiquettes 3D bougent : contrôler les plans avec saut/rebond (l'étiquette suit le saut à 35 %).

## Corriger sans tout re-rendre (raccord par segments)
Un défaut localisé (ex. saut de caméra f440) ne justifie pas 30 min de rendu : corriger le code, re-rendre
uniquement les plages touchées (`--frames=440-492 --crf=10 --muted`), puis raccorder au `silent.mp4`
existant avec `trim=start_frame/end_frame` + `concat` (ffmpeg), remuxer le son et relancer `finish.sh` + QC.
Attention aux effets de bord : changer la taille d'un texte change toutes ses frames (re-rendre jusqu'à sa
sortie). Vérifier ensuite la différence moyenne entre images aux raccords (doit rester ≈ la médiane).

## Détection des sauts et du raccord de boucle
Différence moyenne entre images consécutives (gris, 135×240) : médiane ≈ 2,5–3 sur ce style. Tout pic
> 25 qui n'est pas un effet voulu (scintillement de lumière, coupe) = saut à corriger. Cas vécu : courbe
`decel` (bezier .05,.7,.1,1) sur un dolly 7,9 → 50 : vitesse initiale énorme → saut de 48. Remplacée par
`reveal`. Raccord de boucle f599→f0 : comparer visuellement les deux images (seul le hook doit changer).

## QC (bloquant, `tools/qc_check.py`)
Format 1080×1920 / 30 fps / H.264 yuv420p, frames noires, images figées ≥ 1,5 s, -14 LUFS ±1, true peak
≤ -1 dBTP, synchro SFX ↔ événements (`out/tmp-NN/events.json`). Un export n'est livré que si le QC est OK.
Le noir partiel volontaire (fondu de boucle) n'est pas un noir complet : vérifier qu'il n'est pas signalé.
- **True peak** : masteriser dans `scripts/audio.py` (-14 LUFS, limiteur, true peak ×4 ≤ -2,5 dBTP) pour que
  `finish.sh` n'applique qu'un gain linéaire. Vécu : +0,6 dBTP après loudnorm « dynamique », puis -0,3 dBTP
  causé par UN échantillon de crépitement à attaque instantanée que l'AAC fait déborder → attaque 1,5 ms.
- Les avertissements de synchro (> ±50 ms) sur un son à t = 0, un son à attaque lente (whoosh, shimmer) ou
  deux sons rapprochés sont des erreurs du détecteur d'onsets : le placement est à l'échantillon près.
  Les signaler honnêtement, ne pas les « corriger » en décalant les sons.
