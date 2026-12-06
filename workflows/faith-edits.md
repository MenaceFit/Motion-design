# Faith football edits — de l'edit de foot aux vidéos prêtes à poster

Objectif : deux comptes TikTok (chrétien / musulman), même format, produits automatiquement à
partir d'un edit de foot. Tu donnes **un edit**, tu récupères **plusieurs vidéos** + leurs légendes.

## Ce que fait le système (`tools/faith_edit.py`)
| Étape | Détail |
|---|---|
| 1. Analyse | retire les bandes noires déjà présentes, les noirs d'intro/outro, détecte les coupes de plan |
| 2. Découpe | parties de ~15 s (9–22 s), chaque coupe tombe sur un changement de plan |
| 3. Image | **miroir** horizontal → plan recadré en 4:3 pleine largeur sur fond noir 1080×1920 → **noir & blanc** contrasté + vignette + grain léger |
| 4. Texte | « Fais tout si tu aimes / Jésus. » (ou « Allah. »), police TikTok Sans, centré ; sticker « Amen. » sur le compte chrétien |
| 5. Musique | un morceau triste par vidéo (rotation), démarré sur sa partie la plus intense, fondu de fin, -14 LUFS |
| 6. Export | H.264 1080×1920 30 fps + AAC, prêt pour TikTok / Reels / Shorts |
| 7. Contrôle | QC automatique (format, noirs, images figées, loudness, true peak) |
| 8. Publication | un `.txt` par vidéo : légende + hashtags (rotation), aperçu `.jpg`, `manifest.json` |

Les phrases tournent d'une vidéo à l'autre (2 variantes par compte, modifiables), tout comme les
légendes, les hashtags et les musiques : deux vidéos qui se suivent ne sont jamais identiques.

## Utilisation la plus simple (avec Claude)
Envoie ton edit dans la conversation et dis pour quel compte : « chrétien », « musulman » ou « les
deux ». Claude lance l'outil, vérifie l'aperçu et te renvoie les vidéos + légendes.
Pour tes musiques : envoie les mp3 en disant à quel compte ils vont.

## Commandes
```bash
# un edit → vidéos du compte chrétien
python3 tools/faith_edit.py edit.mp4 --account chretien
# le même edit pour les deux comptes
python3 tools/faith_edit.py edit.mp4 --account both
# tout un dossier d'edits, vidéos de 12 s
python3 tools/faith_edit.py mes_edits/ --account musulman --duration 12
# exactement 3 vidéos / ne pas découper
python3 tools/faith_edit.py edit.mp4 --account chretien --parts 3
python3 tools/faith_edit.py edit.mp4 --account chretien --whole
# voir seulement le plan de découpe (instantané)
python3 tools/faith_edit.py edit.mp4 --account chretien --dry-run
```
Sorties : `renders/faith/<compte>/<edit>_p01.mp4`, `<edit>_p01.txt`, `<edit>_apercu.jpg`.
Une vidéo déjà faite n'est pas refaite (sauf `--force`).

### Options utiles
| Option | Effet |
|---|---|
| `--grade moody` | désaturé sombre (comme tes références) au lieu du N&B strict ; `none` = couleurs d'origine |
| `--layout full` | image plein écran 9:16 (sans bandes noires) ; `fit` = image entière sans rognage |
| `--reverse` | lecture à l'envers (en plus du miroir) ; `--no-mirror` désactive le miroir |
| `--text "Fais tout si tu aimes\nJésus."` | phrase personnalisée (`\n` = retour à la ligne) |
| `--sticker "Amine."` / `--no-sticker` | sticker personnalisé / aucun |
| `--music dossier_ou_fichier` | autres musiques que celles du compte |
| `--music-offset 30` / `random` | départ de la musique (défaut : partie la plus intense) |
| `--audio original` | garde le son de l'edit ; `none` = muet (pour ajouter le son tendance dans TikTok) ; `gen` = musique originale |
| `--trim-start 2 --trim-end 3` | retire le début / la fin de l'edit (intro, logo de fin) |

