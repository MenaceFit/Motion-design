# Changelog — bibliothèque motion design

## 2026-11-03 — Mise en place initiale

### Environnement
- Inventaire des capacités réelles → `documentation/environment.md`.
- Installés et testés : OpenCV, PySceneDetect, librosa, faster-whisper (sans modèle), Remotion
  4.0.290, Blender 5.2.3 (bpy).
- Bloqués : huggingface.co, Demucs, GitHub downloads, Freesound, Pixabay, PyTorch.

### Références analysées (5)
- ref01 → nouveau style **Neon Explainer**
- ref02 → nouveau style **Golden Neuro**
- ref03 → nouveau style **Night Chat Story**
- ref04 + ref05 → nouveau style **Minimal Line** (même créateur, même langage)
- ADN commun du créneau documenté dans `references/index.md`.

### Outils créés (tous testés sauf mention)
- `tools/analyze_reference.py` — analyse automatique d'une référence.
- `tools/sfx_synth.py` — 13 SFX procéduraux originaux.
- `tools/qc_check.py` — QC format/noir/figé/loudness/synchro A/V.
- `tools/finish.sh` — loudnorm 2 passes + export plateforme.
- `tools/transcribe_words.py` — mode `--script` testé (limite : voix sèche uniquement ; sur ref04
  avec musique, mots placés ~0,3–0,5 s trop tôt) ; mode `--model` non testé (modèle inaccessible).
- `templates/remotion-kinetic` — compositions `KineticWords` et `LineStory` rendues et validées.
- `templates/blender/gold_bust_test.py` — rendu test validé.
- `templates/after-effects/*` — **non testés** (AE indisponible).

### Apprentissages (erreurs trouvées par le QC pendant les tests)
1. Scale d'entrée 0,35 → mot illisible 3 frames : passer à ≥ 0,7.
2. Bug d'échelle multipliée partant de 0 (drift) → vérifier toutes les valeurs initiales.
3. Mots longs qui débordent → auto-fit obligatoire.
4. Banding des dégradés sombres → grain animé en overlay.
5. Sortie Remotion en `yuvj420p` → forcer `yuv420p`.
6. True peak -0,8 dBTP après AAC → loudnorm à TP -1,5.
7. Blender : shade_smooth ne s'applique qu'à la sélection ; monde gris par défaut.

### Prochaines étapes proposées
- Bibliothèque de personnages SVG originaux (mascotte « pilule » propre, pictos Minimal Line).
- Composants de transition Remotion : light sweep, glitch, morph, palette shift.
- Composant HUD de série (inspiré du principe ref03, design original).
- Composant compteur + graphique (Minimal Line, ref05).
- Débloquer huggingface.co → tester la transcription mot à mot réelle.
- Première vidéo complète originale (script fourni ou proposé) dans le style choisi.

### Snippet — couleurs d'accent (k-means sur pixels saturés)
```python
hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); m = (hsv[...,1] > 110) & (hsv[...,2] > 120)
_, l, c = cv2.kmeans(img[m].astype(np.float32), 4, None, (3, 20, 1), 3, cv2.KMEANS_PP_CENTERS)
```

## 2026-11-03 (2) — Texte 3D, prompt → vidéo, musique, viralité

### Installé
- npm : @remotion/three, three 0.171, @react-three/fiber 8, drei 9, postprocessing 6.37,
  @remotion/{transitions, motion-blur, noise, paths, shapes, layout-utils, media-utils},
  polices Anton, Archivo Black, Bebas Neue.
- pip : pedalboard (EQ/compression/reverb/limiteur), pyloudnorm, edge-tts/gTTS (inutilisables : hôtes bloqués).
- apt : libttspico-utils (voix fr hors ligne), espeak-ng, sox, fonts-noto-color-emoji.

### Créé
- `Text3D` / `Text3D30` (Remotion + Three.js) : texte extrudé biseauté, entrées flip/slam/twist,
  relais de sortie, caméra Perlin + impact sur accents, halo, particules, emojis, barre de progression.
- `tools/tts_voice.py`, `tools/music_gen.py`, `tools/mix_audio.py`, `tools/make_video.py`.
- Skill `prompt-to-video` ; `documentation/virality.md` (recherche sourcée, limites des données).

### Apprentissages (mesurés)
- Bloom = 7 s/frame sans GPU → halo additif ; SVG feTurbulence = 0,65 s/frame → tuiles PNG.
- Rendu WebGL logiciel : coût fixe ~0,7 s/frame même scène vide ; la résolution interne (dpr) ne
  change presque rien → le goulot n'est pas le remplissage de pixels.
- Concurrence 4 sur 4 CPU sature SwiftShader (≈3 s/frame effectif) — à comparer avec concurrence 1–2.
- Blocs de mots : coller les mots-outils (≤ 3 lettres) au mot suivant, couper sur la ponctuation,
  2 lignes au-delà de 8 caractères ; le dernier mot reste à l'écran.
- Monétisation : TikTok Creator Rewards ne paierait que les vidéos > 1 min (sources tierces) ;
  YouTube « contenu inauthentique » vise templates répétitifs et textes sans narration ;
  voix de synthèse → label IA TikTok.

## 2026-11-03 (3) — Vers le niveau pro : narration visuelle 3D

### Constat
Les 5 références racontent par l'image (une métaphore par idée : balance, serrure, montagne,
foule qui part, compteurs). La v1 « texte 3D seul » n'avait pas cette dimension.

### Créé
- `src/Scenes3D.tsx` : 24 objets-métaphores 3D originaux, personnages capsule + 6 actions, foule
  avec héros, graphique (4 tendances), compteur 3D, escalier, versus, emoji 3D.
- Moteur de scènes : une scène par phrase calée sur la voix, texte en bas quand une scène est
  présente, poussée caméra + light sweep (ref02) au changement, bascule chaude au climax (ref01),
  whoosh + pop sonores à chaque scène.
- `tools/compare_to_refs.py` + `references/refs_profile.json` : benchmark mesuré contre les refs.
- Composition `Gallery3D` (planche de contrôle de tous les objets).

### Profil mesuré des références (contenu seul, 30 fps)
Changements de plan 16–51/min ; plus longue image figée 0,2–2,1 s ; 0,9–2,3 événements visuels/s ;
mouvement moyen 0,6 (Minimal Line) à 9,5 (Golden Neuro).

### Erreurs corrigées (QC visuel)
- Lunette d'horloge sur le mauvais axe ; scènes trop petites (×1,3) ; « chute » de foule illisible
  (seul le héros tombe) ; texte 2 lignes aligné à gauche (lignes centrées une à une) ;
  chevauchement de sortie de scène trop long (0,25 → 0,12 s).

## 2026-11-03 (4) — Qualité de rendu et précision des textes (v3)

### Recherche (sources dans la réponse à l'utilisateur)
- Sous-titres mot à mot surlignés = style le plus utilisé en short-form (sources vendeurs, consensus) ;
  gras 700+, contour/ombre, 3–7 mots par ligne, hors zone d'interface basse.
- Retenue : mettre en avant les mots-clés au bon moment plutôt que tout animer.
- Étude 2024 (symposium GRID) : l'interpolation des keyframes influe sur la lisibilité.
- RoomEnvironment + PMREMGenerator (doc three.js) : éclairage par image sans HDRI externe.

### Appliqué
- Mode `keywords` + `Captions.tsx` (karaoké), split bicolore ref01, rendu studio (PMREM,
  clearcoat, dégradé de face, rim light, ombres de contact), entrée plus lisible, timings par
  durée réelle des mots, mise en page à 3 étages (objet / mot-clé / sous-titres).

### Erreurs corrigées (QC visuel)
- Espaces entre mots des sous-titres « mangés » par le contour épais → marge 17 px.
- Mot-clé 3D collé aux sous-titres → remonté ; personnage qui tombe sur son voisin → chute vers la caméra.

## 2026-11-03 (5) — Intégration des librairies d'animation et des banques SFX (v4)

