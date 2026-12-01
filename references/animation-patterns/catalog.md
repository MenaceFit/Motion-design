# Catalogue de patterns d'animation (valeurs à 30 fps)

Chaque pattern : propriété, valeurs, durée, easing, équivalents Remotion / After Effects.
Source = observé dans les références (ref0X) ou validé par rendu test.

| # | Pattern | Propriétés & valeurs | Durée | Easing | Vu dans |
|---|---|---|---|---|---|
| A1 | **Word pop** | scale 0,72 → 1 (overshoot ~1,06), rotation -6° → 0° | 6–8 f | spring(damping 13, stiffness 420, mass 0,5) | ref01, ref02 |
| A2 | **Word drift** | scale 1 → 1,05 pendant toute la vie du mot | durée du mot | linéaire | ref01 |
| A3 | **Word-by-word reveal** | opacité 0 → 1 (ou gris 25 % → blanc), mise en page fixe | 3–4 f | ease-out | ref03, ref04, ref05 |
| A4 | **Stroke draw** | strokeDashoffset L → 0 | 20–30 f | easeOutExpo `bezier(.16,1,.3,1)` | ref04, ref05, ref02 |
| A5 | **Icon pop** | scale 0 → 1, overshoot 10–15 % | 8–12 f | spring(damping 12, stiffness 180) | ref01, ref03 |
| A6 | **Counter roll** | valeur numérique interpolée, chiffres tabulaires | 30–45 f | ease-in-out (accélère puis ralentit) | ref05 |
| A7 | **Light sweep** | barre verticale lumineuse traverse le cadre, blend add | 4–6 f | linéaire | ref02 |
| A8 | **Glow pulse** | opacité halo 0,6 ↔ 1, scale 1 ↔ 1,04 | boucle 40–60 f | sinus | ref03 |
| A9 | **Push-in émotionnel** | scale caméra 1 → 1,12 | 2–4 s | ease-in-out | ref01, ref02 |
| A10 | **Stagger crowd** | N éléments, décalage 2–3 f chacun (apparition/disparition) | — | ease-out | ref01, ref05 |
| A11 | **Stamp / press** | translateY -200 → 0 + squash 1,15/0,85 → 1 | 5 f descente + 6 f rebond | ease-in puis spring | ref01 |
| A12 | **Balance tilt** | rotation 0 → ±12° avec rebond | 12–15 f | spring(damping 8) | ref01 |
| A13 | **Waveform → flat** | amplitude d'onde 1 → 0 | 15–20 f | ease-out | ref04 |
| A14 | **Step walk** | translation par paliers (1 pas = 10 f), chaque pas easé | 10 f/pas | easeOutExpo par pas | ref04 (recréé dans LineStory) |
| A15 | **Palette shift climax** | teinte de fond froide → chaude | 15–30 f | ease-in-out | ref01 |
| A16 | **Glitch accent** | décalage RGB ±6 px + slices horizontales | 2–3 f | step | ref01 (mots-clés) |
| A17 | **Blur-in title** | 1er mot : scale 1,6 → 1, flou 16 → 0 px, opacité 0 → 1 | 8–10 f | easeOutExpo | ref09 |
| A18 | **Type-on gris → encre** | lettre par lettre (≤ 0,38 s/mot), chaque lettre naît gris clair puis vire à l'encre en 0,28 s ; ligne centrée qui grandit (*grow*) ou mise en page fixe | 2 f/lettre | ease-out | ref09 |
| A19 | **Serif accent** | 1 mot émotionnel en italique serif couleur d'accent, ×1,18–1,3 la taille du sans | — | — | ref09 |
| A20 | **Whip flouté continu** | plan sortant translate ±1100–1300 px + flou directionnel 70–80 px dans l'axe ; plan entrant démarre pendant la sortie | sortie 5 f + entrée 8 f | expo-in / expo-out | ref09 |
| A21 | **Zoom de passage** | sortant scale 1 → 2,4 + flou ; entrant scale 0,55 → 1 (ou 1,9 → 1 en arrière) | 5 + 8 f | expo-in / expo-out | ref09 |
| A22 | **Profondeur de champ 2D** | éléments secondaires flous 2–4 px + plus clairs, sujet net (pictos, cartes) | permanent | — | ref09 |
| A23 | **Hex node pop + connecteur** | hexagone scale 0,25 → 1 (overshoot), flou 10 → 0 ; connecteur coudé tracé (dashoffset) ; étiquette tapée 0,3 s après ; caméra recentre le barycentre des nœuds visibles | 12 f + 10 f | back-out / ease-in-out | ref09 |
| A24 | **Pill cascade** | pastille translateX +190 → 0, flou 12 → 0, opacité ; alternance plein/contour ; layout fixe (flex-wrap) | 10–11 f | easeOutExpo | ref09 |
| A25 | **Progress ring rise** | anneau monte de +650 px avec flou vertical, compteur tabulaire, arc d'accent lumineux = valeur/max | 13 f montée + durée de la phrase | expo-out / ease-in-out | ref09 |
| A26 | **Pan vers la punchline + ellipse** | phrase A glisse et grisit, punchline centrée floue→nette, ellipse irrégulière tracée (+12 % de dépassement) + halo | 0,35 s pan + 0,55 s tracé | ease-in-out | ref09 |
| A27 | **Dial close-up** | cadran géant hors champ (R ≈ 1500 px), aiguille par crans de 0,5 s avec overshoot, roulis caméra -8° → +3° | durée du plan | back-out par cran | ref09 |

## Règles de rythme short-form (déduites des 5 refs)
- Texte : jamais immobile plus de 0,5 s sans changement (mot ou révélation).
- Visuel : un changement significatif toutes les 1,3–2,7 s (ref03 : 3,9 s, compensé par des boucles).
- Une seule action principale à la fois dans les styles minimalistes.
- Le premier mouvement doit arriver avant 0,3 s (pas d'intro lente).

## Règles propres aux fonds blancs (ref09)
- Le contraste vient de la **typo** (sans vs serif, noir vs accent), pas de la lumière : pas de glow fort.
- Une seule couleur d'accent ; le gris sert à la hiérarchie (texte passé, paragraphes, éléments flous).
- Les transitions doivent masquer la coupe (flou directionnel) : sur fond blanc, une coupe sèche
  entre deux plans très différents « flashe » davantage que sur fond noir.

## Correspondances After Effects
- Spring/overshoot → expression *inertial bounce* (voir `templates/after-effects/expressions.md`).
- easeOutExpo → Graph Editor : influence sortante ~85 %, entrante ~10 % ; ou Flow/Ease and Wizz.
- Stroke draw → Trim Paths (End 0 → 100 %).
- Word-by-word → Text Animator Opacity + Range Selector *Based on Words*, piloté par marqueurs.
