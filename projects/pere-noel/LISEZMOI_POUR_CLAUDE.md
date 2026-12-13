# Le Père Noël de mauvaise foi — notes pour Claude

Live TikTok interactif créé le 13/12/2026 (Noël dans 12 jours), sur l'infrastructure du Peintre Gentleman
(`projects/peintre-gentleman`, qui reste la référence pour tout ce qui est connexion TikTok, lien Cloudflare,
musique, lanceur). Lire aussi `DEPANNAGE.md` (mode d'emploi de l'utilisateur).

## Pourquoi ce concept
L'utilisateur voulait une trend actuelle, sans copier les lives « verdict IA » qui saturent. Rejetés : Professeur
Tortue, La Cavale (« pas de personnage, thème voitures/GTA, trop compliqué, le visuel »). Retenu : un **personnage
central fort qui parle aux gens**, une mécanique comprise en 2 secondes (lettre → CADEAU/CHARBON), un beau visuel.
Ne jamais utiliser le nom ni l'image d'un personnage viral existant.

## Règles non négociables (sécurité TikTok)
- Le **verdict est tiré au sort par le serveur** (`choisirVerdict({ bonte, proportion })`) AVANT d'écrire la réplique.
  Ni le texte, ni Claude, ni un **cadeau TikTok** ne le changent. Un cadeau ne donne qu'une lecture plus tôt
  (`cadeau_priorite`), et l'écran le dit. Un test (`tests/moteur.test.js`) vérifie les appels de `choisirVerdict`.
- Récompenses uniquement cosmétiques et imaginaires ; pas de marque, pas d'argent, pas de promesse réelle.
- Pas d'insulte, rien sur le physique ; filtre anti-grossièretés sur les lettres ET sur les répliques (`lib/filtre.js`).
- L'écran ne sollicite jamais de cadeau. Sujet grave : douceur, câlin, 3114 si danger.

## Architecture
| Fichier | Rôle |
|---|---|
| `server.js` | HTTP + WebSocket (port 8765), connexion TikTok (`tiktok-live-connector`), file des lettres, likes, démo |
| `lib/verdicts.js` | moteur local : catégories de lettres, 70 répliques, 28 cadeaux absurdes, sujets graves |
| `lib/claude.js` | réplique écrite par Claude (facultatif), sortie structurée zod, refus/filtre -> erreur -> moteur local |
| `lib/filtre.js` | anti-grossièretés (repris du Peintre ; « nique »/« merda » seulement en début de mot : « unique », « technique ») |
| `lib/voix.js` + `voix_pere_noel.py` | voix locale Piper (`fr_FR-upmc-medium`, locuteur « pierre », CC-BY-SA 4.0), worker Python persistant |
| `lib/musique.js` | dossier `musique/` (code du Peintre extrait en module) |
| `lien.js` | lien https Cloudflare (copie du Peintre) |
| `public/index.html` | toute la scène, en canvas 1080×1920 (sprites, effets, SFX Web Audio synthétisés, bulle, carte, tampons) |
| `public/assets/` | `fond_bureau.jpg`, `pere_noel.png` (images générées par IA via ElevenLabs Creative, détourées en local), `vitre_masque.png` + `decor.json` (`scripts/masques_decor.py`) |
| `scripts/installer_voix.js` | télécharge la voix depuis Hugging Face (rhasspy/piper-voices), empreintes SHA-256 vérifiées |
| `scripts/video_demo.js` | vidéo de démonstration (Playwright + screencast CDP + son de la page) |

## Protocole page <-> serveur
`hello` (état initial) · `join`/`queue`/`state` (file) · `lettre {jid, name, avatar, texte, sub, express, rapide}` →
la page affiche la carte et « Hmm… » · `verdict {jid, verdict, reponse, cadeau, grave, bonte, voix, duree, source}` →
tampon, voix, bulle · la page renvoie `fini {jid}` quand la carte est sortie (sécurités : 40 s côté serveur, 16 s côté page).
La lettre suivante est **préparée pendant que la courante est jouée** (prefetch) : pas de temps mort.
Autres : `like`, `bonte {ms}`, `fx {fx}`, `thanks`, `parle` (phrases d'attente), `radio`, `ecran`/`perf` (la page
déclare sa taille et ses images/s ; le serveur prévient si c'est flou ou saccadé).

## Claude (facultatif)
- SDK officiel `@anthropic-ai/sdk` (1.20), `client.beta.messages.parse` + `betaZodOutputFormat`, modèle par défaut
  `claude-opus-5-5` (`modele=` dans `reglages.txt`), `output_config.effort: 'low'`, **repli serveur activé**
  (`betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default'`), `stop_reason === 'refusal'` géré.
  Ne pas passer à un modèle moins cher sans que l'utilisateur le demande (Haiku 5.5 documenté comme option).
- Clé : `ANTHROPIC_API_KEY`, ou `cle_claude.txt` (1re ligne sans `#`), ou profil `ant auth login`. Jamais dans le dépôt.
- 3 échecs d'affilée -> moteur local 5 min ; 401/403 -> moteur local jusqu'à la fin du live.
- Coût estimé (non mesuré) : ~1 centime par lettre, ~3,6 $/h à 6 lettres/min ; Haiku ~40× moins cher.
- Le SDK 1.20 envoie la clé en `Authorization: Bearer` et `anthropic-version: 2026-10-21` (vu dans le test de contrat).

## Tests (`npm test`, ~35 s)
- `tests/moteur.test.js` : filtre, catégories, 600 répliques tirées (jamais vides/grossières, verdict respecté), règle cadeau.
- `tests/claude-contrat.test.js` : faux serveur Anthropic local (requête, repli, effort, balises `<lettre>`, refus, 401…).
- `tests/serveur.test.js` : vrai serveur en démo + faux écran WebSocket + faux Claude (`CLAUDE_FAUX_SERVEUR`).
- `tests/navigateur.test.js` : Chromium (ignoré si Playwright absent).
Variables utiles : `SANS_VOIX`, `SANS_IA`, `DEMO_FAST`, `DEMO_STOP`, `DEMO_LIKES`, `BONTE_MS`, `CLAUDE_DELAI_MS`, `PORT`.
Crochets de la page : `?fx=neige|rire|danse|traineau|tempete|paillettes`, `?bonte`, `?rec=N`, `?muet`.

## Vidéo de démonstration
`node scripts/video_demo.js 45 ../../out/pere-noel/demo_brut.mp4` puis `tools/finish.sh` et `tools/qc_check.py`.
Mesuré dans le conteneur : 33 i/s réelles en 720×1280, agrandi en 1080×1920. Les silences signalés par le QC sont
normaux (pas de musique en démo, pauses entre deux lettres).

## Limites connues
- Le Père Noël est une image fixe animée (respiration, sautillement, tremblement, danse) : pas de bouche synchronisée.
- La voix Piper est correcte mais synthétique ; l'utilisateur n'a plus que ~440 crédits ElevenLabs (free tier,
  reset vers le 09/01/2027) : ne rien générer de plus sans son accord.
- Lancement Windows non testable ici (pas de Windows) : `.bat` en ASCII et CRLF, calqué sur celui du Peintre.
