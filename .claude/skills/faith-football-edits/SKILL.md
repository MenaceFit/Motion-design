---
name: faith-football-edits
description: Transforme un edit de foot (ou des scene packs de clips bruts, en sélectionnant les meilleurs clips) fourni par l'utilisateur en plusieurs vidéos TikTok prêtes à poster pour ses comptes « foi » (chrétien / musulman) — miroir, noir & blanc, plan 4:3 sur fond noir, phrase « Fais tout si tu aimes Jésus./Allah. », sticker, musique triste, découpe sur les coupes de plan, légendes + hashtags, QC — via tools/faith_edit.py. À utiliser dès que l'utilisateur envoie un edit/une vidéo de foot pour ses comptes chrétien ou musulman, ou parle de « fais tout si tu aimes ».
---

# Faith football edits (comptes chrétien / musulman)

Fiche de style : `references/visual-styles/faith-football-edit.md` · procédure complète :
`workflows/faith-edits.md` · config des comptes : `templates/faith-edit/accounts.json`.

## 1. Décisions à prendre seul
- **Compte** : celui que l'utilisateur nomme (« chrétien », « Jésus » → `chretien` ; « musulman »,
  « Allah » → `musulman` ; « les deux » → `both`). S'il ne dit rien : poser **une** question.
- **Durée** : 15 s par défaut (9–22 s), coupe toujours sur un changement de plan. `--parts N` si
  l'utilisateur veut un nombre précis de vidéos ; `--whole` si l'edit fait déjà < 25 s.
- **Image** : `bw` (demande de l'utilisateur). `--grade moody` seulement s'il veut « comme les refs ».
- **Audio** : musiques de `templates/faith-edit/music/<compte>/` si présentes ; sinon musique triste
  originale générée automatiquement. Si l'utilisateur envoie des mp3, les copier dans ce dossier.

## 2. Procédure
1. Dépendances (conteneur neuf) : `ffmpeg` (présent), `pip install pillow numpy soundfile pedalboard`.
2. Plan de découpe d'abord, rapide :
   `python3 tools/faith_edit.py <edit.mp4> --account <compte> --dry-run`
3. Rendu complet :
   `python3 tools/faith_edit.py <edit.mp4> --account <compte>`
   → `renders/faith/<compte>/<edit>_pNN.mp4` + `.txt` (légende + hashtags) + `<edit>_apercu.jpg`
   + `manifest.json`. QC lancé sur chaque vidéo (code retour 1 si un QC échoue).
4. **Lire l'aperçu** (`_apercu.jpg`) avec Read : vérifier texte lisible, miroir, plan centré, pas de
   texte/watermark d'origine qui se superpose à notre phrase.
5. Livrer avec SendUserFile (vidéos + légendes). Annoncer : nombre de vidéos, durées, résultat QC,
   morceau utilisé (ou « musique originale générée »).

## 2 bis. Scene packs (« 4K free clips for edits ») → meilleurs clips
Quand l'utilisateur fournit des packs de clips bruts (longue suite de plans d'un joueur) au lieu
d'un edit monté, et veut « les meilleurs clips » :
1. `python3 tools/pick_clips.py pack1.mp4 pack2.mp4 --accounts chretien,musulman --dry-run`
   → classement + planches `renders/faith/picks/pick_<compte>_*_clips.jpg` : **les lire**.
2. `python3 tools/pick_clips.py pack1.mp4 pack2.mp4 --accounts chretien,musulman --render`
   → un edit par compte (accroche = meilleur clip, puis ordre du pack), puis faith_edit `--whole`.
   Options faith_edit : `--faith="--grade moody --audio none"`. Durée : `--duration 15 --clip 2.5`.
3. Les deux comptes reçoivent des clips différents (classement alterné) ; si le pack est trop
   court, des clips sont partagés (message « partagé » dans la sortie).
4. `--ai` : Claude (tools/ai_director.py) regarde des planches de 3 images par clip, écarte texte/
   logo/watermark/bandeau TV/coupe au milieu, répartit sans réutilisation, écrit phrase (`--text-mode
   ia`) ou garde la phrase des références (`ref`), légende et hashtags. Sans clé : mesures seules.
   `--videos 0` = le maximum de vidéos sans clip répété.

## 2 ter. Appli locale de l'utilisateur : Faith Studio
L'utilisateur peut tout faire seul sur son PC : `studio/` (lien YouTube/TikTok/Instagram → vidéos,
IA incluse). Mode d'emploi : `studio/README.md`. Dans ce conteneur, ces sites sont bloqués : on
travaille sur les fichiers qu'il envoie.
- Score = mesures (netteté, gros plan = peu de pelouse, peau visible, mouvement modéré,
  exposition), pas un jugement de goût. Pas de détection de visage (modèles non disponibles ici).
- **YouTube est bloqué par le réseau du conteneur** (et les flux `*.googlevideo.com` ne sont pas
  autorisables un par un) : l'utilisateur télécharge les packs chez lui (1080p mp4) et les envoie.
  Ne jamais simuler la sélection sans les fichiers.

## 3. Erreurs fréquentes
- Edit source qui contient déjà du texte / un watermark → il reste visible en miroir sous la phrase.
  Le signaler, proposer `--trim-start/--trim-end` ou un edit propre. Ne jamais livrer un watermark
  d'un autre créateur sans le dire.
- QC « Noir x→y s » : souvent des flashs noirs de l'edit d'origine (effet voulu) — vérifier sur
  l'aperçu ou une image extraite, ne pas le confondre avec un bug.
- Emoji dans `--text` : retirés automatiquement (la police n'en a pas) ; les mettre dans la légende.
- Musique trop courte : bouclée automatiquement. Départ imposé : renommer `titre@42.mp3`.
- Reverse (`--reverse`) : lecture à l'envers par blocs de 2 s, vérifiée image par image. N'est pas
  le « miroir » (miroir = `hflip`, toujours actif sauf `--no-mirror`).

## 4. Checklist
- [ ] Compte correct, texte correct (Jésus/Dieu vs Allah) — ne jamais croiser les deux
- [ ] Toutes les parties entre 9 et 22 s (ou selon la demande), coupées sur des plans
- [ ] Aperçu lu, QC OK (avertissements expliqués)
- [ ] Légendes .txt livrées avec les vidéos
- [ ] Rappel honnête si pertinent : images de match = droits des ayants droit (son coupé /
      retrait possibles), format non éligible à la rémunération, aucune garantie d'abonnés.

## 5. Limites connues
- La musique n'est pas « écoutée » : choix du départ par mesure de loudness (section la plus
  intense). Si le rendu ne plaît pas, imposer le départ avec `@secondes`.
- Détection des coupes par score ffmpeg `scdet` : un fondu enchaîné lent n'est pas une coupe → la
  partie se termine alors à la durée cible (« fin sur durée » dans le plan).
- Saturation du mode `moody` calibrée sur les références déjà étalonnées (estimation pour des
  images brutes : à ajuster dans `GRADES` après un premier vrai edit).