- Évaluation de ~60 librairies/sources fournies par l'utilisateur → `documentation/libraries.md`
  (critère : déterminisme image par image + licence commerciale).
- Intégré : **GSAP** (courbes d'easing : cascade de lettres 3D, éclats, pop des sous-titres),
  **cannon-es** (scène `physics` : pièces/blocs/balles avec vraie gravité, simulation précalculée),
  **Lottie** (@remotion/lottie + animation originale `check.json`), **uisfx** (CC0), **jsfxr**,
  **ZzFX** → bibliothèque de 344 SFX + son sémantique par scène.
- Installé, en réserve : Anime.js, Matter.js, Zdog. Bloqués par le réseau : toutes les banques
  sonores web, LottieFiles, remotion.media.
- QC visuel v4 : icônes blanches en thème gold (→ `iconColor`), haut des objets coupé (→ y 1,6,
  échelle 1,15), graphique trop haut (→ ×1,8), dernière barre blanche.

## 2026-11-04 — Nouveau genre : glow-up interactif (projet principal de l'utilisateur)
- Analyse de ref06/07/08 (2 comptes, même formule) → `references/visual-styles/interactive-glow-up.md` :
  compte à rebours + jauge, vote en commentaire, récap « vous avez choisi », SMS, mission en 3 temps,
  > 60 s, SFX très denses (~4,5/s), 2D flat à contours épais.
- Projet `projects/teddy-j30/` : bible de série et DA (`BIBLE.md`), script de l'épisode 1
  (`ep01-J30-script.md`), fiche personnage (`design/character-sheet.png`, SVG original).
- Choix clé : on transforme les habitudes et le style de Teddy, pas son corps (marque, monétisation, ton).
- Prochaine brique technique : rig 2D SVG de Teddy dans Remotion (expressions, tenues par niveau,
  mèche antenne), décors, HUD, carte de vote, téléphone.

## 2026-11-04 (2) — Teddy : rig 2D + 15 premières secondes de l'épisode 1
- Mesure image par image des sous-titres des refs (pop 0,45 → 1,15 → 1,0 en ~6 frames, 1–2 mots,
  pas de sortie) → `PunchCaptions` + regroupement français (mots-outils, mots-clés, expressions).
- Rig 2D SVG de Teddy (8 expressions, poses, squash & stretch, mèche à ressort, niveaux 1/5),
  décor Grotte, HUD slam, annotations, faire-part 3D CSS, badge Diamant → Carton qui se brise.
- `tools/teddy_build.py` : épisode JSON → voix calée, sous-titres, musique (drop sur le HUD), SFX, mix.
- Rendu `teddy-ep01-part1` : 15,2 s, 60 fps, -14,0 LUFS, synchro médiane 13 ms. Skill `teddy-series`.
- Typographie des sous-titres de la série passée en Anton (plus proche du genre, demande utilisateur).

## 2026-11-04 (3) — Teddy épisode 1 complet (59 s)
- 24 répliques, 3 voix (pitch/speed par ligne), sous-titres avec frontières de ponctuation.
- Décor beaucoup plus sale + gags (sweat autonome, mouches masquées, chat avec valise, chute
  « crêpe », pizza sur le visage), SMS tape/efface/pouce/vu, story du rival, vocal de Mamie Jo,
  checklist, vote DOUCHE ✕ CHAMBRE.
- QC : 59,2 s, 60 fps, -13,9 LUFS, synchro médiane 1 ms. Fichier de publication `ep01/PUBLICATION.md`.
- Erreur corrigée : chute à plat → personnage hors cadre ; remplacée par un écrasement cartoon.

## 2026-11-04 (4) — Épisode 2 « La douche » + moteur ElevenLabs
- `tools/tts_voice.py` : moteur ElevenLabs (voix par personnage, horodatage par caractère, prosodie
  enchaînée), repli automatique hors ligne + `voice_report.json` ; `tools/elevenlabs_voices.py`.
- ElevenLabs non joignable dans cette session (domaine bloqué, pas de clé) → ép. 2 rendu en repli Pico.
- Nouveaux éléments : salle de bain, rideau, douche-placard, eau, Teddy gelé/serviette/propre, mousse,
  couloir, Bzz en vacances, Croquette qui applaudit, éphéméride qui se tourne, jauge animée,
  vote et téléphone paramétrables.
- QC visuel : flacon hors cadre au zoom, rideau qui masquait les yeux → corrigés avant rendu.

## 2026-11-04 — Ép. 1 : voix ElevenLabs de l'utilisateur
- Prise unique de 51 s (voix Liam, eleven_v4) découpée en 24 répliques : silences mesurés (ffmpeg silencedetect),
  points de coupe vérifiés par transcription Whisper base (sherpa-onnx, modèle téléchargé depuis GitHub, HF bloqué).
- Pipeline : `<dossier épisode>/voice/<id>.(wav|flac|mp3)` = prise fournie, utilisée en priorité par `teddy_build.py`
  (moteur « file » de `tts_voice.py`). Mots placés sur la zone voisée au prorata des syllabes (±120 ms).
- Connecteur ElevenLabs : génération possible mais « free generations busy » aux heures chargées ; l'audio généré n'est
  pas téléchargeable depuis le conteneur (api.us.elevenlabs.io, elevenlabsusercontent.com bloqués) → passer par un fichier.

## 2026-11-28 — « La Ville des 10 000 » : moteur 3D + vidéo n°1
- 6 nouvelles skills : `city-engine`, `character-rig`, `motion-design`, `hook-builder`, `render-pipeline`,
  `comments-ingest` (valeurs chiffrées, code, pièges rencontrés).
- `projects/ville-10000/` : Remotion 4.0.290 + @remotion/three. Ville procédurale déterministe (seed 10000,
  îlots en spirale, parcelle n = habitant n, instancing ≈ 30 draw calls), personnages chibi animés en code
  (idle, salut, saut, pop squash & stretch, fantôme), 22 métiers pilotés par données, étiquettes billboard
  à taille fixe en pixels.
- Vidéo n°1 « La ville est vide » (20 s, boucle) + composition `Episode` générique (gros plans des arrivants,
  registre au-delà de 8, compteur, récap, appel à commenter). `npm run episode -- --numero N`.
- Ingestion des commentaires : nettoyage, doublons, modération (mots entiers vs sous-chaînes, leet, lettres
  espacées), métier/couleur, numéros stables ; `npm test` couvre les cas de référence.
- Son 100 % synthétisé (`scripts/audio.py`) : berceuse 96 BPM bouclable, grillons, grésillement calé sur la
  courbe de lumière, 18 SFX.
- Leçons de rendu (WebGL logiciel) : EffectComposer = +5 s/image → flou de profondeur fait par le compositeur
  du navigateur (`backdrop-filter` masqué) ; cutaway caméra par le plan near ; accessoires de tête à
  contrôler (yeux masqués) ; étiquettes qui sautent sous le compteur → suivi du saut à 35 %.
- QC vidéo n°1 : 20,00 s · 1080×1920 · 30 fps · H.264 yuv420p · -13,9 LUFS · true peak -3,4 dBTP · OK avec
  avertissements (détecteur d'onsets sur sons lents/superposés). Rendu 29 min (≈ 2,9 s/image, concurrence 4).
- `tools/finish.sh` : gain linéaire exact (`volume=`) quand il respecte le true peak ; loudnorm seulement sinon
  (loudnorm passait en mode dynamique et remontait les crêtes).
- Corrections après relecture image par image : hook qui débordait à gauche (punch 1,22 → 1,12 compensé),
  saut de caméra f440 (`decel` → `reveal`), retour au lampadaire adouci ; re-rendu par segments + raccord ffmpeg.

## 2026-11-28 (2) — Vidéo n°1 orientée abonnement + voix ElevenLabs + étude du live
- Objectif clarifié par l'utilisateur : **10 000 abonnés**. Texte 7–11 s « ABONNE-TOI… …ET TU VIS ICI. », bouton
  générique « + S'ABONNER → ABONNÉ ✓ » à 7,4 s et à 18,4 s (re-rendu par segments).
- Script ElevenLabs (7 répliques, durées max calées sur les plans) : `voix/video-01/SCRIPT-ELEVENLABS.md`.
- `audio.py` : voix par réplique (ffmpeg, coupe des silences, contrôle de durée, compression) + ducking musique 9 dB ;
  `episode.mjs --remix` pour changer le son sans re-rendre l'image. Testé avec des répliques Pico (non livrées).
- `LIVE.md` : architecture du live « Grande Place » (connecteur TikTok non officiel → bridge Node → Claude vision →
  paramètres de personnage → scène temps réel capturée par LIVE Studio/OBS), risques et plan en 5 étapes.

## 2026-11-28 (3) — Live interactif « La Grande Place » construit
- `projects/ville-10000/live/` : bridge Node (file, registre atomique, cadence serveur, modération, régie WebSocket,
  écoute locale seulement), connecteur TikTok non officiel (`tiktok-live-connector` 2.5 : follow, chat `!moi`, likes,
  cadeaux), simulation de répétition (registre séparé `out/live-sim/`), régie web `/control`.
- Graffeur : photo → apparence (vocabulaire fermé `shared/looks.mjs`) via Claude (`beta.messages.parse`, opus 5.5,
  effort low, fallbacks par défaut) ou mode local (couleurs dominantes). Testé en mode local seulement (pas de clé ici).
- Rig : prop `apparence` (cheveux, accessoires, compagnon chat/chien) ; les épisodes vidéo réutilisent l'apparence du live.
- Scène temps réel Vite + r3f (mêmes composants que les vidéos) : place, podium, robot graffeur à béret, jet de
  peinture, file de fantômes, mur des 10 derniers, cœurs/feux d'artifice, HUD adapté aux zones du live TikTok, son Web Audio.
- Leçons : en vertical il faut reculer la caméra (20 m) sinon le podium tombe dans le chat ; trop d'étiquettes 3D
  chevauchent le HUD (garder tête de file + 3 derniers) ; captures calées sur l'événement `paint` pour vérifier une séquence.
- `npm test` : + test d'intégration du live (registre réel intact, modération, ajout manuel, numéros continus).
- Skill `tiktok-live`.

## 2026-11-29 — Live « La Grande Place » : version testée (le graffeur peint les photos de profil)
- Nouveau concept demandé : chaque abonné rejoint la file ; le robot **peint sa photo de profil** en pochoir sur un mur
  (passes de bombe en zigzag, tag du pseudo + N°), la laisse admirer, **l'efface** (buff avec coulures), passe au suivant.
- Réarchitecture en modules purs testables (`live/core/`), source TikTok à dépendances injectables, rejeu de trames binaires,
  registre journalisé (aucune perte au kill -9), portraits calculés en threads, file de préparation FIFO, régie avec
  bouton panique « Effacer maintenant ».
- **63 tests** (unitaires, contrats TikTok avec le vrai décodeur protobuf et Claude avec faux serveur, intégration,
  endurance 1 000 abonnés, navigateur réel) : 12 bugs trouvés et corrigés, détaillés dans `live/TESTS.md`.
- Non testable ici : connexion TikTok réelle (réseau bloqué), clé Claude, fluidité sur GPU, capture LIVE Studio/OBS.

## 2026-11-29 (2) — Live « La Grande Place » : prêt pour la machine de l'utilisateur + zip
- **Installation sans terminal** : lanceurs double-clic `LANCER-LE-LIVE.bat` (Windows, CRLF), `.command` (Mac),
  `lancer-le-live.sh` (Linux) → `npm ci` au premier lancement → `live/lancer.mjs` (menu répétition / live / diagnostic,
  construction de la scène si besoin, ouverture de la régie, **redémarrage automatique du serveur planté**).
- **Diagnostic** `npm run live:check` : Node, modules natifs (sharp) de CETTE machine, scène, port, disque, réglages,
  clé Claude (vérifiée gratuitement), compte TikTok en live, + **essai à blanc réel** (portrait en thread, serveur, file, registre).
- **Réglages sans ligne de commande** : `live/reglages.json` + `live/cles.txt` (lecture tolérante au Bloc-notes : BOM, CRLF,
  guillemets, `cles.txt.txt`) ; jamais lus en mode test ; gitignorés ; le zip les génère vides.
- **Croissance** : objectif d'abonnés par live (barre sous le compteur, bandeau « OBJECTIF ATTEINT ! » + feu d'artifice,
  palier suivant, réglable depuis la régie), spectateurs en direct, bilan chiffré de fin de live (`out/lives/`).
- **Robustesse** : chien de garde TikTok (connexion figée → relance), qualité d'image automatique (haute → moyenne → basse)
  et fluidité réelle de chaque écran affichée dans la régie, registre résistant aux verrous Windows, port occupé → message clair.
- **88 tests** (+25) ; 5 nouveaux défauts trouvés et corrigés : serveur « zombie » quand le port est occupé (erreur avalée
  par `ws`), test livré cassé par `LICENCES.md`, bandeau de célébration sur deux lignes, test trop strict sous Node 20,
  seuil de qualité auto qui aurait gêné OBS en 25 img/s.
- **Zip** `npm run zip` (sans node_modules, refuse toute clé API) validé par installation à blanc dans un chemin avec
  espaces et accents, Node 22 et Node 20. Pipeline vidéo rendu portable (navigateur Remotion téléchargé hors conteneur,
  `tools/` cherché dans le projet puis dans le dépôt).
- Non testable ici : Windows/Mac réels, connexion TikTok réelle, clé Claude, GPU, capture OBS/LIVE Studio.

## 2026-11-29 (3) — Live : scène cadrée 9:16 dans n'importe quelle fenêtre + fenêtre de capture
- **Bug signalé par l'utilisateur** (capture d'écran) : dans une fenêtre plus petite que 1080×1920, le rendu 3D était
  réduit deux fois et tombait dans un coin (r3f mesurait la taille après le `scale` CSS). Correction `resize.offsetSize`,
  cadre 9:16 centré avec bandes noires, test sur trois tailles de fenêtre (les tests précédents tournaient en taille exacte).
