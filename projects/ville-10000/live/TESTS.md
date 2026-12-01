# Rapport de tests — live « Le peintre de Londres » (et la Grande Place 3D)

Exécution du 2026-12-01 (soir : « COMMENTE, même une lettre », abonné = +20 places, peinture 1,5 s, cadre animé) :
`npm test` **117/117** (dont 3 nouveaux : déclencheur « tout »/« moi », priorité +20/0/3, mise à jour unique des anciens
`reglages.json`). Navigateur, tests de la scène de Londres et du déroulé : 13/14 puis 14/14 — le test du décor vérifiait
l'état du peintre APRÈS 1,8 s de mesures, alors que la peinture ne dure plus que 1,5 s (vérification déplacée pendant
la peinture). « Peintre fluide » : d'abord en échec avec la peinture plus rapide (écart médian 56–64 px > 45) ; corrigé
par la visée sur le trajet connu (`cibleAvance`) : 28–33 px, 0 pic, sur quatre essais. Nouveaux contrôles : affiche
« COMMENTE / même une lettre », « +20 PLACES DANS LA FILE », reflet du cadre qui tourne, liseré de progression qui
avance pendant la peinture. Vidéo de démonstration : QC OK (-14,0 LUFS, 1080 × 1920, 30 i/s ; avertissement : image
figée 1,8 s quand le rideau est fermé).

Exécution du 2026-12-01 (mise en page recalée sur la référence ref15 : panneaux à taille réelle, file 2 × 7 photos,
toile de 488 px, bulle au-dessus du chapeau ; qualité : photos TikTok en 720 px, textes fixes, neige allégée) :
`npm test` 114/115 (seul échec : le seuil de vitesse « 15 portraits < 500 ms », déjà en échec sur cette machine avant
ces changements ; 2 tests nouveaux : adresses 720 px des photos TikTok + repli sans blocage, petites photos lissées 3×
moins « en escalier » qu'un agrandissement brut). Navigateur : suite complète 18/21, puis les 3 corrigés ou expliqués —
barre de likes (libellé compact, test adapté), « peintre fluide » (écart 48 px > 45 sur la grande toile : le gentleman
reste maintenant devant le chevalet pendant la peinture, bras plus réactif -> 28 à 39 px sur trois essais, 0 à 1 pic),
et la capture de la ville 3D à 5 000 habitants (délai, machine chargée, comme avant). Relance des 11 tests de la scène
de Londres après ces corrections : **11/11**. Test de la bulle réécrit : queue à < 95 px de la bouche et à sa gauche,
bulle au-dessus du chapeau ; test « pinceau sur la toile » : bornes lues dans `window.__live.toile` (coordonnées vidéo).

Exécution du 2026-11-30 (soir : peinture 4 s avec glacis, photo 640 px, bulles rapides, bras plafonné aux demi-tours) :
`npm test` 112/113 (seul échec : seuil de vitesse des photos, 591 ms, machine plus lente), navigateur 19/21 dans la
suite enchaînée — « pas de fuite » (ville 3D, textures 25 -> 27) et la capture de la ville 3D à 5 000 habitants (délai)
échouent seulement quand la machine est chargée : relancés seuls, ils passent (textures 29 -> 29). Le test « peintre
fluide » passe dans la suite : 0 pic au-delà de 60 px/image, max 53, écart pinceau/peinture médian 28 px.

Exécution du 2026-11-30 (après-midi : mini-jeu « Devine le dessin » et croquis d'attente retirés, scène recadrée,
bulles de BD, gestes d'attente) : **132 / 134 réussis** — `npm test` 112/113, endurance 1/1, navigateur 20/21. Les deux
échecs viennent de la machine de test : le seuil « 15 portraits < 500 ms » (603 ms ; la version d'avant donne la même
chose ici) et la capture d'écran de la ville 3D à 5 000 habitants (délai de 30 s dépassé pendant l'enchaînement ; le test
passe quand il est relancé seul). Tests retirés avec le mini-jeu : `devine.test.mjs`, 2 tests d'intégration, 1 test
navigateur. Tests nouveaux ou réécrits : file vide (aucun croquis, 3 gestes d'attente différents, un vrai spectateur passe
aussitôt), bulle (texte complet = réplique, pointe de la queue à < 45 px de la bouche).

Exécution du 2026-11-30 (matin, décor allégé pour la fluidité, petite foule) : **140 / 141 réussis**. Le seul échec est le
seuil de vitesse « 15 portraits d'affilée < 500 ms » (545 ms) : la machine de test a changé (conteneur relancé, plus
lent) et la version précédente du code, rejouée sur cette machine, donne la même valeur (546 ms) : le traitement des
photos n'a pas été modifié. Le test « décor animé » vérifie désormais que chaque élément vivant (étoiles, nuages,
roue, bus, taxi, Tamise, guirlande, fenêtres) est animé, au lieu d'exiger plus de 100 animations (le décor en a
volontairement ~60 de moins : calques GPU et animations groupées).

