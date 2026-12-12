# ref17 — deux lives « verdict IA » (douane / roi), enregistrements d'écran du 12/12

Envoyés le 12/12 avec la demande : « le peintre ça marche plus trop… regarde ses lives… essaie pas de reproduire la
même chose parce que c'est en train de saturer… trouve un concept similaire sur une trend TikTok actuelle (ex. Joël,
un personnage qui dit tu as tort) ». Ces lives servent à comprendre la mécanique, pas de modèle à copier.

- ref17a : live « Royaume de Cubeville », 1080 × 2316, 60 i/s, 27,3 s. 14 coupes détectées : ce sont les changements de
  caméra du jeu, l'écran ne change pas.
- ref17b : live « La Douane de Silow City », 1080 × 2316, 60 i/s, 34,7 s, plan unique.

Mesures faites : `tools/analyze_reference.py` (planches contact à 2 s) et lecture des images. Les images ne sont pas
versionnées. L'audio est seulement mesuré, il n'a pas été écouté.

## Mesures
| Élément | ref17a (roi) | ref17b (douane) |
|---|---|---|
| Mouvement | moyen 2,38, 28 % d'images fixes (caméra 3D qui bouge) | moyen 1,29, 65 % d'images fixes |
| Palette | #100a09, #6c271f (rouge royal), #7f6654, #393050, #bfb8b0 | #08080d, #929199, #f4f5f6, #4d2dc6 (violet carte), #d62d30 (tampon), #e7c11d (jaune CTA) |
| Son | tempo estimé 123 BPM, RMS moyen −20 dB | tempo estimé 92 BPM, RMS moyen −16,6 dB |
| Rythme | ~1 requête traitée toutes les 6–8 s | 5 candidats en 34 s, soit ~7 s chacun : carte → citation → phrase de l'IA → tampon |

## Grammaire commune
1. **Le commentaire, c'est l'entrée.** Un appel à l'action fixe (« ÉCRIS TA RAISON DANS LE CHAT ») ; carte avec photo,
   @pseudo et le commentaire cité entre guillemets ; l'IA invente un « métier » ou un « titre » à partir du commentaire.
2. **Verdict binaire de mauvaise foi.** L'IA s'accroche à un détail et tranche en une phrase. Exemple vu :
   « Bonjour monsieur » → « Monsieur ? Ça ne veut rien dire ! Refusé ! ». Puis un gros tampon ACCEPTÉ / REFUSÉ, la
   barrière ou la cage, et « AU SUIVANT ! ». C'est le ressort « tu as tort » de la trend Joël, habillé en douanier ou
   en roi.
3. **Scores collectifs** : habitants contre refusés (106 / 115), validés contre refusés (173 / 107).
4. **File** : « 28 en file · express », « +95 en attente ».
5. **Économie de cadeaux à effets visibles** :
   - pour avancer dans la file : 1 pièce = avance d'1 place, coupe-file, avance de 5 ;
   - entrées spectaculaires : calèche, bolide, hélico ;
   - perturbations : gelé sur place, décollage, tsunami ;
   - statut : devenir le douanier, statue en or, meilleur douanier, top donateurs.
6. **Objectif de likes** avec une récompense nommée : « fête royale à 50k », jauge 24 133 / 35 000.
7. **Mots-clés mèmes du moment** qui déclenchent une animation : « HUSS HUSS = le roi danse », « ALLÔ DOUDOU = le roi
   twerke ». Les spectateurs les glissent aussi dans leurs commentaires (« chill chill just vibing »…).
8. **Habillage Roblox** (personnages cubiques) dans les deux lives, plus un décor de Noël en douane.

## Diagnostic (12/12)
- Le même squelette (requête → verdict IA de mauvaise foi → tampon → suivant) tourne déjà sous plusieurs habillages,
  avec le même rendu Roblox. Selon l'utilisateur, le format sature.
- Le principe de la trend d'origine ne s'y retrouve qu'à moitié. Le Dauphiné (02/11/2026) écrit : « Les internautes
  prennent un malin plaisir à tenter de trouver la phrase parfaite que le créateur ne pourra pas contredire. » Le
  moteur, c'est donc un **défi presque impossible**. Douane et roi en gardent la mauvaise foi, mais le verdict y paraît
  arbitraire : rien n'est à gagner par l'astuce.

## Principes réutilisables (sans assets)
- Le commentaire libre comme seule porte d'entrée, une réponse personnalisée en moins de 8 s, un résultat visible et
  binaire.
- Des compteurs collectifs qui racontent une histoire (« eux contre nous »).
- Des cadeaux qui ont un effet visible et immédiat. Aucun cadeau n'achète le résultat.
- Des déclencheurs mèmes mis à jour chaque semaine.
- Ne rien reprendre de ces lives ni de la trend : pas de noms, de personnages, de décors, de textes, ni le nom ou
  l'image de Joël.

## Tendances vérifiées le 12/12 (pour choisir le thème du prochain live)
Sources : article Endless Radar « tendances TikTok France, novembre 2026 » (1er déc.), classement anyapi des hashtags
FR sur 7 jours, recherches web de la semaine. Rien n'a été visionné : seulement lu ou mesuré.
- **GTA VI** (sorti le 19/11) : #gta6 = hashtag le plus vu du mois en France (3 Md de vues), plus #gtavi (692 M),
  #lucia (296 M), #vicecity (125 M). Popularité encore à 73–86/100 le 29/11. Contenus GTA 6 encore publiés et
  articles de presse cette semaine.
- **Jeton pirate de Fortnite** : 1 chance sur 137 500 par coffre, et #jeton a fait 244 M de vues. La rareté extrême
  fait parler, ce qui en fait un ressort de « drop rare ».
- **Hunger Games** au cinéma le 18/11 : 249 M de vues.
- **#livefest2026** : n°1 du classement FR (120 M de vues), le format LIVE est poussé en ce moment.
- Sur 7 jours en FR, le classement est surtout composé de tags anime/jeux à quelques millions de vues : aucun thème
  dominant nouveau.

**Concept proposé** : « La Cavale », battle royale de course-poursuite en ville néon. C'est l'univers polar qu'a
popularisé GTA VI, mais sans aucun élément de Rockstar. Maquette : `out/La_Cavale_maquette.png`, non versionnée.
