# Style « Clarity White » — référence : ref09 (export Instagram, signature @divyansh.fx_)

Sujet : « l'attention coûte cher → la clarté est un levier » (marketing / branding B2B), voix off
anglaise masculine, 26,4 s de contenu + 4 s de carte de fin Instagram (fond gris, logo IG + pseudo,
**ajoutée par l'export Instagram, pas par le créateur** → exclue des mesures).

Famille : **explainer « keynote » sur fond blanc**. Seul style clair de la bibliothèque (les 8 autres
références sont sombres). Composants Remotion : `templates/remotion-kinetic/src/clarity/`,
pipeline `tools/clarity_build.py`, skill `clarity-explainer`.

## Fiche technique (mesurée)
| Mesure | Valeur | Outil |
|---|---|---|
| Format | 1080×1920, 30 fps, HEVC, AAC 44,1 kHz stéréo | ffprobe |
| Durée | 30,4 s dont 26,4 s de contenu | ffprobe + planche contact |
| Scènes-devices | 11 en 26,4 s → **25/min, 2,4 s en moyenne** (0,9 s à 7,3 s) | découpage manuel |
| Coupes détectées | **0** (PySceneDetect) : tout est enchaîné par whips/zooms floutés | analyze_reference.py |
| Mouvement moyen | 1,83 (p95 8,0) ; images quasi immobiles 42 % ; plus long figé 1,8 s | compare_to_refs.py |
| Événements visuels | 1,02 /s | compare_to_refs.py |
| Luminance moyenne | 247/255 | compare_to_refs.py |
| Palette | `#fefefe` 78 % · encre `#3e3e3e`→`#0f0f0f` 13 % · halo `#ebf7ea` 5 % · vert `#13b004` 2 % | k-means |
| Loudness | **-14,4 LUFS** intégré, **LRA 2,6 LU** (très compressé) | ebur128 |
| Tempo estimé | 112 BPM (lit musical discret) | librosa |
| Débit de voix | ≈ 65 mots / 24 s ≈ **2,7 mots/s** (rapide) | comptage à l'image |

## Identité visuelle
- **Fond blanc cassé uni**, aucune texture. Une seule couleur d'accent (vert vif) utilisée pour : mots
  d'accent, pastilles pleines, hexagones, anneau de progression, crochets de cadrage, halos.
- **Noir quasi pur** pour le texte principal et les éléments graphiques « sérieux » (aiguille, pictos
  focus, coins des hexagones, connecteurs).
- **Halos verts très pâles** (radial flou) derrière les mots-clés et la punchline ; **anneaux décoratifs** :
  cercles fins verts qui entrent des coins (ouverture), puis anneaux épais flous qui tournent (2e moitié).
- **Profondeur de champ simulée** : éléments secondaires flous (pictos latéraux, cartes témoignages),
  élément principal net → hiérarchie de lecture sans changer de couleur.
- Filigrane du créateur discret (texte gris tourné) — **propriétaire, ne pas reproduire**.

## Typographie
- Sans-serif grotesque serrée (proche SF Pro Display / Inter Display), **Medium/SemiBold**, tracking
  négatif (~-2,5 %), casse normale. Taille modeste (≈ 70–90 px sur 1080) : beaucoup de blanc autour.
- **Italique serif verte** pour 1 mot émotionnel par phrase (« every second », « spends ») et pour une
  phrase-pivot entière en noir (« Aren't louder. »). Contraste sans/serif = signature du style.
  → équivalent libre : **Instrument Serif Italic** (OFL) ; sans = **Inter Tight** (OFL).
- Petits paragraphes gris (≈ 26 px) sous le titre = texture éditoriale (illisibles sur mobile, voulus).
- Révélations mesurées (image par image) :
  - **type-on lettre à lettre** : la lettre naît gris clair puis passe à l'encre (~0,25 s) ;
    ligne centrée qui *grandit* (« Attention is ex… ») ou mise en page fixe (« Trying to un… ») ;
  - **flou → net** du 1er mot : échelle ≈ 1,6 → 1, flou fort, ~8 frames ;
  - **mot seul** centré en vert avec halo, remplacé à chaque mot (« The / brands / leading / market. ») ;
  - **lettres floues → nettes** de gauche à droite (serif) puis rétrécissement de toute la phrase.

## Les 11 « devices » (une scène = une idée = un dispositif)
| TC | Device | Ce qui bouge | Composant |
|---|---|---|---|
| 0–1,3 | Titre flou→net + type-on, accent vert, « $ » qui montent, halo, cercles fins des coins | pull-back lent | `title` |
| 1,3–2,6 | **Cadran géant** : aiguille noire en très gros plan, anneau vert à jalons, graduations | roulis caméra + aiguille par crans | `dial` |
| 2,6–4,0 | **Viseur** : crochets d'angle, rangée de pictos personnes, celui du centre noir + mini-crochets, flou de profondeur | push-in | `focus` |
| 4,0–6,0 | Phrase tapée + **« ? » en contour** qui montent + **cartes témoignages** qui popent (flou de profondeur) | flottement | `cards` |
| 6,0–7,0 | **Anneau de progression** qui arrive du bas (flou vertical) et compte 6 → 16 | montée + compteur | `ring` |
| 7,0–11,3 | **Réseau d'hexagones** verts à coins noirs, icône line blanche, connecteur coudé + étiquette | caméra qui recentre le groupe | `hex` |
| 11,3–12,9 | **Mot par mot** vert sur halo | remplacement | `words` |
| 13,0–13,9 | **Phrase serif italique** noire, lettres floues→nettes puis rétrécit | shrink | `serif` |
| 13,9–21,2 | **Nuage de pastilles** pleines/contour qui glissent de la droite avec flou | cascade | `pills` |
| 21,3–24,5 | Phrase tapée → **panoramique** vers la punchline, ancien texte grisé, **ellipse tracée** + halo | pan + tracé | `punch` |
| 24,5–26,4 | Monogramme du créateur + tics sonores | — | `outro` |

## Mouvement
- **Rien n'est jamais statique** : chaque scène a une dérive de caméra (pull-back, push-in, roulis).
- Entrées en **expo-out** (`bezier(.16,1,.3,1)`), sorties en **expo-in** ; pops avec léger overshoot.
- Un seul élément principal bouge à la fois ; les éléments secondaires flottent (sinus ±8 px).
- **Transitions = gestes de caméra floutés**, jamais de fondu : whip vertical (cadran → viseur),
  whip horizontal (viseur → cartes), zoom avant (cartes → anneau qui monte), zoom arrière (hexagones →
  mots). Le flou est **directionnel** (dans l'axe du mouvement). Le plan entrant bouge *pendant* que le
  sortant part (geste continu, pas d'image vide).
- Coupes franches seulement entre scènes typographiques (mots → serif → pastilles).

## Sound design (mesures ≠ écoute)
- **Mesuré** : voix dominante (formants nets 150 Hz–4 kHz), lit grave continu < 75 Hz sur toute la
  durée (musique/drone), mix très compressé (LRA 2,6 LU), arrêt du lit à 24,2 s puis transitoires aigus
  épars sur le logo (24,5–25,6 s), silence final.
- **Hypothèses** (spectrogramme, non confirmées faute de séparation de sources) : balayage montant
  2→8 kHz à ~3,9–4,3 s = **whoosh** de la transition whip ; raie pointillée ~8 kHz pendant le compteur
  (6,3–7,0 s) = **tics** de compteur ; raie ~6 kHz à 0,4–0,65 s = **shimmer** sur « expensive ».
  Transitoires large bande fréquents ensuite : pops probables (pastilles, hexagones) mais indiscernables
  des plosives de la voix.

## Ce qu'on reprend / ce qu'on remplace
- **Reprend (principes)** : fond blanc + 1 accent ; contraste sans/serif ; un device par phrase ; type-on
  gris→encre ; flou de profondeur ; whips floutés continus ; pastilles plein/contour ; hexagones
  connectés ; ellipse tracée sur la punchline ; SFX discrets calés sur chaque apparition.
- **Remplace** : textes et script, filigrane et monogramme du créateur, visages des cartes (→ initiales),
  icônes (→ jeu d'icônes line dessiné dans `icons.tsx`), cadran (→ dessiné à neuf), couleur selon la marque.

## Pour qui / quand
Marques, SaaS, agences, coachs business, comptes « personal branding » : ton premium, sobre, lisible.
Moins adapté au storytelling émotionnel (préférer Night Chat Story) ou au divertissement pur.
