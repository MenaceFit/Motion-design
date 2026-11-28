---
name: tiktok-live
description: Live TikTok interactif « La Grande Place » — chaque nouvel abonné entre dans une file, un graffeur (Claude vision ou mode local) transforme sa photo de profil en personnage low-poly, scène 3D temps réel capturée par OBS / TikTok LIVE Studio, régie web, simulation de répétition. À utiliser pour lancer, modifier, tester ou dépanner un live interactif, ou pour brancher d'autres événements de live (chat, likes, cadeaux).
---

# tiktok-live — La Grande Place

Code : `projects/ville-10000/live/` (`server.mjs` bridge, `graffeur.mjs`, `sources/tiktok.mjs`, `sources/simulate.mjs`,
`control.html`, `scene/` Vite + react-three-fiber). Mode d'emploi utilisateur : `live/README-LIVE.md`. Étude : `LIVE.md`.

## Commandes
```bash
npm run live:build                          # construit la scène (live/scene/dist)
npm run live:sim                            # répétition : faux abonnés -> out/live-sim/ (jamais data/)
npm run live -- --user <compte>             # live réel ; --sign-key <Euler>, --host 0.0.0.0, --port, --no-tiktok
npm test                                    # inclut live/test-live.mjs (intégration, registre réel intact)
```

## Architecture
TikTok (connecteur **non officiel** `tiktok-live-connector` 2.5 : `WebcastEvent.FOLLOW/CHAT/LIKE/GIFT`, utilisateur
v3 `nickname`, `displayId|uniqueId`, `avatarMedium.urlList[0]` ou v1 `profilePicture.urls[0]`) → bridge Node → modération
+ dédoublonnage (`shared/ingest.mjs`, clé `tiktokId` + `dedupKey`) → numéro définitif écrit **à l'entrée dans la file**
(écriture atomique) → graffeur asynchrone → WebSocket `/ws` → scène + régie.
- **Le serveur cadence la peinture** (`paint {item, dur}`) : tous les écrans (OBS, aperçu) restent synchrones.
  6,5 s par personne, 3,4 s en mode rafale (> 8 dans la file). L'ordre d'arrivée est respecté ; une tête de file
  bloquée par le graffeur plus de 8 s est doublée.
- Messages : `state` (file, mur, compteurs), `paint`, `likes` (agrégés par seconde), `gift`, `toast`, `log`.
  Régie → serveur : `{cmd: add|pause|skip|ban}`.
- **Simulation** : registre forcé dans `out/live-sim/` (règle « aucun faux habitant » garantie par le code et testée).

## Graffeur
`peindre({pseudo, avatarUrl|avatarBuffer})` : photo réduite à 256 px en mémoire (sharp), 2 couleurs dominantes
(8×8, la plus saturée et la plus éloignée d'elle). Avec `ANTHROPIC_API_KEY` : `client.beta.messages.parse` sur
`claude-opus-5-5`, effort `low`, `betaZodOutputFormat` (vocabulaire fermé de `shared/looks.mjs`),
`fallbacks: 'default'` + bêta `server-side-fallback-2026-07-01`. On vérifie `stop_reason === 'refusal'`. Sinon
mode local `localLook`. **Jamais de visage reproduit, rien de déduit sur l'âge, l'origine ou le genre** ; une
photo jugée inappropriée (`photo_ok: false`) donne un personnage par défaut. `GRAFFEUR=local` force le mode local,
`GRAFFEUR_MODEL` change de modèle. Non testé ici avec une vraie clé (pas d'identifiants dans le conteneur).

## Apparence → rig
`look = {tenue, accent, cheveux, accessoires[≤2], metier|null, compagnon}`. `Character` prop `apparence` :
tenue = haut, couleur des cheveux (`aucun` = pas de cheveux), accessoires et compagnon (chat/chien) = pièces au
format de `metiers.mjs`, avec les couleurs symboliques `$accent`, `$cheveux`, `$pelage`. Stockée dans
`residents.json`, elle est réutilisée telle quelle par les épisodes vidéo (`Episode.tsx`).

## Scène (1080×1920, mise en page validée en captures)
- Interface TikTok LIVE : haut ~210 px, bas ~650 px (chat). Toute l'information utile va de y 220 à 1250.
- Bandeau « ABONNE-TOI / LE GRAFFEUR TE DESSINE EN DIRECT » (y 232), compteur (y 420), « !moi » (y 578),
  « EN PEINTURE / BIENVENUE » + « À SUIVRE » (y 630), file vide → « ABONNE-TOI : TU PASSES TOUT DE SUITE ! ».
- Caméra par défaut `?cam=20,1.2,-2.5,14` (dist, hauteur et profondeur de la cible, élévation) ; zoom ×0,86 pendant
  la peinture. Avec une caméra à 11–13 m, le podium tombait dans le chat : en vertical, reculer.
- Étiquettes 3D : seulement la tête de file et les 3 derniers arrivés (sinon elles chevauchent le texte 2D).
- Séquence : fantôme file → podium (15 %), jet de peinture (15–60 %), pop + éclat + étiquette N° (60 %), salut
  ou saut, puis marche vers le mur (position stable `n % 10`).
- Son Web Audio : SFX `audio/sfx`, boucle musicale, bombe de peinture synthétisée. OBS lit le son
  automatiquement ; un navigateur classique demande un clic.
- Vérification ici : Playwright + SwiftShader (`--use-gl=angle --use-angle=swiftshader`), captures calées sur le
  message `paint`. En WebGL logiciel, une séquence de rafale tombe entre deux captures : tester à `--rate 10`.

## Règles
Tout abonné du live est peint. Les cadeaux ne donnent jamais de priorité. La photo n'est ni affichée ni
stockée. Le serveur n'écoute que 127.0.0.1 par défaut (la régie n'a pas d'authentification). Les retirés
(`banni`) sont exclus des épisodes.
