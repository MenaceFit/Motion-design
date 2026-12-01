---
name: sound-design
description: Construit la timeline sonore d'une vidéo motion design — SFX synthétisés originaux (pop, whoosh, sub hit, riser, tick, glitch, shimmer…), placement synchronisé aux animations, mix voix/musique/SFX et loudness -14 LUFS. À utiliser pour sonoriser une vidéo, générer des SFX libres de droits ou corriger une synchro audio.
---

# Sound design & SFX

**Objectif** : chaque son renforce un mouvement ou un mot ; mix propre, voix intelligible,
loudness conforme aux plateformes, zéro problème de droits.

## Prérequis
`numpy soundfile` (synthèse), `ffmpeg`, `librosa` (vérification).

## Procédure
1. **Générer la banque** (originale, libre de droits) :
   `python3 tools/sfx_synth.py public/sfx --variants 3 [--seed N]`
   Changer `--seed` pour obtenir de nouvelles variantes propres à chaque projet.
2. **Timeline SFX** : à partir du storyboard / words.json, appliquer le tableau
   `references/sound-patterns/catalog.md` (événement → son, volume, offset).
   Dans Remotion : `autoSfx: true` (pop par mot, sub_hit sur accents) + liste `sfx` manuelle
   pour whooshes/risers.
3. **Musique originale** : `python3 tools/music_gen.py music.wav --mood hype|dark|inspire|tension --bpm 120 --duration 30 --drop <s> --seed N`
   → intro filtrée, riser, **drop calé sur le premier mot-clé**, + `music.json` (temps, mesures)
   pour caler des coupes sur la musique. Sinon, uniquement une piste dont la licence autorise l'usage commercial sur la plateforme
   (bibliothèque audio de la plateforme, musique composée, ou licence achetée). La placer à
   -20/-24 dB sous la voix.
4. **Mix** : `python3 tools/mix_audio.py master.wav --voice voice.wav --music music.wav --sfx sfx.json`
   (ducking automatique de la musique sous la voix, bus master compressé/limité). Voix prioritaire ; SFX discrets (on doit les sentir plus que les entendre).
5. **Finition** : `tools/finish.sh` (loudnorm 2 passes, -14 LUFS, TP -1,5 dBTP).
6. **Vérifier** : `python3 tools/qc_check.py final.mp4 --events words.json` → décalage médian < 50 ms.

## Spécification d'une ligne de timeline
`type · timecode · durée · intensité relative · rôle · point de synchro`
ex. `whoosh_in_02 · 00:07.53 · 0,55 s · 0,5 · transition chapitre 2 · pic sur frame 232 (light sweep)`

## Carte SFX automatique du style Clarity (`tools/clarity_build.py`)
Chaque entrée de `sfx.json` porte un champ `why`. whoosh_in sur whip/zoom (début -0,2 s pour que le
pic tombe à vitesse max) · swish sur transition floue · sub_hit (0,28) au 1er mot + shimmer (0,26) sur
le mot-clé · tick (0,16) par cran d'aiguille · pop (0,2–0,3) par carte / hexagone / pastille, variantes
alternées · ticks de compteur ≤ 14 + blip_up à l'arrivée · click (0,15) par mot en mode `words` ·
swish + shimmer sur la punchline · **silence** sur la phrase serif (contraste) · jamais un son par lettre.
Musique `music_gen.py --mood minimal` (Imaj7–vi7–IVmaj7–V, sub doux, pluck clairsemé) à -21 dB, ducking 8 dB.

## Erreurs fréquentes
- True peak > -1 dBTP après AAC (constaté au test : -0,8) → viser -1,5 en sortie de loudnorm.
- Le même pop sur 40 mots → alterner les variantes, baisser le volume.
- Mesure LUFS intégrée sur un son < 400 ms = non significative (gating EBU R128).
- Mode `--script` de transcription faussé si la piste contient de la musique.

## Checklist
- [ ] Chaque SFX a un rôle
- [ ] Voix intelligible partout
- [ ] -14 LUFS ±1, TP ≤ -1 dBTP
- [ ] Licences de musique documentées dans le dossier projet

## Bibliothèque SFX unifiée (344 sons, usage commercial OK)
`cd templates/remotion-kinetic && node scripts/build_sfx_library.mjs` → `public/sfxlib/`
(uisfx CC0 : 78 sons d'interface × 4 styles ; jsfxr et ZzFX : générateurs à graine fixe ; −6 dB).
Catalogue : `public/sfxlib/catalog.json`. Correspondance scène → son : `SCENE_SFX` dans
`tools/make_video.py`. Sources et licences détaillées : `documentation/libraries.md`.

## Voix de synthèse (hors ligne)
`python3 tools/tts_voice.py script.json out/ --engine pico --speed 1.08` → voice.wav traitée
(EQ présence, compression) + words.json (blocs de mots lisibles, accents, emojis).
Pico = qualité correcte mais synthétique ; label « IA » obligatoire sur TikTok.

## Limites
- Banques en ligne (Freesound, Pixabay) et modèles audio génératifs non joignables depuis ce
  conteneur → synthèse procédurale. Les sons synthétiques sont plus « propres/UI » que des
  enregistrements foley ; pour des textures organiques, fournir des sons sous licence.
- TTS hors ligne limité à Pico (synthétique). Voix neuronales Piper dès que huggingface.co est autorisé ;
  la voix de l'utilisateur reste la meilleure option (originalité, pas de label IA).
- Musique procédurale : fonctionnelle et libre de droits mais moins riche qu'une production humaine.
  Je ne peux pas l'écouter : elle est validée par spectrogramme, bandes de fréquences et loudness.
