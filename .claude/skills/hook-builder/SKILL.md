---
name: hook-builder
description: Conçoit et vérifie le hook des 3 premières secondes d'une vidéo verticale (TikTok/Reels/Shorts) — message compris en moins de 3 s, texte énorme ≥ 90 px dès la première image, un seul mouvement fort, aucune intro — avec un catalogue de hooks testables. À utiliser au début de toute vidéo courte ou épisode.
---

# hook-builder — les 3 premières secondes

## Règles (bloquantes)
1. **Compris en < 3 s** sans le son : 2–5 mots, une seule idée, verbe ou constat choc.
2. **Texte ≥ 90 px** (cible 120–132 px en Archivo Black), **visible sur la frame 0** (scale punch 1,12 → 1,
   taille calculée pour tenir même à 112 % —
   jamais d'apparition depuis 0 ni de fondu d'entrée).
3. **Un seul mouvement fort** dès la première image : lumière qui grésille, push caméra, pop. Pas deux.
4. **Aucune intro** : pas de logo, pas de « salut », pas de plan d'ambiance muet. L'image 0 est déjà le sujet.
5. Zone : texte dans la bande y 300–620 (sous les 220 px d'interface du haut), centré sur x = 490
   (centre de la zone sûre, la colonne d'icônes à droite mange 160 px).
6. Le son ponctue l'image 0 (impact `thump`) : la vidéo démarre « sur un temps ».
7. Si la vidéo boucle : la dernière image doit raccorder à la première (même cadrage, même lumière).
   Le texte du hook peut « couper » au raccord : c'est le mouvement fort.

## Vérification (à faire sur chaque export)
- Still à 0,0 s, 0,5 s, 1,5 s, 2,5 s → lire le texte sur une vignette 360×640 (taille téléphone en
  miniature). Si illisible en vignette, il est trop petit ou trop long.
- Compter les mots du hook (≤ 5) et les mouvements simultanés (= 1).
- `node scripts/stills.mjs --seconds 0,0.5,1.5,2.5 --safe` : rien dans les zones rouges.

## Catalogue de hooks (à tester en A/B, garder les gagnants ici)
| # | Hook | Mouvement fort | Série / usage |
|---|---|---|---|
| H1 | « CETTE VILLE EST VIDE. » | lampadaire qui grésille puis s'allume | Ville des 10 000 – ép. 1 (utilisé) |
| H2 | « 12 NOUVEAUX HABITANTS ! » | push caméra rapide sur la ville | épisodes avec arrivants (auto) |
| H3 | « TOUJOURS PERSONNE… » | push caméra sur la ville éteinte | épisodes sans arrivant (auto) |
| H4 | « TU ES LE N°37 ? » | pop d'un fantôme N°37 | prochaine place libre |
| H5 | « IL MANQUE TON PSEUDO » | fenêtre qui s'allume puis s'éteint | relance d'engagement |
| H6 | « 100 HABITANTS. MERCI. » | toutes les fenêtres s'allument d'un coup | palier |
| H7 | « QUI A PRIS LA MAISON ROUGE ? » | zoom sur une maison | curiosité / personnage |
| H8 | « LE N°1 EST ARRIVÉ » | halo qui explose devant la maison n°1 | premier habitant |
| H9 | « ÉCRIS « DJ » ET REGARDE » | swap de tenue instantané | démonstration personnalisation |
| H10 | « 9 999 PLACES LIBRES » | compteur qui roule | urgence / rareté (honnête : chiffres réels uniquement) |

## Appel à l'abonnement (objectif 10 000 abonnés)
- Formule qui marche avec la mécanique : **« Commente ton pseudo… abonne-toi pour te voir demain »**. L'abonnement
  sert à *voir* son personnage arriver ; ne pas en faire une condition invérifiable (on ne voit pas qui s'abonne
  depuis les commentaires). TikTok exclut du fil Pour toi les « fausses incitations » à suivre (source secondaire
  citant le guide FYF officiel, à revérifier).
- Bouton générique « + S'ABONNER » → tap → « ABONNÉ ✓ » (`FollowButton`, pas la charte TikTok) au milieu ET à la fin.
- En live, l'abonnement est vérifiable (événement follow) : là, la récompense peut être immédiate (voir `projects/ville-10000/LIVE.md`).

Règle d'honnêteté : un hook ne promet que ce que la vidéo montre (pas de faux habitants, pas de faux
chiffres). Les nombres viennent toujours de `data/residents.json`.
