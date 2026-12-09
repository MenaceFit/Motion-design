# La Ville des 10 000

1. Installer une fois : `cd projects/ville-10000 && npm ci` (installation complète pour les vidéos ; le live seul : `npm ci --omit=dev`) + Python : `pip install numpy soundfile pedalboard`.
2. Copier les vrais commentaires dans `data/comments.json` : `[{"pseudo": "lucas_92", "texte": "lucas_92 boulanger", "date": "2026-11-29T10:12:00Z"}]`.
3. Le fichier peut garder tout l'historique : un pseudo déjà habitant est ignoré, les insultes/doublons sont écartés (`data/rejected.json`).
4. Lancer l'épisode : `npm run episode -- --numero 2` (aperçu rapide : ajouter `--draft`).
5. Le script ajoute les nouveaux habitants à `data/residents.json` (numéros définitifs, à committer).
6. Il génère le son, rend la vidéo, normalise à -14 LUFS et lance le QC.
7. Résultat : `out/video-02.mp4`, `out/video-02-legende.txt`, stills de contrôle dans `out/video-02-stills/`.
8. Relire les stills (dont `*-safe.jpg`) et les pseudos ; ne publier que si le QC affiche « OK » (jamais de faux habitant).
9. Voix off : script dans `voix/video-01/SCRIPT-ELEVENLABS.md`, fichiers `v1…v7` dans ce dossier, puis `npm run episode -- --numero 1 --remix`.
10. Live interactif : double-clic sur `LANCER-LE-LIVE` (`.bat` Windows, `.command` Mac) — tout est dans `LISEZ-MOI.txt` et `live/README-LIVE.md`. Vidéos : Mac/Linux avec Python + ffmpeg. Détails : skills `.claude/skills/` (city-engine, character-rig, motion-design, hook-builder, render-pipeline, comments-ingest, tiktok-live).
