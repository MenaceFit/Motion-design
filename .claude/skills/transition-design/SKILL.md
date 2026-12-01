---
name: transition-design
description: Conçoit des transitions entre plans (cut sur le mot, match cut, light sweep, morph de forme, push caméra, waveform, glitch) cohérentes avec le style et synchronisées au son. À utiliser lors du montage d'une séquence de scènes motion design.
---

# Transition design

**Objectif** : chaque transition a une raison narrative et un son ; aucune transition décorative.

## Choisir la transition
| Situation narrative | Transition | Durée (30 fps) | SFX |
|---|---|---|---|
| Idée suivante dans le même raisonnement | **Cut sec sur le mot** | 0 | aucun / pop |
| Même forme, nouveau sens (cercle → horloge) | **Match cut / morph** | 6–10 f | swish |
| Révélation, « découverte » | **Light sweep** (barre lumineuse) | 4–6 f | whoosh_in |
| Entrer dans le détail | **Push-in** jusqu'à remplir le cadre puis cut | 10–15 f | whoosh_in |
| Changement de chapitre | **Fondu par le noir** court | 6–8 f | sub_hit ou silence |
| Réduction du bruit / calme | **Waveform → ligne plate** | 15–20 f | décrescendo |
| Choc, erreur, contradiction | **Glitch** RGB + slices | 2–4 f | glitch |
| Climax positif | **Bascule de palette** froide → chaude | 15–30 f | shimmer + riser |
| Enchaîner deux dispositifs sur fond blanc (ref09) | **Whip flouté continu** : sortant ±1100–1300 px + flou directionnel 70–80 px, entrant démarre pendant la sortie | 0,22 s + 0,34 s | whoosh_in (-0,2 s) |
| Entrer dans un chiffre / un détail (ref09) | **Zoom de passage** : sortant ×2,4 + flou, entrant ×0,55 → 1 | 0,22 + 0,34 s | whoosh_in |
| Chute vers la conclusion (ref09) | **Pan vers la punchline** : phrase A glisse et grisit, punchline centrée + ellipse tracée | 0,35 s + 0,55 s | swish + shimmer |

Implémentation : `src/clarity/fx.tsx` (`transitionStyle`, `DirBlur` = flou SVG anisotrope
`stdDeviation="x y"`, bien moins coûteux que le motion blur multi-échantillons). Le plan entrant est
rendu dès `start - OUT_D` : jamais d'image vide entre deux plans (erreur vue au QC : 3–4 frames blanches).

## Procédure
1. Lister les coupes du storyboard et leur rôle (continuité, rupture, révélation).
2. 70–80 % de cuts secs synchronisés sur la voix (ce que font les refs sombres ; ref09 sur fond blanc fait l'inverse : 0 coupe franche, tout en whips floutés) ; garder les
   transitions marquées pour les changements de chapitre et les révélations.
3. Synchroniser : le pic visuel (vitesse max) = pic du whoosh ; le son démarre 4–8 f avant.
4. Vérifier qu'aucune transition ne crée de frame noire involontaire (QC blackdetect).

## Erreurs fréquentes
- Mettre une transition à chaque plan (fatigue, ralentit le rythme).
- Transition plus longue que 0,5 s en short-form (sauf chapitre).
- Whoosh aligné sur le début du mouvement au lieu de son pic.

## Checklist
- [ ] Chaque transition a un rôle narratif
- [ ] ≥ 70 % de cuts secs
- [ ] SFX alignés (±50 ms)
- [ ] Pas de noir involontaire

## Limites
Les transitions « light sweep », « glitch », « morph » ne sont pas encore codées en composants
Remotion réutilisables (prochaine étape — voir changelog).
