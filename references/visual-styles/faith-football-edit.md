# Style « Faith Football Edit » — références : ref09 + ref10 + ref11

Format TikTok de comptes « foi » : un edit de foot (célébrations, prières, joueurs) + une phrase
d'engagement fixe « Fait tout si tu aimes Jésus. / Allah. ». Aucune voix, aucune animation de texte.
Le format repose à 100 % sur l'émotion de l'image + la musique triste + l'appel à l'action implicite
(« fais tout » = like / commente / partage / abonne-toi).

Outil de production automatique : `tools/faith_edit.py` (skill `faith-football-edits`).

## Mesures (tools/analyze_reference.py + mesures ciblées, 2026-12-06)
| | ref09 (Allah) | ref10 (Jésus) | ref11 (Jésus) |
|---|---|---|---|
| Fichier | 720×1280, 30 fps | 1080×1920, 30 fps | 720×1280, 30 fps |
| Durée | 29,2 s (fondu au noir final) | 15,1 s | 19,1 s |
| Plan utile (cropdetect) | 720×524 → ratio **1,37** | 1080×928 → **1,16** | 720×540 → **1,33** |
| Position du plan | centré verticalement | centré | centré |
| Saturation YUV moyenne (SATAVG /181) | 11,7 | 10,2 | 6,4 |
| Loudness intégrée | -13,6 LUFS (LRA 0,6) | -13,0 LUFS (LRA 9,0) | -25,1 LUFS (LRA 2,5) |
| Rythme | plans longs, peu de coupes | coupes ~1,2 s + flashs noirs | coupes très rapides ~0,7 s, flous de mouvement |

## Identité visuelle
- **Fond noir 9:16** (57–70 % des pixels à `#000000`) avec **le plan recadré en ~4:3** (1,16–1,37),
  pleine largeur, centré. Ce n'est pas un 16:9 en letterbox : les côtés sont rognés → le joueur est
  plus gros à l'écran.
- **Miroir horizontal** sur toutes les images (maillots/sponsors écrits à l'envers : « ƎTIHAD »,
  « ƎTAƎЯG », nom au dos inversé). Pas de lecture inversée : les mouvements vont dans le bon sens
  (ref10 : le joueur glisse *vers* ses genoux).
- **Image désaturée et sombre**, pas un N&B strict : SATAVG 6–12 (une image de diffusion brute est
  estimée bien au-dessus), contraste renforcé, ombres écrasées. L'utilisateur demande du **N&B**
  pour ses comptes → mode `bw` par défaut, mode `moody` (saturation ×0,4) pour coller aux références.
- ref11 intercale des plans « symboles » (croix sur colline, église à contre-jour, ciel) entre les
  joueurs, avec zooms flous rapides (effets présents dans l'edit d'origine).

## Typographie
- Police TikTok in-app (sans-serif semi-grasse type Proxima Nova / TikTok Sans), **blanc**,
  fin contour sombre + ombre douce, casse normale, point final.
- Largeur de la 1re ligne ≈ **56–58 % de la largeur** → TikTok Sans SemiBold à **0,06 × largeur**
  (65 px en 1080). Interligne ≈ 1,1.
- **Deux lignes, coupure après « aimes »** : « Fait tout si tu aimes / Jésus. ».
- Bloc centré horizontalement, centre vertical à **50 %** (ref09) – 51,5 % (ref10) de la hauteur.
- Texte **statique pendant toute la vidéo** (aucune animation).
- Orthographe de la tendance : « Fait tout » (faute). Nos configs utilisent « Fais tout » (correct).
- ref10 ajoute un **sticker « Amen. »** : pavé blanc arrondi (rayon ~1 % largeur), texte noir
  très gras (~0,048 × largeur), centré, à ~3,6 % de hauteur au-dessus du bas du plan.

## Son (mesuré, pas écouté)
- ref09 : contenu tonal dense, lignes harmoniques ondulantes 1–3 kHz (probablement une voix chantée
  ralentie/réverbérée), loudness quasi constante (LRA 0,6), coupure ~11 kHz (export compressé).
- ref10 : sub très présent 20–80 Hz + nappe tenue ~330 Hz, salves large bande intermittentes.
- ref11 : pulsation régulière toutes les ~0,45 s (≈133 BPM détecté), très bas niveau (-25 LUFS).
- Hypothèse : sons TikTok tendance « sad / slowed + reverb ». Aucun SFX identifiable.
- → Production : musique de l'utilisateur (dossier par compte) ou musique triste originale
  (`music_gen.py --mood sad` : piano lent mineur i–VI–III–VII, nappe, grosse réverb, beat très doux),
  -14 LUFS / -1,5 dBTP. Pour la portée, le son tendance ajouté dans l'app reste souvent le meilleur choix.

## Réutilisable vs propriétaire
- Réutilisable : la mise en page (plan 4:3 sur noir), le miroir, l'étalonnage, la phrase-type,
  le sticker, la structure « edit + phrase fixe + son triste ».
- Propriétaire / à ne pas reprendre : les edits eux-mêmes (images de matchs = droits des ligues
  et diffuseurs), les sons, les watermarks.

## Points d'attention
- Les images de match restent la propriété des ayants droit : le miroir ne « protège » pas d'une
  réclamation (son coupé, vidéo retirée possible). Format non éligible à la rémunération (contenu
  non original, < 1 min).
- Si l'edit source contient déjà du texte ou un watermark, il reste visible (en miroir) sous notre
  phrase : utiliser des edits propres.