Exécution complète précédente : 2026-11-29, sur le code livré. **141 tests, 141 réussis** : 118 dans `npm test` et
23 d'endurance et navigateur en plus dans `npm run test:complet`, auxquels s'ajoute le script de tests de l'ingestion
des commentaires. **Installation à blanc** : le zip livré a été dézippé dans un dossier vierge dont le nom contient
des espaces, des accents et des parenthèses (« La-Ville-des-10000 (1) »), puis installé de zéro par le lanceur en mode
**léger** (le live seul : 102 Mo sous Linux, ~89 Mo sous Windows, sans Remotion ni outil de construction) : diagnostic ✓
et 89/89 avec Node 22 comme avec Node 20. L'installation complète (vidéos, tests navigateur) a passé endurance et navigateur.
npm résout et télécharge les modules compilés pour Windows x64 (DLL Windows de sharp), Mac Apple Silicon et Mac Intel
(installations simulées `--os/--cpu`).

```bash
npm test               # ~2 min : unitaires, contrats, intégration, lanceur, installation, lien https (118 tests ; installation légère suffisante)
npm run test:complet   # ~10 min, installation complète (npm ci) : + endurance 1 000 abonnés + navigateur réel : 141 tests
npm run live:check     # diagnostic de la machine + essai à blanc (~2 s) + réseau (Claude, TikTok)
npm run live:review    # captures de chaque phase dans stills/live-review/ (revue visuelle humaine)
```

