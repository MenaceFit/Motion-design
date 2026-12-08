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

## 2026-12-06 — Faith football edits : edit de foot → vidéos des comptes chrétien / musulman

### Références analysées (3) → nouveau style **Faith Football Edit**
- ref09 (Allah), ref10 + ref11 (Jésus) : plan recadré ~4:3 (ratio 1,16–1,37) pleine largeur sur
  fond noir 9:16, **miroir horizontal** (lettrages inversés), image désaturée sombre (SATAVG 6–12,
  pas un N&B strict), phrase fixe TikTok blanche centrée « Fait tout si tu aimes / Jésus. »,
  sticker « Amen. » (ref10), sons tristes (mesurés : voix ralentie probable, sub, pulsation ~133 BPM).
- Fiche : `references/visual-styles/faith-football-edit.md` ; métriques : `references/analyses/ref09–11`.

### Outils
- `tools/faith_edit.py` (nouveau, testé) : détection bandes noires (cropdetect, union sur la vidéo),
  noirs d'intro/outro, coupes (`scdet` + pics adaptatifs), découpe ~15 s sur les plans, miroir,
  recadrage box/full/fit, N&B/moody, vignette, grain luma, texte + sticker (Pillow, TikTok Sans),
  musique en rotation avec départ automatique sur la section la plus intense (`@secondes` pour
  imposer), loudnorm 2 passes -14 LUFS, export H.264, QC, légendes + hashtags, aperçu, manifest,
  compteur de rotation par compte (`state.json`). Modes `--reverse`, `--audio original|none|gen`.
- `tools/music_gen.py` : nouvelle ambiance **`sad`** (piano additif en arpèges, i–VI–III–VII, sub,
  grosse réverb, beat très doux après la 1re mesure).
- `templates/faith-edit/` : `accounts.json` (2 comptes), police TikTok Sans SemiBold/ExtraBold
  (SIL OFL 1.1, licence jointe), dossiers musique (audio ignoré par git).
- Skill `faith-football-edits` + `workflows/faith-edits.md`.

### Tests réalisés (conteneur, entrées de test fabriquées à partir des références, non versionnées)
- Edit 16:9 de 63 s → 4 vidéos (14,1–16,6 s), toutes coupées sur un plan, QC OK (avertissements =
  flashs noirs présents dans la source).
- Entrée 9:16 avec letterbox existant → zone utile détectée 1080×928, `--parts 2`, `--reverse`,
  `--grade moody`, dossier de musiques (rotation + `@4` respecté + départ auto à 22 s) : QC OK.
- Modes `full`, `fit`, `--whole`, `--audio original|gen`, `--account both`, `--text`, `--sticker` : QC OK.

