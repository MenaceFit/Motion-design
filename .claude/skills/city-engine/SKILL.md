---
name: city-engine
description: Génère une ville 3D low-poly procédurale et DÉTERMINISTE (seed fixe) qui ne fait que grandir — îlots en spirale, maisons variées, routes, arbres, lampadaires, parcelle n = habitant n — rendue en instancing Three.js dans Remotion. À utiliser pour « La Ville des 10 000 » ou tout décor urbain/diorama qui doit rester identique d'une vidéo à l'autre.
---

# city-engine — ville procédurale qui grandit

Code de référence : `projects/ville-10000/shared/city.mjs` (JS pur, partagé Node + Remotion)
et `projects/ville-10000/src/scene/City.tsx` (rendu instancié).

## Règles d'or
1. **Déterminisme** : `SEED = 10000` + PRNG `mulberry32` + `hash(SEED, n, k)`. Jamais `Math.random()`.
   Même nombre d'habitants ⇒ même ville au centimètre. Changer une constante de dimension = casser la
   continuité de la série → interdit après publication de l'épisode 1 (ajouter, ne pas modifier).
2. **La ville ne fait que grandir** : l'îlot k et la parcelle n ont une position éternelle. On ajoute des
   anneaux d'îlots, on n'en déplace jamais.
3. **Attribution** : habitant n°n = parcelle `lots[n-1]` (ordre d'arrivée). Rien d'autre ne décide.

## Grille (valeurs en unités ≈ mètres, personnage ≈ 1,1)
| Élément | Valeur |
|---|---|
| Parcelle (largeur) | `LOT_W = 3.0` |
| Îlot | 4 parcelles en ligne, **toutes tournées vers +z** (vers la caméra iso) |
| Profondeur îlot | jardin avant 1,5 + maison 2,6 + jardin arrière 1,7 = 5,8 |
| Trottoir / route | 0,7 / 2,8 |
| Pas des îlots | `PITCH_X = 14.8`, `PITCH_Z = 9.3` |
| Ordre des îlots | spirale par anneaux autour de (0,0), dans un anneau : angle horaire depuis l'avant |
| Ordre dans l'îlot | `LOT_FILL = [1, 2, 0, 3]` (du centre vers les bords → n°1 au cœur de la ville) |
| Ville minimale | 1 anneau = 9 îlots = 36 maisons ; `ringsFor(n)` ajoute des anneaux pour n + 8 places libres |
| 10 000 habitants | 2 500 îlots → 25 anneaux (51 × 51) — l'instancing tient la charge |

Toutes les maisons regardent +z : la caméra iso (azimut 10–45°) voit toujours les façades, les portes
et les habitants. C'est un choix de mise en scène, pas une contrainte technique.

## Maison (`makeHouse(n)`)
Seedée par n : largeur 2,1–2,6, 1 ou 2 étages (28 %), toit `gable | hip | flat`, couleur corps (10
pastels chauds), toit (7 tons), cheminée 45 %, porte gauche/droite, clôture 55 %, boîte aux lettres
50 %, volets, massifs + fleurs. Fenêtres = instances `MeshBasicMaterial` dont la couleur passe de
`#1e2a4a` (éteinte) à `#ffc35c × 1.6` (allumée) — `windowLevel(n)` piloté par l'épisode.

## Rendu (Three.js / react-three-fiber)
- **Un `InstancedMesh` par type de pièce** (corps, toits, portes, fenêtres, clôtures, arbres…) avec
  couleur par instance ⇒ ~30 draw calls pour toute la ville. Géométries unitaires (box translatée
  pour poser sur y=0, prisme de pignon extrudé, pyramide `ConeGeometry(√½,1,4)`), mises à l'échelle
  par instance.
- Matériau `MeshToonMaterial` + `gradientMap` 4 paliers (`NearestFilter`) = look toon doux.
- Lumière des fenêtres/lampadaires **sans lumières dynamiques** : sprite additif (faux bloom) + disque
  au sol additif (flaque de lumière). Seules 2 `PointLight` max par plan (lampadaire héros, fenêtre héros).
- Nuit : `DirectionalLight #aab8ff 1.7` (lune, ombres PCFSoft 2048, frustum recentré sur la cible
  caméra, demi-taille = 0,62 × distance caméra), `HemisphereLight #5a63c0/#1c1a33 0.85`,
  `FogExp2 #0e1838 0.0085`, ciel = sphère à dégradé + 420 étoiles.

```ts
import {generateCity, lampForResident} from '../shared/city.mjs';
const city = generateCity(residents.length);    // anneaux suffisants + 8 places libres
const lot = city.lots[n - 1];                   // {x, z, door, slot, house}
<CityScene city={city} levels={{windowLevel: (n) => n <= total ? 1 : 0, lampLevel: (id) => …}} />
```

## Grandir d'un épisode à l'autre
- Habitant inscrit ⇒ fenêtres allumées + lampadaire voisin allumé (`lamp.nearLots`).
- Nouvel anneau d'îlots quand `residents + 8 > capacité`. Ne jamais réordonner `blockOrder`.
- Idées d'évolution (à ajouter sans toucher aux positions) : terrains à bâtir sur l'anneau suivant,
  places/parcs aux paliers 100/1 000, mairie au centre à 10 000.

## Pièges rencontrés
- Caméra basse dans une rue : la rangée de devant bouche le plan → **cutaway par le plan near**
  (`near = dist − max(3.4, 0.55·dist)`), voir skill `render-pipeline`.
- Normales d'instances non uniformément mises à l'échelle : OK en toon/flat, à surveiller en PBR.