## Depuis des « scene packs » (clips bruts gratuits) : sélection automatique des meilleurs clips
Les packs YouTube « 4K free clips for edits » sont de longues suites de plans d'un joueur.
`tools/pick_clips.py` les analyse et choisit les meilleurs moments pour chaque compte :
```bash
# 1 vidéo par compte, 15 s, clips de 2,5 s, à partir de deux packs
python3 tools/pick_clips.py pack_yamal.mp4 pack_2.mp4 --accounts chretien,musulman --render
# voir d'abord le classement (planche contact par compte), sans rien monter
python3 tools/pick_clips.py pack_yamal.mp4 --accounts chretien,musulman --dry-run
# options du format : --faith="--grade moody --duration 15"
```
Critères mesurés pour chaque plan : **netteté** (écarte les plans flous ou mal upscalés),
**gros plan** (peu de pelouse à l'image = émotion, prière, célébration), **peau visible** (joueur
cadré serré), **mouvement modéré**, **exposition**. Les doublons (même scène, même angle) sont
retirés. Les deux comptes reçoivent des clips différents (le 1er du classement va au compte
chrétien, le 2e au musulman, etc.). Chaque vidéo commence par son meilleur clip (accroche).
Sorties : `renders/faith/picks/` (edits + planches + choix en JSON) puis `renders/faith/<compte>/`.

**Récupérer les packs** : YouTube n'est pas accessible depuis le conteneur cloud. Télécharge-les
chez toi en **1080p mp4** (plus léger et plus rapide à analyser que la 4K), par exemple avec
`yt-dlp -f "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080]" <lien>`, puis envoie les
fichiers dans la conversation. Si un fichier est trop lourd, coupe-le en plusieurs morceaux.
« Free clips » veut dire que l'uploader autorise l'usage dans des edits ; les images restent la
propriété des ligues / diffuseurs (mêmes risques de réclamation que ci-dessous).

## Personnaliser les comptes
Tout est dans `templates/faith-edit/accounts.json` (phrases, sticker, étalonnage, légendes,
hashtags, dossier musique). Ajouter un 3e compte = copier un bloc et changer son nom.

## Musiques
Dépose tes sons tristes dans `templates/faith-edit/music/chretien/` et `.../musulman/` (mp3, wav,
m4a…). `titre@42.mp3` = démarrer à 42 s. Ces fichiers ne sont jamais envoyés sur git.
Sans musique : une musique triste **originale** est générée (piano lent + nappe).
Conseil portée : le son tendance ajouté directement dans l'app TikTok est souvent le plus efficace ;
exporte alors avec `--audio none` et choisis le son au moment de poster.

## Lancer sur ton propre PC (optionnel)
1. Installer **Python 3** (python.org, cocher « Add to PATH » sur Windows) et **ffmpeg**
   (Windows : `winget install ffmpeg` ; Mac : `brew install ffmpeg`).
2. `pip install pillow numpy soundfile pedalboard`
3. Dans le dossier du dépôt : `python tools/faith_edit.py C:\chemin\edit.mp4 --account chretien`
(Testé ici sous Linux uniquement ; Windows/Mac non testés.)

## Routine de publication (pour viser 10 000 abonnés — aucune garantie)
- **Régularité** : 1 à 3 vidéos par jour et par compte, à heures fixes ; un edit de 60 s = ~4 vidéos
  = 1 à 2 jours de contenu. Ne pas poster les deux comptes avec la même vidéo à la même heure.
- **Premières secondes** : choisir des edits qui démarrent sur un plan fort (joueur qui prie,
  célébration) — la découpe garde l'ordre de l'edit, donc l'edit d'origine compte.
- **Mesurer** (Analytics TikTok) : % vues > 3 s, durée moyenne, partages, abonnements par vidéo.
  Si les vidéos de 15 s retiennent mal, tester `--duration 10` ; garder la variante de phrase qui
  convertit le mieux dans `accounts.json`.
- **Droits** : les images de match appartiennent aux ligues / diffuseurs. Le miroir et le N&B ne
  protègent pas d'une réclamation (son coupé, vidéo retirée, restrictions du compte). Ce format
  n'est pas éligible au programme de rémunération (contenu non original, < 1 min).
- **Respect** : un compte = une foi ; ne jamais croiser les phrases ou les hashtags des deux comptes.
