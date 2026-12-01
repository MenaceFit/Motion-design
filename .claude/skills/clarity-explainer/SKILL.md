---
name: clarity-explainer
description: Produit une vidéo verticale « keynote » sur fond blanc avec une seule couleur d'accent (style Clarity White, ref09) — titre flou→net, type-on gris→encre, accents en italique serif, cadran, viseur à crochets, cartes, anneau compteur, réseau d'hexagones, pastilles, punchline entourée, whips floutés — via tools/clarity_build.py. À utiliser pour un explainer premium/B2B/SaaS/marque/coach business, ou quand l'utilisateur demande un style blanc, minimal, « Apple », « corporate clean » ou envoie une référence de ce type.
---

# Clarity explainer (fond blanc, 1 accent, un dispositif par phrase)

**Objectif** : chaque phrase de la voix off devient **un dispositif visuel** (device) qui la résume
en 1 s sans le son, enchaîné au suivant par un geste de caméra flouté. Fiche de style mesurée :
`references/visual-styles/clarity-white.md`.

## Quand l'utiliser / ne pas l'utiliser
- Oui : marque, SaaS, marketing, productivité, business, personal branding, pédagogie « sérieuse ».
- Non : storytelling émotionnel nocturne (→ Night Chat Story), série glow-up (→ teddy-series),
  hype/faits choc sombres (→ prompt-to-video, texte 3D).

## Prérequis
`templates/remotion-kinetic` installé (`npm install` : inclut Inter Tight + Instrument Serif, OFL),
Python `pedalboard pyloudnorm soundfile librosa`, `pico2wave` (voix hors ligne de prototype),
`CHROMIUM_PATH` (voir CLAUDE.md). Rendu mesuré : **~2 min pour 24 s à 60 fps** (concurrence 3).

## Procédure
1. **Décider seul** : durée 20–35 s (≥ 61 s si objectif Creator Rewards) ; accent `green` (défaut),
   `blue`, `orange`, `violet`, `red` ou `{"accent": "#hex", "accentDeep": …, "accentSoft": …,
   "accentLight": …}` pour une marque ; musique `minimal` (lit discret, -21 dB, ducking).
2. **Écrire le script** : 8–12 phrases courtes (≤ 8 mots, sauf la phrase « pastilles »), structure
   hook → problème → conséquences → ceux qui réussissent → liste concrète → punchline-pivot.
   1 mot émotionnel par phrase en `serif` (italique d'accent) ou `accent` (sans-serif d'accent).
   Faits prudents uniquement ; un chiffre de compteur doit être une consigne/un exemple, pas une
   statistique inventée.
3. **Choisir un device par phrase** (tableau ci-dessous) ; varier, ne pas enchaîner 2 fois le même.
4. **Écrire `projects/<slug>/plan.json`** (exemple complet : `projects/clarity-focus/plan.json`).
5. **Construire** : `python3 tools/clarity_build.py projects/<slug>/plan.json --out renders/ --preview`
   (30 fps, ~1 min) puis sans `--preview` pour le 60 fps final. `--no-render` = audio + props seuls.
6. **QC** (automatique en fin de build : `qc_check.py`) + **QC visuel** : planche d'images aux
   transitions (frames ±0,1 s autour de chaque `start`) + **benchmark mesuré** :
   `python3 tools/compare_to_refs.py renders/<slug>.mp4 --style clarity-white`.
7. Livrer uniquement si QC OK ; signaler les avertissements (synchro mots Pico ±80–150 ms).