### Apprentissages (erreurs trouvées pendant les tests)
1. PySceneDetect (analyse de ref09) a produit des coupes régulières toutes les 4 s qui n'existent
   pas (vérifié à l'image) → ne pas se fier au nombre de plans sans contrôle visuel.
2. `scdet` seul (seuil fixe) rate les coupes sombres et sur-détecte les flous → pics adaptatifs
   (≥ 7, ≥ 2,5 × médiane locale ±0,5 s, maximum local ±3 images).
3. Ambiance `sad` : le sub s'arrêtait à chaque barre de mesure (trous visibles au spectrogramme) →
   notes de basse qui chevauchent la mesure suivante (écart ≤ 1,7 dB mesuré ensuite).
4. Emoji dans le texte incrusté → carrés vides (police sans emoji) → retrait automatique.
5. Saturation HSV trompeuse sur les images sombres (N&B mesuré à 10/255) → utiliser `signalstats`
   SATAVG (N&B réel : 0,16).
6. Vérifier un mode « reverse » avec un edit synthétique numéroté à l'image (lisible, sans biais
   d'étalonnage) : correspondance exacte 0→179, 60→119, 179→0.

## 2026-12-06 (2) — Scene packs → sélection automatique des meilleurs clips

### Demande
Prendre des packs YouTube « 4K free clips for edits » (2 liens fournis) et faire une vidéo par
compte avec les meilleurs clips.

### Blocage réseau (constaté, non contourné)
- `www.youtube.com` et `*.googlevideo.com` refusés par le proxy du conteneur (403), environnement
  Default comme Motion-design ; aucun ordinateur de l'utilisateur connecté (Remote Control).
- Autoriser YouTube ne suffirait pas : flux vidéo servis par des sous-domaines googlevideo
  dynamiques (pas de joker possible) + blocages anti-robots fréquents des IP cloud.
- → Procédure : l'utilisateur télécharge les packs en 1080p et les envoie. Aucune vidéo simulée.

### Outil
- `tools/pick_clips.py` (nouveau, testé) : plans détectés comme faith_edit, échantillonnage en flux
  à 4 i/s (mémoire bornée), note par plan = netteté (rang laplacien) 35 % + gros plan (1 − part de
  pelouse) 30 % + peau visible 15 % + mouvement modéré 20 %, × exposition ; meilleure fenêtre de
  `--clip` s par plan ; dédoublonnage couleurs + structure ; répartition alternée entre comptes
  jusqu'à `--duration` ; accroche = meilleur clip puis ordre du pack ; planche contact par compte ;
  `--render` enchaîne faith_edit `--whole`.

### Tests (edit de test fabriqué depuis les références — seule matière foot disponible ici)
- 63 s / 10 plans exploitables → 2 vidéos de 12,1 et 13,1 s, QC OK ; accroches = prière à genoux
  (chrétien) et gros plan souriant (musulman) ; plans larges de jeu classés en dernier.

### Apprentissages
1. Pelouse étalonnée olive (RGB ≈ 73,70,41) : « G > R » échoue → détection par **teinte**
   (65–160° images brutes, 45–160° images déjà étalonnées).
2. Choix brut/étalonné par **chroma absolue** médiane (seuil 0,15), pas par saturation HSV
   (gonflée sur les images sombres — 2e fois que ce piège apparaît).
3. Dédoublonnage par histogramme seul trop agressif sur du foot (pelouse partout : 10 → 5 clips)
   → doublon seulement si couleurs ≥ 0,85 ET corrélation de structure 32×18 ≥ 0,75.
4. OpenCV 5.1 n'embarque plus les cascades de visages ; modèles YuNet sur GitHub (bloqué) → pas de
   détection de visage, heuristiques pelouse/peau à la place.

## 2026-12-06 (3) — Première production réelle : 2 vidéos chrétien + 2 musulman (packs Dembélé + Yamal)
- Packs reçus en 640×360 (≈1 min chacun) : 57 plans exploitables → 4 sélections sans clip partagé.
- `pick_clips.py --videos N` : N vidéos distinctes par compte (slots en rotation dans le classement).
- Constat à la relecture des planches : les plans larges de jeu (très nets) passaient en accroche →
  pondération revue (gros plan 40 %, netteté 25 %) + ×0,6 au-delà de 40 % de pelouse : 7 → 4 plans
  larges, 4 accroches en gros plan.
- 4 rendus 15–16 s, QC OK, musique triste originale (aucun mp3 fourni). Limite : source 360p
  agrandie → image douce ; demander des packs en 1080p.

## 2026-12-07 — 2e série (packs Neymar) + texte identique aux références
- Texte : « Fait tout si tu aimes / Jésus. » (« Allah. ») à l'identique des références, une seule
  variante ; TikTok Sans **Bold** (ajoutée, OFL), contour noir plein (0,0032 × largeur, alpha 235),
  taille 0,059 × largeur (même largeur de ligne que ref10, comparé côte à côte).
- `pick_clips` : doublon aussi si deux plans consécutifs du même pack (< 1 s) ont des couleurs
  proches (même moment, autre cadrage — vu à la relecture : Neymar en larmes dans 2 vidéos).
- 28 clips uniques → 4 vidéos de 14,6–15,3 s, 27 plans utilisés, 0 répété ; QC OK.

## 2026-12-08 — Faith Studio : appli locale « colle un lien → vidéos », IA Claude
- `studio/app.py` + `studio/index.html` : serveur local (127.0.0.1 uniquement, requêtes d'autres
  origines refusées), dépôt de liens/fichiers, file de tâches, journal en direct, aperçus vidéo,
  copie des légendes, téléchargement. Lanceurs/installeurs Windows (.bat) et Mac (.command).
- `tools/fetch_video.py` : yt-dlp (≤ 1080p, mp4), cookies navigateur pour Instagram, deno pour
  YouTube, ffmpeg auto via static-ffmpeg. **Non testé sur un vrai lien ici** (YouTube/TikTok/Instagram
  bloqués par le proxy du conteneur) : seul le chemin d'erreur est vérifié.
- `tools/ai_director.py` : Claude (claude-opus-5-5, fallback serveur, sortie JSON à schéma strict)
  reçoit des planches de 8 clips × 3 images (début/milieu/fin) et rend : clips rejetés (texte,
  logo, watermark, bandeau TV, coupe au milieu), répartition sans réutilisation, ordre, phrase,
  légende, hashtags. Garde-fous dans le code (ids, doublons, durée) + complément par les mesures.
- `pick_clips.py --ai --text-mode ia|ref --videos 0` (max) ; `faith_edit.py --caption --hashtags`.
- Test de bout en bout avec un **faux serveur Claude local** (pas de clé ici) : requête conforme
  (modèle, beta fallback, effort, 2 planches), rendu des 2 vidéos via le Studio, QC OK. Sans clé :
  retombe sur la sélection mesurée avec un message clair.
- Planche de test : l'IA a sous les yeux ce que les mesures ratent (bandeau de score TV sur un
  clip, coupe non détectée au milieu d'un autre) → règles ajoutées au prompt.
