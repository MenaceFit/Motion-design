# ref12 — promo d'un live « on dessine ta photo de profil » (format « EH TOI ! »)

Source : vidéo TikTok d'un autre créateur, 576×1024, 30 i/s, 20,3 s dont ~4 s de carte de fin TikTok (contenu ≈ 16,2 s).
Mesures : `tools/analyze_reference.py` (planche contact, scènes, mouvement, palette, audio). L'audio est **mesuré**
(tempo, attaques, silences, loudness) : il n'a pas été « écouté ».

## Ce qui est mesuré
- 1 seul plan large du live (le décor ne change pas), 3 « coupes » détectées dont 2 dans la carte de fin.
- Mouvement moyen faible (2,7 ; 32 % d'images quasi fixes) : l'énergie vient des TEXTES, pas de la caméra.
- Tempo détecté 136 BPM, 87 attaques ; attaques les plus fortes à 0,07 / 0,33 / 3,9 / 6,3 s (= arrivées des titres).
- Silences : 1,56–1,86 s, 5,27–5,74 s, 6,69–6,94 s (respirations entre blocs), puis carte de fin.

## Grammaire (principes, réutilisables)
1. Hook en 2 temps à 0,5 s : apostrophe directe (« toi ») en très gros, jaune, légèrement penché, 2e ligne blanche.
2. Le principe en étapes numérotées (pastilles de couleur ①②③), une étape = un temps fort.
3. Urgence (« les places partent vite ») puis appel final + badge rouge « LIVE ».
4. Le prénom du personnage en lettrage pinceau rose, en diagonale.
5. Sous-titres condensés en capitales, blanc à contour noir, en bas de l'écran.

## Ce qu'on NE reprend pas
Textes, personnage, décor, logo et lettrages de la vidéo. Nos promos (`projects/ville-10000/promo/`) reprennent la
structure (hook -> étapes -> urgence -> appel) dans la DA du « Peintre de Londres » : bordeaux/or, Playfair Display,
gentleman, nos propres textes (« PSST ! TOI, LÀ ! », « LES PLACES PARTENT VITE ! » est une formule générique).