## Les devices (`type`) et leurs paramètres
| type | Pour dire… | Paramètres du plan | Sortie par défaut |
|---|---|---|---|
| `title` | le hook (2–5 mots) | `accent`/`serif`, `symbol` (€, $, %, +) qui monte, `lead` (mots en flou→net, défaut 1) | cut |
| `dial` | le temps, l'urgence, « chaque minute » | `serif`, `body` (petit paragraphe gris) | whipDown |
| `focus` | une cible, « ton audience », choisir 1 parmi N | `serif`, `body` | whipLeft |
| `cards` | les autres, les sollicitations, les avis, la confusion | `cards: [{name, role, quote, score?, initials?}]` (≤ 3, initiales, jamais de vraies photos) | zoomIn |
| `ring` | une durée/quantité qui se remplit | `from`, `to`, `max`, `suffix` ; la phrase est le libellé | cut |
| `hex` | 2–6 conséquences/composantes liées | `items: [{text, icon, say?}]` (`say` = mot de la voix qui déclenche) | zoomOut |
| `words` | une phrase lente, mot par mot, accent + halo | — | cut |
| `serif` | la phrase-pivot (« ne forcent pas. ») | — (rétrécit en sortie) | cut |
| `pills` | une liste de traits/habitudes | `items: [{text, say?, filled?, icon?}]` (alternance plein/contour auto) | blur |
| `punch` | la conclusion « A n'est pas X. C'est Y. » | `punch` (texte de la punchline ; défaut = dernière phrase) | cut |
| `outro` | signature non parlée | `handle`, `cta`, `hold` (s) | — |

Champs communs : `text` (dit et affiché, verbatim), `audio_file` (prise fournie), `out` (cut, whipUp, whipDown, whipLeft,
whipRight, zoomIn, zoomOut, blur), `pause` (s après la phrase), `hold` (dernière scène).
Le `in` d'une scène = le `out` de la précédente (continuité du geste) ; l'entrée commence pendant la
sortie (0,22 s) → jamais d'image vide.

Icônes line disponibles (`src/clarity/icons.tsx`, dessinées ici) : target people rocket chart down bag
clock bulb check phone bell lock heart eye bolt chat gear star cart mail calendar brain tabs moon no sun.

## Sound design automatique (chaque son a une fonction)
whoosh sur whip/zoom (−0,2 s) · swish sur flou · sub_hit + shimmer sur le titre/mot-clé · tic par cran
d'aiguille · pop par carte, hexagone, pastille · tics de compteur (≤ 14) + blip d'arrivée · click par
mot (`words`) · swish + shimmer sur la punchline · rien sur la phrase serif (contraste). Jamais un son
par lettre tapée. Le détail (`why`) est écrit dans `<work>/sfx.json`.

## Erreurs fréquentes (vécues)
- Phrase qui passe sur 2 lignes (« sol/licite ») → `fitSize()` réduit la police automatiquement ;
  garder les phrases ≤ 8 mots sauf `pills`.
- Punchline décentrée : colonnes flex sans `minWidth: 0` ne rétrécissent pas.
- Images vides entre deux plans : le plan entrant doit démarrer pendant la sortie ; le 1er élément
  d'une scène `hex`/`pills` anticipe la voix ; le 1er mot du titre part à la frame 0.
- Fond blanc = mouvement mesuré faible : dérive de caméra par type (`DRIFT`), anneaux flous qui
  orbitent (~55°/s), cartes qui flottent. Benchmark avant/après : 0,65 → 0,88 de mouvement moyen,
  plus long figé 4,1 s → 1,6 s.
- ref09 mesure 1,83 de mouvement mais une partie vient du **filigrane Instagram animé** et du bruit
  HEVC dans les dégradés : ne pas viser l'égalité stricte sur `motion_mean`.
- Coupes non détectées (0/min) sur ce style : normal, les whips floutés masquent les coupes.

## Checklist
- [ ] Une idée = un device ; ≥ 6 types différents sur 25 s
- [ ] 1 accent ou serif par phrase, jamais plus de 2
- [ ] Contenu original (texte, cartes à initiales, icônes maison), aucun filigrane/logo de la référence
- [ ] QC OK (−14 LUFS ±1, TP ≤ −1,5 dBTP, 1080×1920, fps) ; benchmark `--style clarity-white` lu
- [ ] Planche des transitions vérifiée (pas d'image vide, pas de texte coupé)

## Limites
- Voix Pico = prototype (robotique, label IA). Pour publier : une prise par scène
  (`"audio_file": "chemin.wav"` dans la scène : voix de l'utilisateur, export ElevenLabs) ou
  `"voice": {"engine": "elevenlabs", …}` si l'API est joignable (repli Pico automatique sinon).
- Fichier vidéo des reels Instagram non téléchargeable depuis ce conteneur (hôte bloqué).