## Ce qui est testé
| Fichier | Tests | Ce qui est vérifié |
|---|---|---|
| `config.test.mjs` | 7 | Fichier de clés tel qu'un humain l'écrit (BOM du Bloc-notes, CRLF, guillemets, `export`, `:`, clé collée seule, valeurs d'exemple ignorées, `cles.txt.txt`) ; pseudo TikTok (`@`, adresse complète) ; `reglages.json` cassé → ligne indiquée, valeurs par défaut ; priorités arguments > environnement > fichiers ; **un test n'utilise jamais la clé de l'utilisateur** |
| `session.test.mjs` | 5 | Objectif du live : abonné unique (désabonnement/réabonnement compté une fois), une célébration par palier (20 → 40 → 60), objectif réglable sans fausse fête, spectateurs, bilan sans donnée personnelle, **objectif de likes** (une fête par palier, rafale de likes, réglage depuis la régie) |
| `entrants.test.mjs` | 5 | Utilisateurs TikTok v1 et v3, photo de profil, URL non http refusées, séries de cadeaux, `!moi`, **commentaire « moi » / « me » / « moiii »** (place dans la file ; « merci », « meme », « trop bien moi » ne comptent pas) |
| `queue.test.mjs` | 8 | Cycle complet aux durées exactes, panique = portrait « retiré » (jamais sur la corde), ordre strict, secours compté depuis la tête de file, rythme, pause, panique, retrait, doublons, **40 graines × 2 000 opérations aléatoires** |
| `registry.test.mjs` | 6 | Plantage avant écriture : rien de perdu (journal), ligne coupée, rejeu idempotent, fichier corrompu mis de côté, JSON toujours valide, **fichier verrouillé sous Windows** (antivirus/OneDrive : réessais, copie, sinon journal gardé et rejoué) |
| `portrait.test.mjs` | 12 | Vraies photos → **atlas 1024×512** (portrait 12 couleurs + couches croquis / encre / forme du médaillon) ; **couches vérifiées au pixel** (médaillon rond, 2–35 % de traits, zones d'encre, ≥ 25 % de pixels saturés : pas un portrait terne), déterminisme, entrées invalides, bombe de décompression, avatar gris, PNG transparent, GIF, 6 000², toutes les pannes de téléchargement |
| `portrait-pool.test.mjs` | 3 | Threads : résultat identique, fil principal jamais bloqué > 60 ms, thread qui ne démarre pas → repli |
| `tiktok-contract.test.mjs` | 9 | **Vraies trames binaires TikTok** dans le **vrai décodeur** : abonnement, chat, partage, likes, cadeaux, 200 événements, trames corrompues, **nombre de spectateurs** ; reconnexion 5→60 s ; **chien de garde** : connexion figée 3 min → relance, seuil doublé si le live reste calme, remis à 3 min dès que ça reparle |
| `claude-contract.test.mjs` | 9 | Faux serveur de l'API Claude : requête exacte, photo refusée, refus, sorties invalides, 500, 429, lenteur → graffeur local |
| `server.integration.test.mjs` | 15 | Vrai serveur + trames rejouées : parcours nominal, portraits servis seulement pendant la peinture, modération, photos en panne, régie, écran qui se reconnecte, **kill -9 → reprise sans perte**, sécurité, garde-fou registre réel, aucune photo sur disque, **objectif du live** (célébration, réglage régie), **fluidité des écrans** remontée à la régie, **port déjà utilisé** → message clair, arrêt, **corde** (portrait peint servi depuis la mémoire ; panique → jamais accroché ni servi), **taille réelle du cadre capturé** remontée à la régie, **régie protégée par clé** (sans clé, mauvaise clé ou via le tunnel public : aucune commande ; régie et santé interdites par le tunnel, scène servie), **objectif de likes** (barre, feu d'artifice, réglage) |
| `lanceur.test.mjs` | 6 | **Diagnostic** sur cette machine (essai à blanc réel, rien laissé derrière) ; port pris / live déjà lancé / réglages cassés ; clé Claude refusée (401) / TikTok injoignable / compte en live ; **lanceur** sans aucune question ; live déjà ouvert → ouvre sa régie ; **serveur tué en pleine répétition → redémarré seul en 2 s** |
| `fenetre.test.mjs` | 4 | Fenêtre de capture : Chrome sinon Edge sous Windows, applications Mac, commandes Linux, navigateur imposé ; arguments (fenêtre d'application, profil dédié, son sans clic, rendu même caché) ; repli sur le navigateur par défaut |
| `installation.test.mjs` | 6 | **Né d'un vrai incident chez l'utilisateur** (« ENOSPC », puis lanceur qui continuait) : place sur le disque (message, lecteur, mesure impossible), diagnostic disque presque plein, installation légère (tout ce que le live importe est installé sans les modules de développement ; binaires sharp Windows/Mac), **lanceur .bat vérifié ligne à ligne** (CRLF, ASCII, `%errorlevel% neq 0` et jamais `if errorlevel 1`, `call npm`, place vérifiée avant, pas de blocs entre parenthèses, toutes les étiquettes existent), **lanceur Mac/Linux exécuté avec un faux npm** : disque plein (nettoyage + arrêt), internet coupé, installation incomplète |
| `tunnel.test.mjs` | 5 | **Lien https pour LIVE Studio** avec un FAUX cloudflared : recherche (variable, dossier, PATH), téléchargement (Windows .exe, archive Mac .tgz décompressée, place insuffisante, HTTP 404, fichier tronqué), adresse lue dans la sortie, relance avec nouvelle adresse, presse-papiers par système, **lanceur `--lien` de bout en bout** (lien affiché, envoyé à la régie avec clé seulement, régie et santé refusées par le nom public du tunnel) |
| `soak.test.mjs` | 1 | **1 000 abonnés** en rafales de 100, flot de likes, 3 écrans dont un qui se reconnecte toutes les 2,5 s |
| `e2e.scene.test.mjs` | 12 | Chromium réel : **fenêtres 723×850, 1280×720, 540×960 : la 3D remplit tout le cadre 9:16, centré, bandes noires** (pixels vérifiés) ; **invitation peinte quand la file est vide** (jamais enregistrée, interrompue par un vrai abonné) ; **vraie fenêtre de capture** Chrome lancée avec les arguments du lanceur sur un écran virtuel 1920×1080 (9:16, sans barre d'adresse, son actif sans clic) ; phases dans l'ordre, peinture et effacement sans retour en arrière, photo bien peinte, monogramme, pause, panique, serveur tué en plein live, pas de fuite GPU, ville à 5 000 habitants, **qualité automatique** (haute → moyenne → basse sur machine lente, annoncée à la régie, sans erreur), **bandeau « OBJECTIF ATTEINT »**, **portrait peint en étapes** (croquis, encre, couleurs vus par l'écran) **puis accroché sur la corde** (la carte montre le portrait ; panique → jamais accroché) |

## Mesures (conteneur cloud, 4 CPU, sans carte graphique)
| Mesure | Valeur |
|---|---|
| 1 000 abonnés (rythme d'essai accéléré) | 51 s, 0 perte, 0 doublon, ordre strict |
| Latence du serveur en pointe (p99) | **28 ms** (42 ms sur l'installation à blanc, tests navigateur en parallèle) |
| Mémoire serveur max | 460 Mo |
| Portrait pochoir | 150–500 ms par photo, hors fil principal |
| Diagnostic complet (essai à blanc compris) | ~2 s |
| Installation à blanc depuis le zip (`npm ci`) | 11 s ici (cache réseau chaud) ; compter 2 à 5 min chez toi |
| Images/s de la scène de Londres (2D) | **20 à 33 img/s en rendu logiciel** (sans carte graphique) |
| Images/s de la ville 3D | 1 à 4 img/s en **rendu logiciel** (normal sans carte graphique) : **à lire dans la régie chez toi** (objectif ≥ 30) |

## Bugs trouvés et corrigés grâce à ces tests
1. **Séries de cadeaux comptées plusieurs fois** : le format v3 marque les cadeaux enchaînables avec `gift.type` (contrat).
2. **Portrait affiché d'un coup** : `smoothstep` GLSL avec des bornes inversées (revue visuelle).
3. **Raisons de secours** imprécises (`true`, « pas de photo » au lieu de « HTTP 404 », « trop lent » au lieu de « trop lourd »).
4. **Double reconnexion possible** : l'anti-doublon reposait sur la valeur du minuteur (contrat TikTok).
5. **Pertes possibles en cas de plantage** → journal en ajout seul (registre).
6. **Délai de secours compté depuis l'inscription** (revue de code, puis test).
7. **Latence de 240 ms en pointe** → calcul des portraits en threads (endurance).
8. **Boucle infinie** si un thread de calcul ne démarre pas (pool).
9. **Pause** : l'écran ne se figeait pas et reculait (navigateur).
10. **Fuite mémoire GPU** : textures renvoyées au GPU par le second moteur React → libération différée + caches bornés.
11. **Recul visuel de la peinture** lors des resynchronisations (navigateur, rejoué 3 fois).
12. **Tag masqué par le personnage** et **fond noir du tag** (revue visuelle).
13. **Port déjà utilisé : serveur « zombie »** : la bibliothèque WebSocket relayait l'erreur sans gestionnaire, l'exception
    était avalée et le 2ᵉ serveur restait en vie sans écouter ni rien dire → gestionnaire branché avant, message clair, arrêt.
14. **Un test de la livraison précédente échouait** : le fichier `LICENCES.md`, ajouté au dossier des photos d'exemple
    après la dernière exécution, était lu comme une image → le test ne lit plus que les images.
15. **Bandeau « OBJECTIF ATTEINT ! » sur deux lignes** qui masquait la ligne suivante (revue visuelle) → taille ajustée,
    reste hors de la zone des boutons TikTok à droite.
16. **Test du diagnostic trop strict** : il exigeait « ✓ » pour Node 20, qui donne volontairement un avertissement
    (installation à blanc sous Node 20).
17. **Seuil de qualité automatique** : 26 img/s aurait dégradé l'image à tort avec OBS réglé en 25 img/s → 20 img/s
    pendant 4 s (revue de code).

18. **Scène réduite dans un coin** dès que la fenêtre fait moins de 1080×1920 (vu par l'utilisateur dans son navigateur) :
    le rendu 3D mesurait sa taille APRÈS la réduction CSS, il était donc réduit deux fois (478×850 au lieu de 1080×1920).
    Les tests navigateur tournaient tous en 1080×1920 pile et ne pouvaient pas le voir → mesure de la taille de mise en
    page (`resize.offsetSize`), cadre centré, et test sur trois tailles de fenêtre.

19. **Test de fuite mémoire instable** : il supposait le cache d'étiquettes plein après 16 portraits, ce qui dépend de la
    vitesse de la machine (une fois 22 -> 28 sous charge, sans fuite) → lots enchaînés jusqu'au cache plein, puis un lot
    de plus ne doit rien ajouter (2 passages : 29 -> 29 et 28 -> 27).

20. **Lanceur Windows qui continuait après un échec de npm** (vu chez l'utilisateur) : npm renvoie un code d'erreur
    NÉGATIF (-4055, disque plein) que `if errorlevel 1` ne voit pas → `if %errorlevel% neq 0`, vérification des modules
    après installation, nettoyage et message clair en cas de disque plein.
21. **Installation trop lourde pour le live** (~470 Mo de modules + cache npm sur C:) : le live n'a besoin que de 5 modules
    → installation légère `--omit=dev` (~110 Mo, cache dans le dossier puis supprimé), place vérifiée avant de télécharger.

22. **Portrait terne et peu détaillé** (retour de l'utilisateur après un vrai live) : 7 teintes, flou et lissage forts sur
    une photo de profil déjà petite → 12 teintes, lissage léger, couleurs plus vives, peinture en étapes (croquis, encre,
    couleurs) ; un test mesure désormais la part de couleurs vives.

23. **Régression introduite par la réécriture de l'habillage**, attrapée par les tests navigateur : espaces insécables
    perdus dans le format des nombres (« 5 000 » avec un autre caractère) et texte de célébration raccourci.

24. **Titre de l'enseigne invisible** (Londres, revue visuelle) : reflet doré en `background-clip: text` incompatible avec
    des lettres animées → lettres dorées avec un éclat qui passe de lettre en lettre.
25. **Pinceau qui traversait le visage du peintre** au repos (revue visuelle) : le bras visait le bout du pinceau même
    pour une cible proche → poses proches calculées pour la main, pinceau orienté.
26. **Bulle du peintre cachée derrière un cadre** de la galerie (revue visuelle) : ordre d'affichage corrigé.
27. **Archive Mac de cloudflared jugée « trop petite »** (test du lien) : la taille était contrôlée avant décompression.

28. **Paliers de likes qui s'emballaient après un réglage de la régie** (test de session) : « ×2 » donnait le pas
    500 → 1 500 → 3 000 au lieu de 500 → 1 000 → 1 500 ; le pas est maintenant l'écart depuis le dernier palier atteint
    (même correction pour l'objectif d'abonnés).

Voix du peintre (ajout du 29/11) : la prise ElevenLabs unique (1 min 43) a été découpée en 43 fichiers par détection
des silences + alignement sur la longueur attendue de chaque phrase, vérifié sur la forme d'onde (43 blocs nets) et
par un comptage de syllabes par segment. Ce découpage est une mesure : écoute-les une fois depuis la régie
(« Faire dire ») avant le premier live. Testés : 43 fichiers servis et décodés dans le navigateur, une réplique par
action, bulle = texte dit, bouche synchronisée, voix coupable depuis la régie ; réactions aux commentaires (pseudo
seul, modéré, débit limité) ; album (entrée à la fin de chaque croquis, jamais après la panique ni après un retrait,
page locale seulement) ; feu d'artifice à 500, 1 000, 1 500 puis après réglage de la régie.

Engagement (ajout du 29/11, suite) : vote du chat (mots entiers, accents, une voix par compte, ambigu ignoré, fin à
l'heure, couleur actuelle exclue), partage reçu du vrai décodeur TikTok, remerciements, place dans la file, record de
spectateurs (une fête au plus toutes les 2 min), tout visible à l'écran dans le navigateur.

29. **Dernières touches jamais posées** (test du mini-jeu / galerie) : la somme des parts de temps des couches de
    touches valait 0,9999… au lieu de 1 ; la dernière touche n'était jamais peinte, donc le tableau n'était jamais
    « terminé » → tout est posé dès 99,99 %.
30. **Nouvelle manche ignorée pendant l'affichage du résultat** (test d'intégration) : la demande de la régie est
    maintenant mémorisée et la manche démarre dès la fin de l'affichage.

Mini-jeu « Devine le dessin » : réponses (accents, phrase, pluriel, faute, variantes, faux amis refusés), points 3/2/1,
un seul gagnant, masque sans le mot, mot jamais envoyé aux écrans pendant la manche (seulement à la régie), file en
attente pendant la manche puis reprise, manches automatiques (file vide, après N portraits), chaque mot a son dessin ;
à l'écran : tracé qui avance, crayon sur la toile, « chauffe », bandeau gagnant, champions, feu d'artifice.

31. **Peintre qui sautait** (retour utilisateur, puis mesure image par image) : 421 sauts du pinceau de plus de 60 px
    en 20 s, jusqu'à 928 px d'un coup → squelette unique lissé par ressorts, trajectoire de pinceau continue, touches
    ordonnées le long de la trajectoire. Mesuré avec l'horloge du peintre : 40 px par image au maximum, aucun saut.
32. **Bond au début de chaque peinture** (même mesure) : le calcul de l'ordre des touches gelait la page une fraction
    de seconde, puis le ressort rattrapait d'un coup → calcul fait pendant l'arrivée du peintre, pas d'animation de
    plus de 1/30 s par image.

La Tour des 10 000 (jeu séparé) : moteur (une brique par personne et par live, dorée pour un abonné, grue des likes,
repères, sauvegarde, fichier abîmé), serveur (--scene tour, insulte refusée, régie, sans clé refusé, la tour continue
au redémarrage), écran (chute, pose, brique dorée, altitude, objectif, grue), lanceur (menu, répétition sans toucher
à data/tour.json).

Refonte finale (gentleman, scènes, carte, sons) : traînée du pinceau pendant la peinture, scène qui change à
l'objectif de likes (rideau fermé avec « NOUVELLE SCÈNE », Tower Bridge dans le décor, barre qui annonce la suivante),
22 sons chargés (21 SFX + musique), carte encadrée « rejoint la file » (pseudo, ruban, sceau), fluidité du pinceau
(≤ 6 écarts > 60 px, max < 100 px par image, marche comprise). Sons et musiques vérifiés par MESURE (je ne les écoute
pas) : notes de la harpe, centroïdes, tonalité et tempo détectés, −18 LUFS, raccord de boucle.

Mise en page du 29/11 au soir : le pinceau touche la peinture qui apparaît (écart médian mesuré ≈ 35 px, contre
81 px avant l'anticipation), il atteint toute la grande toile, option prioriteAbonne (rien par défaut, +N places si
activée), port déjà pris : le test réessaie sur le suivant.

## Ce qui ne peut PAS être testé ici (à vérifier chez toi)
- **Le vrai lien https** : ouvrir un tunnel public depuis mon atelier a été refusé par son contrôle de sécurité (et le
  service de Cloudflare n'y est pas joignable). Le lanceur est testé avec un faux cloudflared qui imite le vrai.
  → Lanceur, choix 3 : le lien doit s'afficher en quelques secondes ; colle-le dans LIVE Studio (source « Lien »).
- **LIVE Studio** : que la source « Lien » accepte bien le lien (elle exige https, d'après une documentation tierce).
- **Windows et Mac** : tout a tourné sous Linux. Le code ne dépend d'aucune commande propre à Linux, les modules
  compilés pour Windows/Mac sont bien référencés (sharp, esbuild, rollup), le lanceur `.bat` est en fins de ligne
  Windows, le `.command` est exécutable dans le zip ; mais aucun des deux n'a pu être lancé ici.
  → Double-clique sur le lanceur puis choix **3** : le diagnostic fait un essai à blanc complet sur ta machine.
- **Connexion réelle à TikTok** : tiktok.com et le service de signature Euler Stream sont bloqués depuis ce conteneur.
  Le format des messages est validé avec le vrai décodeur de la bibliothèque, mais pas la connexion elle-même.
  → Fais un live de test de 10 minutes avec un deuxième compte qui s'abonne.
- **Appels réels à Claude** : aucune clé dans le conteneur (contrat validé avec un faux serveur). → Choix 3 du lanceur.
- **Fluidité sur ta machine** : « Écran : … img/s » dans la régie. **Capture dans LIVE Studio / OBS** et **son** : la
  fenêtre de capture est testée sous Linux ; sa capture par LIVE Studio (Windows/Mac) ne l'est pas.
