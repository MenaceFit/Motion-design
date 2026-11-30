# Vidéos promo du live « Le peintre de Londres »

But : faire venir du monde sur les lives. Vidéos verticales 1080×1920, **60 images/s**, son à −14 LUFS, faites avec
les **vraies images du live** (la scène tourne en mode test, rien n'est inventé à l'écran) + un gros hook animé.

## Les 4 vidéos
| Fichier | Angle | Durée | Hook (0–2 s) |
|---|---|---|---|
| `v1-psst.mp4` | Le principe en 3 étapes | ~18 s | « PSST ! / TOI, LÀ ! » sur le gentleman en très gros plan |
| `v2-tableau.mp4` | Le récit en sous-titres karaoké, de « moi » à la galerie | ~22 s | « TA PHOTO DE PROFIL / EN TABLEAU ?! » + travelling arrière sur le pinceau |
| `v3-devine.mp4` | Le mini-jeu « Devine le dessin » (chrono 3 s, réponse) | ~18 s | « DEVINE / LE DESSIN ! » + chrono + dessin en accéléré |
| `v4-likes.mp4` | Les likes changent le décor (rideau, 3 scènes) | ~18 s | « TES LIKES / CHANGENT LONDRES ! » sur le rideau de théâtre |

Toutes finissent sur la même affiche encadrée d'or (« LE PEINTRE DE LONDRES · EN LIVE · ÉCRIS « MOI » DANS LE CHAT »).
Structure commune (principes tirés des références ref12/ref13, pas leurs textes ni leurs images) : hook en 2 temps
avec impact (secousse, éclaboussures de peinture, rayons dorés) → promesse → étapes / récit → montée (un plan par
temps, « les places partent vite ») → affiche + appel. Les coupes tombent sur les temps de la musique.

Fichiers produits : `out/promo/videos/` (non versionné) — `vX.mp4` (à publier), `vX.qc.txt` (contrôle qualité),
`vX.props.json` (montage), `vX-brut.mp4` (avant finition).

## Refaire les vidéos
```bash
# 1. tourner les images du live (≈ 2 min, scène réelle en mode test, visages DESSINÉS, aucun vrai spectateur)
node projects/ville-10000/scripts/tournage-promo.mjs        # -> out/promo/rush.mp4 + rush.json (moments forts)
# 2. musique originale + rendu + finition + QC, pour toutes les vidéos (ou : … fabriquer.py v2 v3)
python3 projects/ville-10000/promo/fabriquer.py
# images de contrôle seulement (rapide) :
python3 projects/ville-10000/promo/fabriquer.py v1 --stills 0.3,2.5,8.6
```
Le montage de chaque vidéo est écrit en clair dans `fabriquer.py` (fonctions `v1()`…`v4()`), sur la grille de la
musique (`b(n)` = n-ième temps à 128 BPM). Composants : `templates/remotion-kinetic/src/promo/`
(`PromoAtelier.tsx`, `Elements.tsx` = titres/karaoké/étapes/ruban/LIVE/affiche, `Effets.tsx` = éclaboussures,
transitions pinceau/rideau/flash, `camera.ts` = caméra virtuelle bornée).

## Fluidité (mesurée)
- La capture du navigateur plafonne à ~26–31 images/s en 1080×1920 (le live, lui, tourne à 59). Les images
  manquantes sont recréées par interpolation à compensation de mouvement (ffmpeg `minterpolate`) : plus aucune
  image en double dans le tournage (avant : 22 % de doublons = petites saccades). Le simple fondu a été écarté :
  il dédouble les textes en mouvement. minterpolate n'utilisant qu'un cœur (~40 min pour 110 s), le tournage est coupé
  en morceaux interpolés en parallèle puis recollés (`scripts/assembler-rush.py`, ~10 min sur 4 cœurs).
- Rendu en 60 images/s : caméra, zooms et textes bougent deux fois plus finement.
- Caméra : courbes douces (départ et arrêt progressifs), zoom interpolé en logarithme (vitesse perçue constante),
  respiration « caméra à l'épaule » légère, pulsation sur les temps, jamais de bord noir (bornage automatique).

## Son
- Musique : `tools/musique_promo.py` (originale, 128 BPM, même univers que l'atelier : célesta, harpe, pizzicati,
  cordes + batterie ; coup d'orchestre au tout début, montée, accord final), une par vidéo (tonalité et motif différents).
- SFX : synthétisés (`tools/sfx_synth.py`) + sons de l'atelier (`tools/sfx_atelier.py`), chacun avec une fonction
  (impact d'un titre, frappe du « moi », coup de pinceau des transitions, rideau, « ting » du monocle).
- Voix : répliques du gentleman (ElevenLabs, `voix/peintre/`) ; la musique baisse sous la voix.

## Légendes proposées (à adapter, avec l'heure du prochain live)
- V1 : « Écris "moi" pendant mon live et je peins ta photo de profil 🎩🎨 Prochain live : …h » 
- V2 : « Ta photo de profil… en tableau ?! 🖼️ Viens en live et écris "moi" dans le chat »
- V3 : « Tu l'avais trouvé en 3 secondes ? 👀 Réponds en commentaire, puis viens jouer en live »
- V4 : « Sur mon live, vos likes changent Londres 🌇❄️ Qui veut voir la neige ce soir ? »
Mots-clés : #portrait #peinture #dessin #live #londres #art (quelques-uns suffisent).

## Avant de publier
- Légende conseillée : une question qui fait commenter (« Tu veux ton portrait ? Écris moi 👇 ») + l'heure du
  prochain live. Pas de promesse de gain, pas de faux chiffres (aucun compteur inventé dans les vidéos).
- La voix du gentleman est synthétique : si TikTok le demande, cocher « contenu généré par IA ».
- Les visages des promos sont dessinés par le programme (aucune vraie personne).