- **Fenêtre de capture** ouverte par le lanceur (Chrome/Edge en mode application, profil dédié) : 9:16 au plus grand,
  sans barre d'adresse, son sans clic, rendu même cachée ; testée en vraie fenêtre sur écran virtuel. Bouton dans la régie.
- **Invitation** quand la file est vide : le robot peint « TON PORTRAIT ICI ? » + « ABONNE-TOI ! », l'efface, recommence
  (aucun faux habitant : rien n'est enregistré, un vrai abonné passe devant).
- État technique (TikTok non connecté) retiré de l'écran diffusé (régie seulement). 95 tests.

## 2026-11-29 (4) — Live : installation légère et disque plein (incident utilisateur)
- Incident réel sous Windows : `npm ci` → `ENOSPC` (disque plein), et le lanceur `.bat` continuait (npm renvoie -4055,
  invisible pour `if errorlevel 1`). Corrigé : `%errorlevel% neq 0`, vérification des modules, nettoyage et message clair.
- **Installation légère** pour le live : 5 modules seulement (`dependencies`), Remotion/scène/tests en `devDependencies` ;
  ~110 Mo au lieu de ~600 Mo (modules + cache), cache npm dans le dossier puis supprimé, place vérifiée avant de télécharger
  (`live/preinstall.mjs`, 250 Mo) ; diagnostic : place sur le disque. Lanceur Mac/Linux testé avec un faux npm.
- 101 tests ; installation légère validée à blanc depuis le zip (Node 22 et 20, 89/89).

## 2026-11-29 (5) — Live : portrait en couleur peint en étapes + corde à polaroïds (référence ref09)
- Référence de l'utilisateur analysée (`references/analyses/ref09/analyse.md`, live tiers « je tague ta photo ») : principes
  repris (portrait en 4 étapes, galerie sur une corde, réaction du peintre), rien de son décor/personnage/texte.
- Portrait refait : atlas en couches (12 teintes vives, croquis, encre, forme du médaillon) ; shader de peinture en étapes
  (papier → croquis → noir et blanc → couleurs → liseré + halo néon) ; bulle du graffeur ; envol du portrait vers une corde
  de polaroïds (10 derniers, en mémoire ; jamais ceux effacés par la panique) ; haut de l'écran recomposé.
- Qualité : la régie affiche la taille réelle du cadre capturé (« capture floue » sous ~1000 px) ; guide OBS 1080×1920
  (clé de diffusion ou caméra virtuelle), écran en portrait. 103 tests.

## 2026-11-29 (6) — Live : « Le peintre de Londres » (décor 2D animé), règles TikTok, lien https pour LIVE Studio
- Nouvelle référence (ref10, live « commente et je peins ton portrait » à Paris) : composition et mécaniques reprises en
  version Londres, rien de son décor/personnage/texte. Décor 2D original animé (Big Ben à l'heure réelle, grande roue,
  bus, Tamise, étoiles, guirlande), peintre animé en cinématique inverse, toile WebGL (peinture en étapes), enseigne et
  textes animés, file d'attente à médaillons, galerie de cadres dorés, objectif de likes → feu d'artifice + cloche.
  20–33 img/s en rendu logiciel (3D : 1–4). L'ancienne Grande Place 3D reste disponible (`?decor=ville`).
- Règles TikTok (extraits officiels) : appel par commentaire « moi » (réglage `appel`), aucun passe-droit contre des
  cadeaux, Claude écarte les photos de jeunes enfants, guide « ce que tu dois faire » (présence, caméra).
- Lien https pour la source « Lien » de LIVE Studio (tunnel Cloudflare gratuit, lanceur choix 3), régie protégée par
  une clé, scène seule accessible par le lien. Vrai tunnel non lançable depuis l'atelier (refus de sécurité) : testé
  avec un faux cloudflared. 113 tests.

## 2026-11-29 (7) — Live : voix du peintre, réactions aux commentaires, album du live
- Voix ElevenLabs v3 de l'utilisateur (prise unique de 1 min 43) découpée en 43 répliques (`voix/peintre/*.mp3` +
  `repliques.json`) : silences + alignement durée/texte, vérifié sur la forme d'onde. Le peintre parle à chaque action
  (probabilités par catégorie, pas de répétition, priorités), bulle = texte dit, bouche synchronisée sur le volume,
  musique baissée pendant qu'il parle. Régie : voix on/off, « faire dire ».
