# Motion Design Library — instructions pour Claude

Ce dépôt est la **bibliothèque de production motion design** de l'utilisateur. Claude y agit comme
senior motion designer / DA / sound designer : il analyse des références, en extrait des principes,
et produit des vidéos **originales** (jamais des copies) prêtes pour TikTok, Reels et Shorts.

Langue de travail : **français**.

## Règles non négociables
1. Ne jamais prétendre avoir vu, entendu, recherché ou rendu quelque chose qui n'a pas été réellement fait.
   L'audio est analysé par mesures (onsets, spectrogrammes, loudness) : le dire, Claude n'« écoute » pas.
2. Reproduire un **style** = reproduire des principes (rythme, easing, grammaire visuelle, sound design),
   jamais les assets, personnages, textes, logos ou watermarks de la référence.
3. Chaque SFX a une fonction (souligner un mouvement, ponctuer un mot-clé, marquer une transition).
4. Toute vidéo passe `tools/qc_check.py` avant livraison. Un export n'est livré que si le QC est OK.
5. Pas de garantie de monétisation. Contenu original, substantiel, sans assets sous licence douteuse.

## Carte du dépôt
| Dossier | Rôle |
|---|---|
| `.claude/skills/` | Skills réutilisables (chargées automatiquement par Claude Code dans ce dépôt) |
| `tools/` | Scripts testés : analyse de référence, SFX, transcription, QC, finition |
| `templates/remotion-kinetic/` | Projet Remotion (React → MP4) : compositions de styles testées |
| `templates/blender/` | Scènes Blender headless (bpy) |
| `templates/after-effects/` | Expressions + scripts ExtendScript (non testables ici, pas d'AE) |
| `references/` | Analyses des vidéos de référence, fiches de style, catalogues d'animations et de sons |
| `workflows/` | Procédures de bout en bout (analyse, production) |
| `documentation/` | Capacités réelles de l'environnement, limites, sources |
| `changelog.md` | Journal des apprentissages et mises à jour de la bibliothèque |

## Prompt → vidéo (cas le plus fréquent)
Skill `prompt-to-video` : écrire `projects/<slug>/plan.json` puis
`python3 tools/make_video.py projects/<slug>/plan.json --out renders/` (texte 3D 60 fps, voix,
musique, SFX, mix, QC). Règles virales et contraintes de monétisation : `documentation/virality.md`.

## Live TikTok : référence unique (depuis le 02/12)
- **Le Peintre Gentleman** (`projects/peintre-gentleman/`) : projet fourni par l'utilisateur, SEULE référence pour le
  live (concept, code, rendu). Lire `projects/peintre-gentleman/LISEZMOI_POUR_CLAUDE.md` et `ANALYSE.md` avant toute
  modification. Lancement Windows : `Installer et lancer le live.bat`. Le live « peintre de Londres » de
  `projects/ville-10000/live` n'est plus la référence (conservé, ne pas le prendre pour modèle).
- **Le Père Noël de mauvaise foi** (`projects/pere-noel/`, depuis le 13/12) : live de saison construit sur
  l'infrastructure du Peintre (lettre en commentaire -> CADEAU ou CHARBON). Lire `projects/pere-noel/LISEZMOI_POUR_CLAUDE.md`.
  Règle : un cadeau TikTok ne change jamais le verdict. Tests : `cd projects/pere-noel && npm test`.
- **Le Poste-Frontière du Père Noël** (`projects/pere-noel-douane/`, à construire) : mécanique du live « douane » en
  version Noël. Tout le cahier des charges est dans `projects/pere-noel-douane/PROMPT.md`.

## Séries
- **La Ville des 10 000** (`projects/ville-10000/`) : ville 3D low-poly peuplée par les vrais commentaires.
  `npm run episode -- --numero N`. Skills : `city-engine`, `character-rig`, `motion-design`, `hook-builder`,
  `render-pipeline`, `comments-ingest`, `tiktok-live` (live interactif, `projects/ville-10000/live/`). Règle absolue : aucun faux habitant.

## Démarrage rapide (conteneur cloud)
```bash
apt-get update && apt-get install -y libttspico-utils espeak-ng sox libsox-fmt-all fonts-noto-color-emoji
pip install opencv-python-headless scenedetect librosa soundfile matplotlib faster-whisper bpy==5.2.3 pedalboard pyloudnorm
cd templates/remotion-kinetic && npm install
export CHROMIUM_PATH=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
```
- Analyser une référence : `python3 tools/analyze_reference.py video.mp4 out/` puis lire `contact_sheet.jpg`.
- Rendre : `npx remotion render src/index.ts <Composition> out.mp4 --props=props.json`
- Finir + QC : `tools/finish.sh in.mp4 final.mp4 && python3 tools/qc_check.py final.mp4 --events words.json`

## Amélioration continue
À chaque nouvelle référence : analyser → comparer aux fiches `references/visual-styles/` →
mettre à jour la fiche ou en créer une seulement si le style est réellement nouveau →
mettre à jour la skill concernée → consigner dans `changelog.md`.
