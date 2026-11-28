# Style « Diorama de nuit low-poly » — création maison (pas de référence externe)

Série d'origine : **La Ville des 10 000** (`projects/ville-10000/`). Style original défini pour la série,
réutilisable pour tout contenu « monde miniature qui grandit » (ville, île, ferme, galaxie de pseudos).

## Identité visuelle
- Petite ville iso en **low-poly toon** (`MeshToonMaterial`, dégradé 4 paliers, facettes visibles), vue en
  diorama : caméra 26–32° de focale verticale, élévation 7–42°, flou de profondeur haut/bas (tilt-shift).
- **Nuit bleu profond** : ciel `#060a1f → #1b2a5c`, brouillard `#0e1838`, lune `#aab8ff`, sol `#1f3a3a`,
  asphalte `#1a1f33`, trottoirs `#4a5270`.
- **Lumières chaudes** : fenêtres `#ffc35c`, lampadaires `#ffd27a`, halos `#ffb347` (sprites additifs,
  flaques de lumière au sol, cône volumétrique sous la lanterne). Contraste fort froid/chaud = « cosy ».
- Maisons pastel chaudes (10 tons), toits saturés (7 tons), volets, massifs fleuris, clôtures blanches.
- Personnages chibi (tête 0,27 / hauteur 1,17), joues roses, reflets dans les yeux.

## Typographie
- Archivo Black, MAJUSCULES, blanc + ligne d'accent or `#ffc24a`, ombre `0 7px 0` bleu nuit + halo.
- Hook 132 px (2 lignes) en haut ; textes de scène 94–124 px en bas (y 1236) ; mot par mot (stagger 4 f).
- Compteur en pastille sombre bordée d'or : grand chiffre or, « / 10 000 », « HABITANTS » espacé, barre de progression.

## Mouvement
- Rythme posé mais jamais figé : 1 événement toutes les 0,8–1,5 s, micro-flottement caméra permanent.
- Grammaire caméra : gros plan → dolly arrière + orbite (révélation) → push-in émotionnel → plan large qui ralentit.
- Pops squash & stretch, accessoires en follow-through, halo qui pulse (période 1 s).
- Boucle : la dernière image raccorde à la première (même cadrage, même niveau de lumière).

## Son
- Berceuse nocturne originale (Fa majeur, 96 BPM, boîte à musique + pad + basse douce + balais), grillons.
- SFX doux et « jouet » : pop, boing, hop, carillon, interrupteur + lueur chaude, grésillement électrique
  calé sur la courbe de lumière.

## Exemples
- `projects/ville-10000/out/video-01.mp4` — « La ville est vide » (20 s, boucle).
