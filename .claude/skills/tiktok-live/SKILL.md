---
name: tiktok-live
description: Live TikTok interactif « Le peintre de Londres » (2D, défaut) / « La Grande Place » (3D, ?decor=ville) — chaque nouvel abonné rejoint une file, le graffeur (robot) peint sa photo de profil en pochoir sur un mur, la laisse admirer, l'efface et passe au suivant ; objectif d'abonnés par live, lanceurs double-clic Windows/Mac/Linux, diagnostic de machine, qualité d'image automatique, régie web, répétition simulée, Claude en modération des photos, suite de tests complète, zip livrable. À utiliser pour lancer, modifier, tester, empaqueter ou dépanner un live interactif, ou pour brancher d'autres événements de live.
---

# tiktok-live — La Grande Place

Code : `projects/ville-10000/live/`. Mode d'emploi : `live/README-LIVE.md`. Rapport de tests : `live/TESTS.md`.

## Commandes
```bash
LANCER-LE-LIVE.bat / .command / ./lancer-le-live.sh   # utilisateur : double-clic -> npm ci si besoin -> live/lancer.mjs (menu)
npm run lancer                          # menu : 1 répétition, 2 live, 3 diagnostic ; --mode sim|live|check --no-open --duree <s>
npm run live:check                      # diagnostic machine + essai à blanc (portrait, serveur, file, registre) + réseau
npm run live:build                      # construit la scène (live/scene/dist) ; le lanceur le fait seul si besoin
npm run live:sim                        # répétition : faux abonnés -> out/live-sim/ (remis à zéro à chaque répétition, jamais data/)
npm run live                            # live réel ; pseudo dans live/reglages.json ou --user ; --objectif --port --rythme --host
npm test                                # 79 tests (~2 min) ; npm run test:complet (+ endurance + navigateur : 88, ~8 min)
npm run zip                             # out/La-Ville-des-10000.zip (sans node_modules ; refuse s'il voit une clé API)
npm run live:review                     # captures de chaque phase (rythme « lent »)
```
Scène `?fenetre` (fenêtre de capture : se règle au plus grand 9:16 de l'écran), `?demo=0` (sans invitation), touches **F**
(plein écran) / **R** (recadrer), `?qualite=auto|haute|moyenne|basse`, `?fps`, `?zones` (zones couvertes par l'interface TikTok),
`?cam=dist,hauteur,profondeur,elevation`, `?son=0`, `?debug`.
Réglages utilisateur : `live/reglages.json` (tiktok, objectif, palier, rythme, port, silenceMinutes, ouvrirNavigateur) et
`live/cles.txt` (ANTHROPIC_API_KEY, EULER_API_KEY) — tous deux gitignorés, créés au premier lancement, **ignorés en mode test**.

## Architecture (modules purs et testables)
| Module | Rôle |
|---|---|
| `core/entrants.mjs` | utilisateur TikTok v1/v3 → `{tiktokId, uniqueId, nickname, avatarUrl}` ; séries de cadeaux (`gift.type === 1` en v3) ; `!moi` |
| `core/queue.mjs` | `LiveQueue` : machine à états à **horloge injectée** ; phases `approche / peinture / pose / effacement` ; rythmes `normal` 10,6 s, `soutenu` (>3 en file) 6,8 s, `rush` (>10) 4,2 s, `lent` (revues), `test`/`eclair` (tests) ; ordre strict ; secours si la tête n'est pas prête 12 s **après être arrivée en tête** ; pause, `eraseNow` (panique), `skip`, `remove` |
| `core/portrait.mjs` | téléchargement borné (5 s, 8 Mo, types, flux sans fin) ; **atlas 1024×512** : gauche = portrait 12 teintes (Lab k-means, centre ×2, `median(3)`, saturation ×1,45, majoritaire 3×3 ×2, traits aux frontières de teintes éloignées > 18 ΔE), alpha = médaillon rond ondulé ; droite = R croquis, G encre (L* ≤ seuil adaptatif 32 %), B distance au bord (128 + 2·px) ; avatar gris → monogramme ; `limitInputPixels` 40 Mpx |
| `core/portrait-pool.mjs` | calcul en `worker_threads` (2) : fil principal libre (latence p99 240 → 35 ms) ; 3 redémarrages max puis repli |
| `core/claude.mjs` | `client.beta.messages.parse`, `claude-opus-5-5`, effort `low`, `betaZodOutputFormat(Apparence)` avec `photo_ok`, `fallbacks: 'default'` + bêta `server-side-fallback-2026-07-01` ; refus → photo non diffusable |
| `core/config.mjs` | réglages : défauts < fichiers < environnement < arguments ; lecture tolérante (BOM, CRLF, guillemets, `cles.txt.txt`, clé collée seule) |
| `core/session.mjs` | `LiveSession` : abonnés uniques du live, objectif + palier, une célébration par palier, spectateurs, bilan chiffré (`out/lives/`) |
| `core/artist.mjs` | ne lève jamais : photo → portrait (pool) + Claude (si clé) ; sinon couleurs locales ; raison de secours précise |
| `core/registry.mjs` | **journal en ajout seul** (synchrone) + instantané atomique regroupé ; rejeu au démarrage ; `Registry.load` en lecture seule |
| `sources/tiktok.mjs` | `attachHandlers` (+ `roomUser` → spectateurs, `decodedData` → activité), `connectTikTok` (reconnexion 5→60 s, **chien de garde** : silence > `silenceMs` → relance, seuil ×2 jusqu'à ×5), `replaySource`, `isLive` (diagnostic) |
| `core/fenetre.mjs` | fenêtre de capture : Chrome/Edge/Brave/Chromium en `--app`, profil dédié `out/fenetre-capture`, `--autoplay-policy=no-user-gesture-required`, `--disable-backgrounding-occluded-windows` ; repli navigateur par défaut |
| `check.mjs` / `lancer.mjs` | diagnostic (verdicts ok/info/warn/err + solution en clair, essai à blanc réel) ; lanceur (vérif rapide, construction, menu, **supervision : redémarre le serveur planté**, `--reprise`) |
| `server.mjs` | file de préparation FIFO ×3, portraits **en mémoire** servis seulement pour l'item en cours et les 2 suivants (`no-store`), `/health`, `/test/frame` (mode test uniquement), reprise de la file au démarrage, 127.0.0.1 par défaut |
| `scene/` | Vite + r3f ; **qualité** haute/moyenne/basse (dpr 1/0,8/0,6, ombres 2048/1024/0, AA) recréée par `key` sur le Canvas, auto : < 20 img/s pendant 4 s → un cran plus bas (OBS en 25 img/s ne doit rien déclencher), jamais de remontée ; la scène envoie `{cmd:'ecran', fps, qualite}` toutes les 2 s ; HUD : barre « objectif du live » + bandeau de célébration ; `Mural.tsx` (mur de briques, shader de peinture en zigzag + brouillard de bombe + buff avec coulures, tag), robot sur nacelle ciseaux qui vise le front de peinture, file de fantômes, HUD |

## Décor de Londres (`live/scene/londres/`, défaut)
| Fichier | Rôle |
|---|---|
| `LondresApp.tsx` | même contrat que la scène 3D (`useLive`, `useDemo`, `phaseOf`, `window.__live` + `decor`, `peintre`, `feux`) ; mise en page dans `Panneaux.ZONE` |
| `Decor.tsx` + `londres.css` | SVG original : ciel, étoiles, lune, nuages, **Big Ben à l'heure réelle** (redessiné 1×/s, `React.memo`), Parlement, grande roue, pont, bus/taxi/péniche, Tamise, guirlande, oiseaux ; boucles en CSS (GPU) |
| `Peintre.tsx` | personnage original ; bras droit en cinématique inverse : `ik` (bout du pinceau → toile, coude vers le bas) pour peindre/montrer, `ikMain` (main + angle du pinceau) pour les poses proches ; corps penché pris en compte |
| `Toile.tsx` | WebGL 1 brut : même shader en étapes que le mur 3D (+ chemin simple pour monogramme/invitation), sortie sRGB prémultipliée ; `brushUV` |
| `Panneaux.tsx` | `ZONE` + `ATELIER`/`versVideo`, enseigne (texte fixe + rebond), barre de likes, file 2 × 7 (photos numérotées), néon ABONNE-TOI, plaque, bulle |
| `Feux.tsx` | particules canvas 2D additives, pas de temps réel (indépendant des img/s), boucle active seulement pendant un tir |
Rendu logiciel : 20–33 img/s (la 3D : 1–4). Mesure de la cible du pinceau testée (toujours sur la toile).

## Entre deux portraits, bulles, cadrage (30/11)
- Mini-jeu « Devine le dessin » et croquis d'attente RETIRÉS à la demande de l'utilisateur (git : avant le 30/11 si
  besoin de les retrouver). File vide = toile prête + gestes d'attente du gentleman (`geste(t)` dans Peintre.tsx :
  cent pas, salue, montre la toile, coup de chapeau, moustache ; un geste / 6 s, transitions par les ressorts).
- `BulleBD` (Panneaux.tsx) : toute parole dans une bulle posée dans `ZONE.parole` (colonne de gauche, bas à y 816, juste
  au-dessus du chapeau), queue qui descend à gauche du chapeau jusqu'à la joue (`teteMonde()` converti par `versVideo`),
  texte écrit au rythme de la voix (`voix.duree`). Test e2e : texte complet = réplique, queue à < 95 px de la bouche et à
  sa gauche, bulle au-dessus du chapeau.
- Peinture (30/11 soir) : `PARTS` = 5 couches de touches (55 % du temps, UN passage chacune) + glacis (45 %, aller-retour)
  qui révèle la photo (640 px) par touches douces le long de `chemin()`, puis voile uniforme 72 % à la fin. Rythme normal
  4 s. Anticipation du bras = 2·v/w avec la raideur réelle (`rig.wm`) : écart pinceau/peinture sous la limite du test.
- Mise en page (01/12, référence ref15) : PANNEAUX À TAILLE RÉELLE en coordonnées vidéo (`ZONE.abonne/file/enseigne/
  likes/pile/parole`), file 2 × 7 photos de 86 px (`FILE_*`, `placeFile`). ATELIER (toile, chevalet, gentleman, Foule,
  plaque) = `<div data-testid="scene">` en `translate(0,195) scale(0.85)` : coordonnées « atelier » (`ZONE.toile`
  551/771/574 -> vidéo 468/850/488 px) ; `versVideo()` convertit ; `window.__live.peintre.pinceau/cible/bouche/chapeau`
  et `window.__live.toile` sont en coordonnées VIDÉO. Stations du gentleman calées sur `ZONE.toile.x`, pinceau 238.
  Zones TikTok visibles avec `?zones` ; `scripts/cadrage.mjs <dossier>` = captures (file pleine avec photos) + zones.
- 01/12 (2) : `declencheur` = "tout" (défaut : n'importe quel commentaire non vide entre, via `handlers.comment` ->
  `enter({silencieux: true})` : pas de toast « habite déjà », pseudo refusé une seule fois, commentaire insultant ignoré)
  | "moi". `prioriteAbonne` = 20 par défaut (0-100). Rythmes normal 3,2 s (peinture 1,5), soutenu 2,55, rush 2,02.
  Bras : `cibleAvance(s)` = point du trajet dans s secondes (LondresApp) ; la main vise `cibleAvance(2 / rig.wm)` (retard
  du ressort) : plus d'estimation de vitesse, ni saut aux demi-tours. `Cadre.tsx` = cadre animé (reflet `cadre-reflet`,
  progression `cadre-progression` data-k, rosaces, étincelles) ; jamais de `filter: drop-shadow` sur un trait de ce SVG
  1×1 (le trait disparaît) : halo = trait large translucide. Répliques « écris « moi » » écartées (`voix.exclure`).
- Qualité dans le live : textes fixes (rebond toutes les 8 s), ampoules par paliers, neige 44 flocons, Bitter pour les
  petits textes, `main.tsx` garde k = 1 entre 0,94 et 1,06 ; photos TikTok demandées en 720 px (`versionsHD`, repli
  sur la miniature), petites photos lissées (median 7) au lieu d'accentuées.
- Tableau peint (`Peinture.tsx`) : 5 couches de touches, `posees(1)` = toutes (piège : somme des parts ≠ 1 en flottant).

## Jeu séparé « La Tour des 10 000 » (`--scene tour`)
- `core/tour.mjs` (pur, testé) : `ajouter({pseudo, id, type: chat|abonne|bonus})` (une brique par personne et par live ;
  abonnement -> dorée), `like(n)` (étage bonus tous les `palierLikes`), repères, `save()` atomique (`data/tour.json` ;
  répétition `out/live-sim/tour.json`, test `--tour-fichier`), garde-fou : simulation/test jamais sur data/tour.json.
- Serveur : `SCENE` ; en mode tour, handlers follow/chatCommand/like redirigés vers la tour, portrait/vote coupés ;
  la page `/` reçoit `window.__SCENE` (le lien LIVE Studio ne change pas). Scène : `scene/tour/TourApp.tsx`.
- Lanceur : menu 6/7/8 ou `LANCER-LA-TOUR` (`--scene tour`, menu 1–5).

## Refonte « Gentleman de Londres » (version finale)
- `Peintre.tsx` : gentleman (haut-de-forme, monocle, pinceau doré) ; `animer()` (ressorts) + jambes IK, pas calés sur
  la distance (`PAS`), `pasPoses()` pour le son des pas, `TraineePinceau` (traînée + paillettes), coup de chapeau.
- Scènes : `Decor({scene})` nuit/coucher/neige (palettes `PAL`), `SCENES[likesAtteints % 3]`, `Rideau.tsx` (velours),
  musique par scène `sound.musique(id)` en fondu. `Carte.tsx` : carte encadrée « rejoint la file ».
- Sons : `tools/sfx_atelier.py` (pinceau, tapote, pas, harpe, cadre, rideau, ting, bravo), `tools/musique_atelier.py`
  (valses 3/4, −18 LUFS, boucle sans raccord). Filtres pedalboard du 1er ordre : les mettre en cascade.

## Mouvement du peintre (leçon)
- Ne jamais lier la main directement à une cible qui bouge par à-coups : pose voulue -> ressorts amortis (`animer()`),
  un seul modèle de bras (2 os + pinceau), et une trajectoire de pinceau continue (`chemin(r)`) le long de laquelle on
  ORDONNE les touches. Test e2e : déplacement du pinceau mesuré à chaque image (≤ 6 sauts > 60 px).

## Fluidité du décor (leçon mesurée)
- Ne jamais animer des centaines de petits éléments SVG un par un en CSS : chaque image, le navigateur recalcule leurs
  styles et repeint TOUT le SVG. Mesure (CPU ralenti ×4) : 46 ms/image avec ~330 animations, 27 ms après correction.
- Ce qui scintille ou glisse en continu (étoiles, nuages, neige) = calques HTML séparés animés en `opacity`/`transform`
  (`will-change`) : composés par le GPU sans repeindre. Le reste = une animation par GROUPE d'éléments.
- Garde-fou : le test « refonte » vérifie `getAnimations({subtree: true}).length <= 60` sur le décor.

## Vidéos promo (`projects/ville-10000/promo/`)
- Images réelles du live tournées par `scripts/tournage-promo.mjs` (Chromium sans interface, flux d'images du
  navigateur, fenêtre `--window-size=1080,1920` sinon 800×600), interpolées à 30 i/s, puis montées dans Remotion
  (`PromoAtelier`, 60 i/s) par `promo/fabriquer.py` : hook, karaoké, étapes, transitions, musique, SFX, voix, QC.

## Conformité TikTok (règles de monétisation des lives, extraits)
« offrir des likes, abonnements ou cadeaux en échange d'engagement » sanctionné ; contenu « passif, répétitif, sans
personne derrière » non monétisé ; vidéo en boucle présentée comme du direct exclue → appel par commentaire « moi »
(`parseChatCommand` : moi/me/moiii en début de message), réglage `appel`, cadeaux = effets seulement, présence de
l'hôte recommandée (caméra), Claude refuse les photos montrant clairement un jeune enfant.

## Lien https pour LIVE Studio (`core/tunnel.mjs`)
cloudflared (quick tunnel trycloudflare, sans compte) : cherché (`CLOUDFLARED_BIN`, `out/outils`, PATH) ou téléchargé
(GitHub releases, place vérifiée, .tgz Mac décompressé) ; URL lue dans la sortie, copiée, envoyée au serveur par IPC →
régie. **Sécurité** : `isPublic(req)` (en-têtes Cloudflare/forwarded ou hôte non local) → scène seulement ; commandes WS
réservées aux connexions avec la clé `?cle=` (générée par le lanceur, `--cle`), jamais par le tunnel ; journal/lien
envoyés aux seules régies avec clé. Tests avec un faux cloudflared (le vrai tunnel n'est pas lançable dans l'atelier).

## Leçons (toutes issues des tests)
- `background-clip: text` + lettres animées (transform) = texte invisible : colorer les lettres et animer leur éclat.
- Cinématique inverse avec un pinceau long : pour une cible proche, viser la MAIN, pas le bout du pinceau.
- `z-index` d'un élément suffit à le faire passer devant des éléments ajoutés après lui (bulle derrière les cadres).
- **GLSL** : `smoothstep` exige des bornes croissantes (inversées = indéfini → le portrait s'affichait d'un coup sous SwiftShader).
- **r3f = second moteur React** : ne jamais `dispose()` une texture dans un effet du composant parent : la scène peut encore la
  référencer pendant un rendu → elle est renvoyée au GPU puis orpheline (fuite). Libération différée (1,5 s) + caches LRU bornés
  (`setLabelCacheLimit`, `setMaterialCacheLimit`) ; l'étiquette relit le cache à chaque rendu pour rester « récente ».
- **Synchronisation écran ↔ serveur** : un message n'arrive qu'en retard → `t0 = min(t0, candidat)` ; réaligner seulement à la
  sortie d'une pause ; en pause, figer le temps écoulé envoyé par le serveur.
- **Perspective** : la tête d'un personnage devant le mur se projette ~0,55 m plus bas sur le mur → texte au-dessus de 0,8 m.
- **Rendu logiciel** : les captures prennent 2–3 s ; vérifier une phase avec le rythme `lent` et des attentes sur `window.__live`.
- **Tests navigateur** : `playwright` en devDependency à la **même version** que l'installation globale (1.63.0) ; lancer Chromium
  avec `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- **Trames TikTok de test** : `tests/tiktok-frames.mjs`. Compléter les objets avec `T.decode(new Uint8Array())`.
  `createBaseWebcastPushFrame` renvoie un `BinaryWriter` déjà encodé (`.finish()`). Le type interne `Text` (displayText)
  n'est pas exporté sous ce nom : écrire l'objet complet (`pieces: []`).

- **Canvas r3f dans un parent mis à l'échelle en CSS** (`transform: scale`) : r3f mesure avec `getBoundingClientRect` (taille
  APRÈS transformation) → rendu réduit deux fois dans un coin. Toujours `resize={{offsetSize: true}}`. Tester la scène dans
  des fenêtres plus petites que 1080×1920 (les tests en taille exacte ne voient rien).
- **Invitation (file vide)** : Paint synthétique côté écran (`n: 0`, aucun pseudo, jamais envoyé au serveur ni enregistré) ;
  `t0` constant par boucle (sinon les sons se redéclenchent à chaque image) ; `__live.phase` reste `attente`, `__live.demo` décrit la boucle.
- **LIVE Studio** : la source « Lien » n'accepte que `https://` (d'après une doc tierce) → capture de fenêtre ou OBS (navigateur + caméra virtuelle).
- **Peinture en étapes** (réf. `references/analyses/ref09`) : shader `FRAG_ATLAS` (Mural.tsx) : papier → croquis (gribouillis
  haut → bas) → encre (du centre vers le bord) → couleurs (zigzag) → liseré + halo néon (pose) ; texture atlas en
  `NoColorSpace` (le shader décode la moitié couleur en sRGB, les couches restent brutes) ; `brushPoint` = cible du bras.
- **Corde** (Hud.tsx) : 10 derniers peints en mémoire côté serveur (`gallery`), servis en `/portrait/n.png` ; le portrait
  fini s'envole du mur (position projetée par `PanelProbe` → `panelScreen`) et s'accroche ; panique → `item.retire`, jamais accroché.
- **Qualité de capture** : la scène envoie `cadre` (taille réelle en pixels physiques) ; < 1000 px de large → « capture floue »
  dans la régie. Meilleure qualité : OBS source Navigateur 1080×1920 (clé de diffusion ou caméra virtuelle → LIVE Studio).
- **Port occupé** : `ws` (WebSocketServer sur un serveur http) relaie l'erreur `listen` sur `wss` ; sans gestionnaire sur `wss`,
  l'exception part dans `uncaughtException` et le serveur reste vivant sans écouter. Brancher le gestionnaire sur `server` ET `wss`.
- **Windows** : `.bat` en CRLF (`.gitattributes`), `call npm`, pas de parenthèses dans les `echo` d'un bloc, texte sans accents
  (code page) ; `renameSync` peut échouer (EPERM/EBUSY/EACCES : antivirus, OneDrive) → réessais, copie, journal gardé ;
  `SIGHUP` à la fermeture de la fenêtre. Mac : `.command` exécutable (bit Unix dans le zip), Gatekeeper → clic droit « Ouvrir ».
- **Installation chez l'utilisateur** : `dependencies` = les 5 modules du live (sdk Claude, sharp, tiktok-live-connector, ws,
  zod) ; tout le reste (Remotion, three/r3f, vite, TypeScript, Playwright) en `devDependencies`. Les lanceurs font
  `npm ci --omit=dev --cache <dossier>/.npm-cache` (~110 Mo, rien sur C:), après `live/preinstall.mjs` (250 Mo libres).
  Sous Windows, npm peut sortir avec un code NÉGATIF (-4055 ENOSPC) : `if %errorlevel% neq 0`, jamais `if errorlevel 1`.
- **Zip** : jamais `node_modules` (sharp est compilé par système) ; le lockfile doit contenir `@img/sharp-win32-x64`,
  `@esbuild/win32-x64`, `@rollup/rollup-win32-x64-msvc` et leurs équivalents Mac (vérifié). Valider par une installation à
  blanc dans un chemin avec espaces et accents, sous Node 22 et Node 20.
- **Tests navigateur** : fixer `?qualite=haute`, sinon le mode auto change le rendu en pleine mesure (rendu logiciel lent).

## Règles
Tout abonné du live est peint, dans l'ordre. Les cadeaux ne donnent jamais de priorité. Les photos restent en mémoire
seulement le temps du portrait et ne sont jamais écrites. Claude vérifie qu'une photo est diffusable (sans clé : bouton
panique de la régie). Une simulation ou un test n'écrit jamais dans `data/residents.json` (garde-fou testé).
