---
name: motion-design
description: Principes et presets chiffrés de motion design pour Remotion (2D et 3D) — courbes d'easing (spring, back-out, expo), durées type, anticipation, overshoot, follow-through, stagger, mouvements de caméra (dolly, orbit, push-in, shake) et textes animés (mot par mot, scale punch, kinetic typography). À utiliser pour animer quoi que ce soit avec un rendu « studio ».
---

# motion-design — presets et principes

Implémentation : `projects/ville-10000/src/lib/anim.ts` (easings, springs, squash), `src/scene/Stage.tsx`
(`cameraAt`, `CameraRig`), `src/overlay/Overlay.tsx` (textes). Tout est **fonction de la frame** :
aucune animation CSS/`requestAnimationFrame`, sinon le rendu n'est plus déterministe.

## Courbes (valeurs testées en rendu)
| Nom | Définition | Usage |
|---|---|---|
| `backOut` | `bezier(.34, 1.56, .64, 1)` (overshoot ≈ 10 %) | bras qui se lève, pastilles UI |
| `expoInOut` | `bezier(.87, 0, .13, 1)` | transition caméra nerveuse entre deux sujets |
| `reveal` | `bezier(.6, 0, .12, 1)` | dolly arrière de révélation : départ franc, longue décélération |
| `push` | `bezier(.33, 0, .15, 1)` | push-in émotionnel |
| `decel` | `bezier(.05, .7, .1, 1)` | « la caméra ralentit » — **petits mouvements seulement** (sur un dolly ×6 : saut à la 1ʳᵉ image) |
| `snap` | `bezier(.2, 0, 0, 1)` | sorties rapides |
| spring pop | `spring({damping: 9, stiffness: 170, mass: .6})` | apparition générique |
| spring squash | `damping 7, stiffness 190, mass .55` | personnage (plus élastique) |
| spring texte | `damping 11, stiffness 230, mass .55` | mots qui pop |
| spring punch | `damping 10, stiffness 260, mass .5` | hook : 1,22 → 0,96 → 1,00 |

## Durées type (30 fps)
| Action | Frames |
|---|---|
| pop d'objet / de mot | 8–12 (stabilisé ~15) |
| sortie | 6–8 (toujours plus courte que l'entrée) |
| stagger entre mots | 4 ; entre pastilles 4 ; entre éléments d'une foule 1,5–6 |
| accessoire après le corps (follow-through) | +5 ; étiquette +6 à +9 ; pastille métier +8 |
| anticipation d'un saut | 5 ; vol 14 ; réception 6 |
| transition caméra entre sujets | 24–34 (`expoInOut`) ; révélation 70 (`reveal`) |
| plan sans nouvel événement | ≤ 45 (1,5 s) sinon « image figée » ressentie |

## Principes appliqués (et où)
- **Anticipation** : saut (écrasement 18 %), `popOut` qui gonfle de 8 % avant de disparaître.
- **Overshoot** : springs sous-amortis, `backOut` ; jamais > 15 % sur du texte (lisibilité).
- **Squash & stretch** : étirement proportionnel à la vitesse du spring, volume ~conservé (`sx = s(1−0,6·st)`).
- **Follow-through / overlapping** : accessoires, étiquettes (suivent le saut à 35 %), lumière qui s'étend
  après l'allumage (`cubicOut` sur 36 f).
- **Stagger** : mots, pastilles, swaps de tenues (34 f), arrivées d'habitants (gros plans 56 f puis 42 f :
  le rythme accélère).
- **Vie permanente** : respiration, clignements, papillons de nuit, étoiles qui scintillent, micro-flottement
  caméra `0.012·dist·sin(f/41)` → aucune image figée même sur un plan fixe.

## Caméra (`cameraAt(f, keys, resolve)`)
Clés `{f, at, dist, az, el, fov, ease}` en coordonnées sphériques autour d'une cible.
- `dist` interpolée en **log** (dolly perçu linéaire de 4,5 à 64 unités).
- **Dolly arrière + orbite** : dist 4,8 → 64, az 70° → 38°, el 8° → 40° en 70 f (`reveal`).
- **Push-in** : dist −30 % en 80 f (`push`), cible remontée vers le sujet.
- **Orbit lent** de fond : 4–8° d'azimut sur 2 s.
- **Shake** : somme de sinus (`wobble`), amplitude 0,02–0,05 × min(1, dist/5), décroissance exp. 10–18 f.
- Effet maquette : flou tilt-shift 1,2 (gros plan) → 5,4 (plan large), proportionnel au log de la distance.

## Textes animés
- **Scale punch (hook)** : visible dès la frame 0 à 1,12, spring punch → 1. Jamais partir de 0 sur un hook.
  La taille est calculée pour la largeur utile / 1,12 : à 1,22 sans compensation, « CETTE » sortait du cadre.
- **Mot par mot** : chaque mot `translateY(40px→0)`, `scale(.55→1)`, opacité ×1,6, stagger 4 f.
- **Couleur d'accent** sur la ligne clé (or `#ffc24a`), le reste blanc, ombre `0 7px 0 rgba(4,6,22,.55)` + halo.
- **Auto-fit** : `fitSize(lines, max)` mesure la ligne la plus longue au canvas et réduit la taille
  pour tenir dans la zone sûre (860 px) → débordement impossible par construction.
- Exposant typographique : écrire `1^ER` → « 1ᴱᴿ » rendu en `<span>` 0,5 em (les glyphes ᵉʳ n'existent
  pas dans Archivo Black).

```ts
const s = popSpring(f, start);               // 0 → 1 avec overshoot
const [sx, sy] = squashStretch(f, start);    // pop personnage
const cam = cameraAt(f, keys, resolve);      // caméra
<Caption c={{from: 110, to: 206, lines: ['COMMENTE', 'TON PSEUDO'], y: 1236, size: 118, mode: 'words', accent: 1}} frame={f} />
```
