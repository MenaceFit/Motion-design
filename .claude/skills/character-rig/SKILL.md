---
name: character-rig
description: Personnages low-poly « chibi » construits en code (tête, buste, bras, jambes séparés) et animés image par image dans Remotion/react-three-fiber — idle, marche, saut de joie, salut, pop squash & stretch, fantôme translucide — avec tenues/accessoires par métier pilotés par données et étiquette de pseudo billboard toujours lisible. À utiliser pour peupler une scène 3D de personnages personnalisés.
---

# character-rig — personnages animés en code

Code : `projects/ville-10000/src/scene/Character.tsx`, `Label.tsx`, données `shared/metiers.mjs`.

## Anatomie (pieds y=0, hauteur ≈ 1,17 sans chapeau)
| Pièce | Géométrie | Pivot / position |
|---|---|---|
| Jambes | `CapsuleGeometry(0.07, 0.13)` + chaussure (sphère écrasée) | hanche y=0,30, x=±0,09 |
| Buste | `CylinderGeometry(0.16, 0.21, 0.36, 8)` | centre y=0,47 |
| Bras | `CapsuleGeometry(0.058, 0.17)` translaté −0,13 + main icosaèdre | épaule y=0,60, x=±0,20 |
| Tête | `IcosahedronGeometry(0.27, 1)` (facettes = low-poly) | y=0,90 |
| Visage | yeux ellipsoïdes noirs + reflet blanc, joues roses (disques), bouche (arc de tore) | z=+0,24 |
Peau (6 tons) et cheveux (7) choisis par hash du pseudo → un même pseudo garde son visage pour toujours.

## Animations (fonctions de la frame, zéro état)
| Pose | Recette chiffrée |
|---|---|
| idle | respiration `1 + 0.025·sin(2π f/48)` sur le buste, tête ±0,006, clignement 3 f toutes les 70–120 f |
| wave | bras droit `0.12 → 2.57 rad` en 7 f (`backOut`), avant-bras `0.42·sin(0.62·f)` (~3 Hz), tête inclinée 0,12 |
| jump | anticipation 5 f (sy 0,82, sx 1,12) → vol 14 f parabole `h·4k(1−k)` (h=0,55, 0,32 en plan serré) avec étirement 16 % → réception 6 f (sy 0,84) |
| walk | jambes ±0,55 rad `sin(0.4·f)`, bras en opposition, rebond `0.03·|cos|` |
| pop | `squashStretch(f, start)` : spring (damping 7, stiffness 190, mass 0,55), étirement = vitesse × 3,2 bornée [−0,28 ; +0,35], sx = s·(1 − 0,6·st) |
| sortie | `popOut` : gonfle de 8 % (anticipation) puis disparaît en 8 f |
| fantôme | matériau toon `#cfe0ff`, émissif `#4d74d6` 0,55, opacité 0,5, lévitation `0.05 + 0.05·sin(f/9)` |

Accessoires : pop décalé de +5 f après le corps (**follow-through**), pastille métier +8 f.

## Métiers = données (ajouter un métier sans code)
```js
// shared/metiers.mjs
pompier: {label: 'POMPIER', emoji: '🚒', syn: ['pompier', 'sapeur', …], shirt: '#1f2b4d', pants: '#1f2b4d',
  parts: [{g: 'half', at: 'head', p: [0, 0.13, -0.03], s: [0.3, 0.24, 0.3], c: '#d8382c'}, …]}
```
`g ∈ box|sphere|half|cyl|cone|torus|arc|capsule`, `at ∈ head|body|handR|handL|root`, `e` émissif, `o` opacité.
22 métiers livrés (boulanger, pâtissier, cuisinier, DJ, pompier, médecin, infirmier, policier, artiste,
jardinier, musicien, chanteur, footballeur, astronaute, prof, développeur, gamer, mécanicien, coiffeur,
magicien, pirate, roi). La couleur demandée (`couleur`) remplace la couleur du haut.
**Contrôle visuel obligatoire** après ajout : un accessoire de tête trop bas masque les yeux (bug vu
sur le casque de pompier v1 et les lunettes DJ « bandeau de censure »). Toujours garder les yeux visibles.

## Étiquette de pseudo (billboard toujours lisible)
- `CanvasTexture` dessinée une fois (pastille blanche, encre `#141a3a`, pointe, ombre ; fantôme : bord
  pointillé bleu ; badge or optionnel « N°12 »), mise en cache par contenu. **Attendre les polices**
  (`document.fonts.load` + `delayRender`) avant de dessiner, sinon cache en police de secours.
- `Sprite` + `sizeAttenuation={false}` ⇒ taille indépendante de la distance. Hauteur en pixels :
  `h = pxH · (2·tan(fov/2) / hauteurCanvas)`. `depthTest=false`, `renderOrder=10` : jamais masquée.
- Tailles validées 1080×1920 : gros plan pseudo 84–92 px, fantôme 90 px, plan moyen 40 px, rien en plan large.
- L'étiquette suit le saut à 35 % (retard = follow-through, et ne sort pas de la zone sûre).

```tsx
<Character seedKey={r.pseudo} frame={f} position={[x, 0.12, z]} metier={r.metier} couleur={r.couleur}
  popAt={120} accessoryAt={125} label={r.pseudo} labelPx={84} badge={`N°${r.n}`} jobChipAt={128}
  pose="wave" poseAt={144} />
```

## Coût
~25 meshes par personnage. Au-delà de ~40 personnages visibles, trier par distance à la cible caméra
et couper (fait dans `Episode.tsx`).