- Apprentissage : sur une prise TTS d'un seul bloc, `[long pause]` ne donne que ~0,35 s de silence, à peine plus que
  les pauses internes : la détection de silences seule ne suffit pas, il faut l'aligner sur la longueur des phrases.
- Chaque commentaire : petite bulle « 💬 pseudo » + hochement de tête (pseudo modéré seulement, débit limité).
- Album du live : tous les croquis terminés (vignettes en mémoire, jamais sur disque), compteur à l'écran, album montré
  quand c'est calme ou depuis la régie, page locale /album.
- Bug corrigé : réglage de l'objectif depuis la régie qui faussait le pas des paliers suivants. 118 tests.

## 2026-11-29 (8) — Live : fonctions d'engagement (abonnements, partages, classement)
- Vote du chat sur la couleur de l'atelier (core/vote.mjs, testé), remerciements publics des partages et abonnés,
  place et attente annoncées à chaque « moi », record de spectateurs, bandeau d'appels à l'action en rotation.
- Principe gardé : inviter et remercier, jamais échanger un portrait contre un abonnement/like/partage/cadeau.
- 14 répliques de plus dans le manifeste ; servi « vivant » (audio présent ou non) : sans fichier, la phrase s'affiche
  seulement — évite des 404 et permet d'ajouter les MP3 plus tard sans toucher au code. 122 tests.

## 2026-11-29 (9) — Live : installation qui se répare toute seule (incident utilisateur)
- Incident : zip mis à jour dézippé par-dessus un ancien dossier -> node_modules sans @anthropic-ai/sdk ; le lanceur ne
  vérifiait que sharp et tiktok-live-connector, donc il sautait l'installation puis le diagnostic bloquait.
- Correction : `preinstall.mjs --etat` vérifie TOUTES les dépendances et leur version (package-lock) et la partie
  compilée de sharp ; sinon suppression de node_modules et réinstallation, avec un 2e essai après nettoyage du cache.
  Fichier REPARER-L-INSTALLATION (.bat / .command). Cas réel rejoué de bout en bout : réparé sans intervention.

## 2026-11-29 (10) — Live : source « Lien » de LIVE Studio nette en 9:16
- Capture utilisateur : la source « Lien » s'ouvrait en paysage (1920 × 1080), scène petite au centre ; l'agrandir la
  rend floue. Solution vérifiée (guide d'overlays TikTok) : « Résolution personnalisée » 1080 × 1920 dans la source.
- La scène détecte une source paysage et affiche le mode d'emploi dans les bandes noires (jamais sur la scène) ; il
  disparaît en 9:16 (1 pixel = 1 pixel, aucun agrandissement). Lanceur, régie, mode d'emploi mis à jour. 124 tests.

## 2026-11-29 (11) — Live : tableau peint coup de pinceau (référence ref11)
- Analyse ref11 (live de portraits peints) : principes repris, aucun asset. Photo entière repeinte en 5 couches de
  touches orientées le long des contours ; pseudo écrit à la main ; « Portrait n°N » ; cadre doré ; bandeau « rejoint
  la file » + pile à gauche ; éclaboussures depuis le pinceau. « moi » détecté n'importe où, toutes variantes.
- Serveur : version « tableau » (JPEG 384 px, photo entière) en mémoire, servie seulement pendant la peinture. 125 tests.

## 2026-11-29 (12) — Live : version finale + mini-jeu « Devine le dessin »
- Nouveau mini-jeu : 27 dessins originaux tracés trait par trait, réponses du chat (accents, phrase, pluriel, petite
  faute, variantes), 3/2/1 points, « chauffe », champions du live, réponse visible seulement dans la régie ; modes
  portraits / alterne (défaut : file vide + tous les 5 portraits) / devine. Inviter et récompenser par des points,
  jamais contre un abonnement/like/cadeau (règles TikTok).
- Galerie : le vrai tableau peint (capturé à l'écran) au lieu de la vignette. Bug corrigé : la dernière touche du
  tableau n'était jamais posée (somme flottante des parts). 132 tests.

## 2026-11-29 (13) — Live : peintre fluide + jeu séparé « La Tour des 10 000 »
- Retour utilisateur « déplacements bugués, pas fluides » : mesuré à chaque image (requestAnimationFrame) : 421 sauts
  du pinceau de plus de 60 px en 20 s (jusqu'à 928 px). Causes : deux modèles de bras selon l'état, corps recalé à
  chaque touche, cible du pinceau qui sautait d'une touche à l'autre (3 236 touches en 5 s). Correction : squelette
  unique lissé par ressorts, trajectoire de pinceau continue en zigzag, touches ordonnées le long de cette trajectoire,
  main qui tapote et poignet qui tourne ; calcul des touches pendant l'arrivée (plus de gel au départ). Après : 40 px
  par image au maximum, aucun saut (mesuré avec l'horloge du peintre). Test de non-régression ajouté. 139 tests.
- Mini-jeu : tracé plus rapide (60 % du temps) et traits plus épais (lisibles sur téléphone).
- Nouveau jeu séparé, lançable depuis le menu (6/7/8) ou LANCER-LA-TOUR : chaque « moi » pose une brique nommée, chaque
  abonné une brique dorée (merci, pas d'avantage), grue des likes, objectif d'abonnés -> toit doré, repères de hauteur,
  tour gardée d'un live à l'autre. Tests : moteur, intégration (persistance, garde-fous), écran, lanceur.

## 2026-11-29 (14) — Live : refonte finale « Le Gentleman de Londres »
- Nouveau personnage (haut-de-forme, monocle, moustache en guidon, redingote, pinceau laqué à viroles dorées) avec
  vraie marche (jambes IK, pas calés sur la distance), moulinet, coup de chapeau, traînée de pinceau et paillettes.
- Trois scènes (nuit, coucher de soleil sur Tower Bridge, neige) qui changent à chaque objectif de likes, avec rideau
  de théâtre et musique propre à chaque scène. Carte « rejoint la file » encadrée d'or (cordon, ruban, sceau de cire).
- Sons originaux (tools/sfx_atelier.py) et musiques de fond (tools/musique_atelier.py), vérifiés par mesure : pics de
  la harpe sur ré majeur, centroïdes, tonalités/tempos détectés (ré/fa/sol majeur, 92/89/96 BPM), −18 LUFS, raccord nul.
- Apprentissage : les filtres de pedalboard sont du 1er ordre (6 dB/oct) : en cascade pour un bruit vraiment filtré ;
  le limiteur de pedalboard remonte le niveau (−12,8 LUFS au lieu de −18) : normaliser puis plafonner la crête soi-même.

## 2026-11-29 (15) — Live : mise en page inspirée du live de référence, qualité image/son, cadrage
- Capture utilisateur : live affiché réduit (bande noire) avec l'en-tête des lives de jeux -> conseil : catégorie
  non « Gaming », réglages vidéo/son de LIVE Studio (guide dans README-LIVE). Référence (autre créateur) : on reprend
  l'ORGANISATION (enseigne, file en photos étoilées et numérotées, panneau d'abonnement à ampoules, grande toile,
  plaque, pile à gauche, ruban), pas ses images, son personnage ni ses textes (règle de la bibliothèque).
- Mise en page recentrée avec marges (rien de rogné), police Playfair Display (OFL), file en vraies photos.
- Son : compresseur + limiteur en sortie (plus de saturation), tapotements retirés.
- Pinceau : il touche la peinture qui apparaît (écart médian 81 px -> 28 px) grâce à une trajectoire plus lente et à
  l'anticipation du mouvement ; bras plus long et penché pour atteindre toute la grande toile.
- Option prioriteAbonne (0 par défaut, avertissement) : +N places dans la file pour un nouvel abonné.

## 2026-11-30 (16) — Vidéos promo du live (4) + fluidité (tournage, promos, décor du live)
- Références ref12 et ref13 (promos d'autres lives « on dessine ta photo de profil ») analysées : on garde les
  PRINCIPES (hook d'apostrophe en 2 temps à 0,5 s, étapes numérotées, urgence, badge LIVE, karaoké, accéléré du
  dessin, carte finale), pas leurs textes, personnages ni images.
- `scripts/tournage-promo.mjs` : la vraie scène du live filmée en 1080×1920 (Chromium sans interface + flux d'images
  du navigateur), scénario d'événements TikTok rejoués, visages dessinés. Leçons : sans `--window-size=1080,1920` le
  flux sort en 800×600 (vu sur la première planche) ; la capture plafonne à ~26–31 i/s (le live, lui, tourne à 59).
- Fluidité du tournage : interpolation à compensation de mouvement (`minterpolate`, mci) au lieu de doublons (22 %
  d'images en double avant) ; le fondu (`framerate`) a été écarté après comparaison : il dédouble les textes.
- Composition Remotion `PromoAtelier` (60 i/s) : caméra virtuelle bornée (clés, courbes douces/punch, zoom en log,
  épaule, pulsation sur les temps, secousses d'impact), titres « slam » lettre à lettre en Playfair doré à relief,
  karaoké Anton, étapes sur plaque bordée d'or, ruban, badge LIVE à ondes, champ de commentaire « moi », chrono,
  affiche finale à ampoules, éclaboussures + étincelles, transitions coup de pinceau / rideau / flash.
- `tools/musique_promo.py` : musique originale 128 BPM dans l'univers de l'atelier (coup d'orchestre à 0 s, groove,
  montée, accord final) ; tempo mesuré 127,8 BPM.
- `promo/fabriquer.py` : 4 montages (V1 « Psst, toi là ! », V2 « Ta photo de profil en tableau ?! », V3 « Devine le
  dessin », V4 « Tes likes changent Londres »), rendu, finition −14 LUFS, QC. Résultat : 4 × QC OK (1080×1920, 60 i/s,
  −14,0/−14,1 LUFS, crête −1,3/−1,4 dBTP, synchro A/V médiane 13–22 ms, max 39 ms). Tournage : 96,5 % d'images
  uniques après interpolation (78 % avant). minterpolate tue une tâche de fond de 30 min (mono-cœur, ~40 min) ->
  `scripts/assembler-rush.py` coupe en 4 morceaux parallèles (~15 min).
- Apprentissages : le calque doré (background-clip: text) ne couvre pas les accents au-dessus de la ligne -> le
  déborder (padding) ; titres trop larges -> ajustement automatique mesuré (canvas) ; étapes illisibles sur le décor
  chargé -> plaque sombre bordée d'or + voile en haut d'écran ; chemins des sons faux invisibles sur les images de
  contrôle (l'audio n'y est pas chargé) -> vérification de l'existence de chaque son avant rendu.
- Live, fluidité du décor : ~330 animations CSS sur des éléments SVG (étoiles, reflets, ampoules, flocons) forçaient
  un recalcul de styles et une repeinte du décor à chaque image. Étoiles, nuages et neige passés en calques composés
  par le GPU, le reste animé par groupes : 46 -> 27 ms par image (CPU ralenti ×4), 19 -> 26 i/s. Test garde-fou
  (≤ 60 animations dans le décor) + test de la petite foule de spectateurs.

## 2026-11-30 (17) — Live : sans mini-jeu, recadré pour TikTok, bulles de BD, gestes d'attente ; vidéo de démonstration
- À la demande de l'utilisateur : mini-jeu « Devine le dessin » et croquis d'attente RETIRÉS (serveur, régie, scène,
  réglages ignorés avec avertissement, tests, promo V3 retirée, tournage). File vide = toile prête + gestes du gentleman
  (cent pas, salue, montre la toile, coup de chapeau, moustache), transitions par les ressorts.
- Bulles de BD : toute parole dans une bulle posée au-dessus de la toile, queue jusqu'à la bouche (`teteMonde`, même
  transformation que le dessin), texte écrit au rythme de la voix ; il regarde le public quand il parle.
- Cadrage : scène (hors décor) réduite à 0,9 sous l'enseigne, file sur une rangée, panneau abonné compact, bande libre pour
  la parole ; plus rien dans les bords rognés (≈ 9 %) ni sous les commentaires ; `?zones` et `scripts/cadrage.mjs`.
- Fluidité du bras : raideur continue (plus d'à-coup au changement de couche), tapotements 3,4 Hz × 6 px au lieu de
  4,2 Hz × 9 px (vitesse du tremblement −46 %).
- Vidéo de démonstration (`scripts/video-demo.mjs`) : vrai son de la page enregistré dans le navigateur (MediaRecorder
  sur tout ce qui va aux haut-parleurs), calé sur l'image. Leçons : (1) deux serveurs de test orphelins (captures plantées)
  mangeaient 40 % du processeur -> toujours `srv.stop()` dans un `finally` ; (2) sans carte graphique, le décor coûte
  la moitié du temps de capture (17 i/s avec, 36 sans) : filmer dans une fenêtre 720×1280 (la scène s'y ajuste) = 28 i/s
  réelles ; (3) un `deviceScaleFactor` n'est PAS appliqué au flux d'images : on ne filme que le coin haut-gauche (vu sur
  la planche de contrôle, refait avant livraison).

## 2026-11-30 (18) — Live : peinture plus rapide et plus fidèle (référence ref11), bulles plus rapides, vernis
- Mesure de la référence ref11 (live du même genre) : lisible en ~1 s, quasi la photo vers 3,5 s. Avant : 5 s de
  touches, résultat final fait de touches floues. Maintenant : 4 s, grosses touches couvrant la toile dès 0,25 s, et un
  GLACIS (45 % du temps) où le pinceau révèle la vraie photo, envoyée en 640 px au lieu de 384 (planche des étapes
  vérifiée sur deux photos libres : portrait et tasse de café). Cycle par spectateur 8,7 s au lieu de 10,6 s.
- Le test « le pinceau touche la peinture » a échoué (écart médian 66 px > 45) avec le rythme plus rapide : un seul
  passage par couche de touches (au lieu d'un aller-retour) et anticipation 2·v/w avec la vraie raideur du bras ->
  test repassé. Puis, dans la suite complète, « pinceau qui saute » (7 sauts > 6) : le trajet sautait d'un bord à l'autre
  entre deux couches -> SERPENTIN continu (passages alternés gauche/droite, hauteur qui glisse d'un passage au suivant) :
  pas maximal 41 px par image à 60 i/s, médiane 12 px, plus aucun saut.
- Pics de vitesse du pinceau aux demi-tours (4 à 9 selon la charge, limite 6) : l'anticipation du bras (2·v/w) s'inversait
  d'un coup quand le trajet change de sens -> avance plafonnée à 70 px et vitesse plus lissée : 0 à 2 pics sur trois
  essais, déplacement max 58–62 px/image, écart pinceau/peinture médian 26–27 px. (Essai écarté : arrêt complet aux
  demi-tours, qui accélère le milieu des passages et donne plus de pics.)
- Bulles : texte écrit à ≥ 55 lettres/s (fini au tiers de la réplique). Reflet de vernis qui balaie le tableau signé.

## 2026-11-30 (19) — Live au rythme du live de référence ref14 (un portrait toutes les ~4 s) + son organisation
- Mesuré sur l'enregistrement : toile vierge -> touches -> image en ~2 s, signature 0,5 s, cadre, suivant : ~4 s par
  spectateur, peintre immobile au chevalet. Nôtre : 8,7 s -> normal 4,0 s (approche 0,25 · peinture 2 · pose 1,3 ·
  effacement 0,45), soutenu 3,15 s, rush 2,45 s. Pinceau : serpentin de 4 grands passages (le bras suit : 0 pic, écart
  médian 31 px) ; le peintre ne recule plus pour admirer ; bulle « À toi, pseudo ! » prolongée sur le début de la
  peinture ; moins de répliques (cycles courts).
- Organisation reprise (principes, nos propres éléments) : appel à l'abonnement en néon arc-en-ciel tout en haut, file
  sur deux rangées (16 cases), enseigne compacte, barre de likes fine, pile des 3 derniers arrivés à gauche, carte
  « rejoint la file » compacte qui se pose au-dessus de la file (elle couvrait l'enseigne et la toile).

## 2026-12-01 (20) — Live : mise en page recalée sur la référence ref15 (file, textes, grand tableau) + qualité dans le live
- Capture d'un live de référence mesurée en coordonnées vidéo (quadrillage, échelle et recadrage du téléphone
  calculés). Nôtre : panneaux réduits à 0,9, file de 8 × 2 photos de 68 px, toile de ~405 px. Maintenant : panneaux à
  taille réelle aux tailles de la référence (néon 60 px, enseigne 58/36 px, en-tête de file 30 px), file 2 × 7 photos de
  86 px avec badges et étoiles, toile de 488 px peints (cadre crème, pseudo dans la bande du bas), gentleman ~810 px
  (groupe « atelier » à l'échelle 0,85, pinceau 238, stations calées sur la toile). Bulle déplacée au-dessus du chapeau
  (colonne de gauche) : elle ne cache plus jamais le tableau. Captures côte à côte avec la référence vérifiées.
- Bug trouvé sur les captures : la pile des derniers arrivés affichait 5 pilules au lieu de 3 (clés React en double :
  plusieurs arrivées dans la même image) -> clé unique.
- « Je perds de la qualité avec le lien » : causes trouvées côté scène et corrigées. (1) TikTok n'envoie souvent que la
  miniature 100 px des photos de profil -> demande en 720 px au CDN (repli sur l'adresse d'origine) + petites photos
  lissées façon peinture au lieu d'accentuées (test : 3× moins de marches d'escalier qu'un agrandissement brut).
  (2) Réduction 0,9 de toute la scène supprimée. (3) Échelle aimantée à 1 entre 0,94 et 1,06 (une source de 1080 × 1904
  rééchantillonnait toute l'image à 99 %). (4) Textes fixes : les lettres qui ondulent, le néon arc-en-ciel qui tourne
  et la barre qui défile étaient ré-encodés à chaque image. (5) Neige 120 -> 44 flocons, scintillement doux. (6) Police
  Bitter (empattements épais) pour les petits textes. Non vérifiable ici : le rendu final dans LIVE Studio et le débit
  de l'utilisateur ; le dépannage « image floue » liste les réglages à contrôler.

## 2026-12-01 (21) — Live : « COMMENTE, même une lettre », abonné = +20 places, dessin plus rapide, cadre animé
- Demande : il suffit de commenter (même une lettre) pour être dessiné ; s'abonner fait gagner 20 places ; dessin plus
  rapide ; animations sur le cadre. Nouveau réglage `declencheur` ("tout" par défaut, "moi" = ancien fonctionnement) ;
  `prioriteAbonne` 20 par défaut (le risque vis-à-vis des règles de monétisation est écrit dans le mode d'emploi, 0 =
  sans avantage). Enseigne « COMMENTE — même une lettre → je peins ton portrait », bandeau et toile vide assortis ; les
  3 répliques enregistrées « écris « moi » » ne sont plus dites dans ce mode (une bulle écrite « même une lettre » à la
  place). Test d'intégration : une lettre suffit, commentaire vide/insultant ou pseudo insultant refusés, une seule
  place par personne, pas de toast répété ; en mode "moi", seul « moi » entre.
- Rythmes : normal 4,0 -> 3,2 s (peinture 2 -> 1,5 s), soutenu 2,55 s, rush 2,02 s. Le test « peintre fluide » a
  échoué (écart pinceau/peinture 56–64 px > 45) : la main anticipait avec une vitesse ESTIMÉE (moyenne glissante, en
  retard aux demi-tours). Comme le trajet du pinceau est connu d'avance, la main vise maintenant le point du trajet où
  sera le pinceau dans 2/w s (retard exact d'un ressort amorti) : 31–33 px, 0 pic, plus rapide ET plus précis qu'avant.
- Cadre animé (`Cadre.tsx`) : moulure dorée à perles + rosaces, reflet qui tourne (4 s par tour, 2 reflets 3× plus
  vite quand c'est fini), liseré lumineux = progression de la peinture, rebond à chaque nouveau portrait, rosaces qui
  s'illuminent et étincelles des coins à la fin, frisson à l'effacement. Piège trouvé à la capture : un
  `filter: drop-shadow` sur un trait de ce SVG (1×1 px, overflow visible) le rendait invisible -> halo = trait large.

## 2026-12-02 (22) — Nouveau projet de référence : « Le Peintre Gentleman » (projects/peintre-gentleman)
- Zip fourni par l'utilisateur (chemins Windows, extrait en les convertissant), analysé : `ANALYSE.md`. Il devient la
  SEULE référence pour le live (CLAUDE.md mis à jour) ; l'ancien live de ville-10000 est conservé mais n'en est plus une.
- `Installer et lancer le live.bat` : vérifie Node 18+ (installation proposée via winget), `npm ci` au premier
  lancement, pillow + numpy si Python est là, désactive les clips promo s'il manque un prérequis, demande le pseudo
  TikTok une fois (`pseudo_tiktok.txt`, passé en `TT_USER`), alertes seulement si `ntfy_sujet.txt` existe, refuse de
  lancer un 2e serveur sur le port 8765, menu live / démo. Texte ASCII + fins de ligne CRLF (lisible par cmd).
- Vérifié ici (Linux) : `npm ci`, `node server.js --demo`, page rendue, et les trois commandes Node du .bat (version,
  adaptation unique de alertes.js, port occupé/libre). NON vérifié : le .bat lui-même (pas de Windows ici).

## 2026-12-02 (23) — Peintre Gentleman : le chat réagit à chaque commentaire, diagnostic de connexion et de cadrage
- Cause trouvée dans le code : un 2e commentaire de quelqu'un déjà dans la file (ou déjà peint) était ignoré sans
  aucune réaction (seule la bulle du chat) — exactement ce qu'on voit en testant avec son propre compte. Maintenant :
  bandeau « tu es n°X » / « c'est ton tour » / « déjà fait » + salut du gentleman (1 toutes les 20 s par personne).
- La fenêtre du serveur explique la connexion (pseudo, live, signature, réseau) et liste chaque [CHAT] reçu.
- Qualité : la page dessine en 1080×1920 et se réduit à la taille de la source ; une source « Lien » en 1920×1080 +
  « Remplir l'écran » = image ~1,8× agrandie, floue. La page envoie sa taille réelle, la fenêtre prévient avec le
  réglage exact ; mode d'emploi dans la bande en paysage. DEPANNAGE.md.

## 2026-12-02 (24) — Peintre Gentleman : autres axes (fluidité, mémoire, compte à rebours, accueil, relance)
- Fluidité réelle de l'écran remontée au serveur ; cache de photos borné (160) ; compte à rebours avant le
  changement de décor (la file repart à zéro) ; accueil des nouveaux spectateurs par leur nom ; clips promo en VP8 ;
  `/img` limité aux vrais domaines TikTok ; serveur relancé automatiquement par le .bat.
- Leçon : la bulle d'accueil ne passait jamais en démo accélérée (le gentleman parle sans arrêt) -> condition relâchée
  (il ne doit juste pas être en train de parler) et vérification par injection d'un message dans la page.

## 2026-12-03 (25) — Peintre Gentleman : 2e décor « Champs-Élysées / Arc de Triomphe » en 3D, gentleman retravaillé
- Arc modélisé en code (bpy 5.2.3, Cycles CPU, ~4 min par rendu 1080×1920 à 64 échantillons) : rendus nuit/jour +
  masques (Arc entier, partie avant des piliers) + positions projetées en JSON. La page compose le reste en 2D :
  drapeau entre les piliers, traînées de phares devant/derrière l'Arc, guirlandes, projecteurs colorés.
- Leçons Blender : `world_to_camera_view` donne des positions fausses tant que `view_layer.update()` n'a pas été
  appelé ; les instances par sommets (VERTS) se décalent si l'enfant n'est pas à l'origine ; une voûte en cylindre
  plein bouche l'arche (demi-cylindre ouvert) ; les masques ramassent le reflet du sol -> seuil dans la retouche.
- Leçon page : teinter un décor photo-réaliste à plat efface le relief -> fusion « color » puis « soft-light ».
- Le recorder intégré (`?rec=`, VP8 1080×1920) tombe à 4 i/s dans le conteneur sans GPU : vidéo de démo capturée
  par screencast CDP horodaté (28-31 i/s) + son Web Audio enregistré à part, recalés à 30 i/s, puis finish + QC.
- Mots-clés de couleur du chat rebranchés, `THEME_START=nuit`, choix et mémoire du décor dans le .bat.

## 2026-12-04 (26) — Peintre Gentleman : rendu de l'Arc encore amélioré
- Modénature ajoutée au modèle (modillons, denticules, moulures, boucliers en relief, archivoltes, clés, Victoires,
  joints de pierre) et groupes sculptés construits en figures (guerriers, génie ailé) : à ~10 px par mètre, ce sont
  les lignes d'ombre régulières (modillons) et les silhouettes qui donnent l'échelle, pas le bruit de surface.
- Nuit : projecteurs rasants au pied des piliers (pas devant les socles : ils les brûlaient). Jour remplacé par une
  heure dorée (soleil à 12°, de la droite) + étalonnage orangé : bien plus attirant qu'un midi plat.
- Projecteurs de couleur : gris × couleur (multiply) au lieu de « color » : le relief reste, comme un vrai projecteur.
  Leçon perf : recalculer la teinte à chaque image faisait tomber la scène de 36 à 26 i/s (headless, CPU) -> mise en
  cache par couleur (arc-en-ciel par paliers de 12°) : 35 i/s.
- Terrasse en marbre lustré (reflets), bokeh au premier plan, vignettage sous les panneaux.


## 2026-12-06 (27) — Peintre Gentleman : compteur de likes + radio des hits du moment (référence ref16)
- Référence ref16 (live du même genre, 4,4 s) : compteur de likes en bas à droite (total, objectif, jauge, « plus que
  N », main qui tape) et musique tendance très compressée (-9 LUFS, 129 BPM estimés, morceau non identifié). Repris :
  les principes, dans notre langage visuel ; fête visible à chaque palier (feu d'artifice, confettis, carte dorée).
- Bug trouvé en lisant les types de la bibliothèque : tiktok-live-connector 2.5 (protocole v3) nomme les champs du like
  `count` et `total` ; le serveur lisait `likeCount` -> toujours 1 like par paquet. Leçon : vérifier les noms de champs
  dans les `.d.ts` de la version installée, pas dans la doc ou les exemples.
- Radio : lecteur YouTube officiel (API IFrame) sur un poste de télé du décor, playlist par défaut vérifiée via le
  fournisseur youtube-com (100 clips rap FR), mélange, boucle, volume baissé pendant la voix, saut des titres refusés à
  l'intégration, `radio.txt` relu à chaud, choix dans le .bat. Jazz retiré.
- Contraintes respectées : aucun fichier audio téléchargé ni versionné (lecture en streaming par le lecteur officiel,
  visible ≥ 200 px comme l'exigent les règles d'intégration) ; risque signalé (musique protégée sur TikTok LIVE).
- Tests : YouTube bloqué dans le conteneur -> faux lecteur YouTube injecté par Playwright (même interface que l'API) +
  test du cas réel « YouTube injoignable ». Lecture réelle dans LIVE Studio non testée. Leçon perf : mesurer en
  alternant 5 fois avec/sans (le bruit entre deux mesures est de ±5 i/s en démo) : coût réel ≈ 2–3 i/s en headless.

## 2026-12-07 (28) — Peintre Gentleman : musique sans clip (dossier `musique/`)
- Retour utilisateur : pas de clip à l'écran, seulement les musiques, avec sa playlist de 50 hits rap FR
  (`projects/peintre-gentleman/musique/playlist.txt`).
- Radio YouTube retirée : cacher le lecteur pour n'en garder que le son est contraire aux règles de YouTube. Remplacée
  par la lecture des fichiers audio que l'utilisateur met dans `musique/` (aucun téléchargement par Claude) : étiquettes
  ID3 lues côté serveur, lecture par plages, deux platines avec fondu enchaîné, aléatoire sans remise, baisse sous la
  voix, bandeau « ♪ Artiste – Titre » discret, bilan « playlist X/50 » + `manquants.txt`, choix et ouverture du
  dossier dans le .bat.
- Leçon : brancher la musique sous licence sur une sortie séparée (`AudioContext.destination`) et non sur le bus
  enregistré, pour qu'elle n'entre jamais dans les clips promo. Vérifié par spectre (0,013 % d'énergie résiduelle).
- Leçon test : de faux MP3 en sons purs à fréquences distinctes permettent de mesurer le fondu enchaîné et l'absence de
  musique dans un enregistrement par simple analyse de spectre.

## 2026-12-09 (29) — Peintre Gentleman : lien https Cloudflare pour LIVE Studio
- `lien.js` (repris du module testé `ville-10000/live/core/tunnel.mjs`, en CommonJS) : tunnel Cloudflare gratuit sans
  compte, `cloudflared` téléchargé une fois depuis les versions officielles, lien `https://….trycloudflare.com/?k=<clé>`
  affiché, copié, écrit dans `lien_live.txt`, relancé s'il se coupe. Fenêtre séparée du serveur : un redémarrage du
  serveur ne change pas le lien. Lanceur : choix « lien Cloudflare / adresse locale » retenu.
- Serveur : clé relue toutes les 3 s (le lien peut démarrer après le serveur), contrôle exact du paramètre `k`, du
  référent et du cookie (plus de simple « contient »), en-têtes Cloudflare élargis (`cf-ray`, `x-forwarded-for`),
  lien affiché dans la fenêtre du serveur et signalé s'il change.
- Test sans vrai tunnel : faux `cloudflared` qui imprime une adresse trycloudflare et relaie HTTP + WebSocket en
  ajoutant les en-têtes Cloudflare -> refus sans clé, page/son/WebSocket avec clé, `/asset` toujours refusé, coupure
  puis nouveau lien, téléchargement depuis un faux serveur de versions. URL officielle Windows vérifiée (302 -> 2026.12.0).

## 2026-12-12 (30) — Référence ref17 : lives « verdict IA » (douane / roi) et recherche de tendance
- `references/analyses/ref17/analyse.md` analyse deux enregistrements d'écran (habillage Roblox). Squelette commun :
  1. commentaire libre ;
  2. carte avec @pseudo et la citation ;
  3. phrase de mauvaise foi générée par IA, environ 7 s par personne ;
  4. tampon ACCEPTÉ / REFUSÉ ;
  5. autour : compteurs « eux contre nous », file, cadeaux à effets, objectif de likes, mots-clés mèmes (huss huss,
     allô doudou) qui font danser le personnage.
- Tendance source vérifiée par recherche web, sans voir les vidéos : Joel The Hutt, dont les lives consistent à
  « prouver à n'importe quel inconnu qu'il a tort » (Le Dauphiné, 02/11/2026). Concept lancé le 10/10. Début novembre :
  270 000 abonnés et 2,4 M de j'aime. Extraits de lives encore publiés fin novembre.
- Constat pour la suite : les lives douane / roi gardent la mauvaise foi mais perdent le défi (« trouver la phrase
  qu'il ne pourra pas contredire »). C'est la piste du prochain concept, à rendre original : ni personnage, ni nom, ni
  décor repris.

## 2026-12-12 (31) — Nouveau concept de live proposé : « La Cavale » (vague GTA VI)
- Données ajoutées à `references/analyses/ref17/analyse.md` :
  - #gta6, hashtag n°1 en France en novembre (3 Md de vues) ;
  - le jeton Fortnite à 1 chance sur 137 500 ;
  - Hunger Games ;
  - #livefest2026.
- Concept :
  - chaque commentaire fait entrer une voiture avec la photo du spectateur ;
  - l'IA transforme le commentaire en « avis de recherche » de mauvaise foi, avec étoiles et prime ;
  - la police arrête les voitures une à une dans une zone qui se resserre ;
  - le dernier libre gagne ;
  - les cadeaux servent de bonus (nitro, barrage, avocat) ;
  - le Grand braquage se déclenche à l'objectif de likes.
- Avantages par rapport à la douane et au roi :
  - tout le monde joue en même temps, sans file d'attente ;
  - on reste jusqu'à la fin de la manche ;
  - les cadeaux ont un sens dans le jeu ;
  - le look tranche avec Roblox.
- Maquette 1080×1920 (HTML et canvas, capture Playwright) conçue pour respecter les zones TikTok.

## 2026-12-13 (32) — Nouveau live : « Le Père Noël de mauvaise foi » (`projects/pere-noel/`)
- Choix de l'utilisateur après le refus de La Cavale (« pas de personnage, thème voitures/GTA, trop compliqué, le
  visuel ») : un personnage central qui parle, une règle comprise en 2 s, un beau décor. Saison : Noël dans 12 jours.
- Mécanique : le commentaire = une lettre au Père Noël ; il la lit, réfléchit (« Hmm… »), tamponne CADEAU ou
  CHARBON (verdict tiré au sort, 30 % de cadeaux réglables), répond avec mauvaise foi. Likes -> Minute de bonté
  (cadeau pour tous 60 s) ; abonné -> +10 places ; cadeau TikTok -> merci + lecture plus tôt, **jamais un meilleur
  verdict** (testé) ; mots magiques (ho ho ho, neige, danse, Rudolph) ; sujet grave -> douceur, CÂLIN, 3114.
- Repris du Peintre : connexion TikTok, lien Cloudflare, musique (extraite en `lib/musique.js`), lanceur `.bat`,
  contrôle de l'écran (netteté, fluidité). Nouveau : moteur de répliques local (70 phrases, 28 cadeaux absurdes),
  répliques Claude facultatives (`claude-opus-5-5`, effort bas, sortie structurée, repli serveur activé, refus
  gérés, moteur local en secours), voix locale Piper (`fr_FR-upmc-medium`, CC-BY-SA 4.0) téléchargée et vérifiée
  (SHA-256) par le lanceur.
- Tests : 26 (moteur, contrat Claude contre faux serveur, serveur réel en démo, Chromium). Installation à blanc
  depuis le zip dans un chemin avec espaces et accents : 26/26, voix chargée en 1 s.
- Vidéo de démonstration (`scripts/video_demo.js`) : 45 s, 33 i/s réelles, QC OK (silences signalés : pas de musique
  en démo). Retouches après revue de la planche : bulle jamais vide à l'apparition, traîneau doré au-dessus du
  bonnet (il cachait le visage).
- Leçons :
  1. Le filtre anti-grossièretés du Peintre bloquait « unique », « technique », « panique », « électronique » et
     « la mer dans » (sous-chaînes « nique », « merda ») : ces mots ne sont plus cherchés qu'en début de mot.
     **Le Peintre a encore l'ancien filtre** (commentaires avec ces mots ignorés).
  2. `fetch` + `await drain` dans une boucle `for await` : undici plante (`assert(!this.paused)`) quand le serveur
     ferme la connexion pendant la pause. Corrigé dans `installer_voix.js` et dans `lien.js` (Peintre compris).
  3. `node --test tests/` échoue sous Node 22 (dossier pris pour un fichier) : `node --test` sans argument.
  4. SDK `@anthropic-ai/sdk` 1.20 : clé envoyée en `Authorization: Bearer`, en-tête `anthropic-version: 2026-10-21`.
  5. Un test qui dépend des likes aléatoires de la démo échouait 1 fois sur 5 : partir à 1 like de l'objectif.

## 2026-12-13 (33) — Analyse du live « douane » et prompt du Poste-Frontière du Père Noël
- L'utilisateur change de concept : reprendre la mécanique du live « douane », celle qui marche le mieux, en version
  Noël (Père Noël douanier, village d'hiver). Il a demandé de ne rien construire et d'écrire le prompt complet pour
  une nouvelle session.
- Analyse ref18 (`references/analyses/ref18/`) : 5 candidats en 34 s, cycle mesuré à 3 i/s, coordonnées de chaque
  panneau converties de l'écran (1080×2316, ×1,206, rogné d'environ 111 px par côté) vers le canevas 1080×1920.
  Profil d'énergie compatible avec deux voix (raison puis réplique) ; quasi-silence entre deux candidats.
- Prompt livré : `projects/pere-noel-douane/PROMPT.md`. Il couvre les textes originaux, la mise en page au pixel, le
  minutage et les easings, le village 3D Blender → GLB → Three.js avec secours 2D, le back-end repris du Père Noël, les
  cadeaux (jamais le verdict), les tests et le QC.
