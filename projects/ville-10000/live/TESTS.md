# Rapport de tests — live « La Grande Place »

Dernière exécution complète : 2026-11-29, sur le code livré. **63 tests, 63 réussis** : 56 dans `npm test` et
7 d'endurance et navigateur en plus dans `npm run test:complet`, auxquels s'ajoute le script de tests de l'ingestion
des commentaires. Les tests navigateur les plus sensibles (déroulé complet, pause) ont été rejoués 3 fois sans échec.

```bash
npm test               # ~1 min : unitaires, contrats TikTok et Claude, intégration serveur (56 tests)
npm run test:complet   # ~6 min : + endurance 1 000 abonnés + navigateur réel (Chromium/WebGL) : 63 tests
npm run live:review    # captures de chaque phase dans stills/live-review/ (revue visuelle humaine)
```

## Ce qui est testé
| Fichier | Tests | Ce qui est vérifié |
|---|---|---|
| `entrants.test.mjs` | 5 | Utilisateurs TikTok v1 et v3, photo de profil, URL non http refusées, séries de cadeaux, `!moi` (majuscules, espaces, `！`) |
| `queue.test.mjs` | 8 | Cycle complet aux durées exactes, ordre strict, secours après délai **compté depuis la tête de file**, accélération du rythme, pause et reprise exactes, bouton panique (même en pause), retrait, doublons, historique borné, **test aléatoire : 40 graines × 2 000 opérations** (personne peint deux fois, ordre toujours respecté) |
| `registry.test.mjs` | 5 | **Plantage avant toute écriture : rien de perdu** (journal), ligne coupée, rejeu idempotent, fichier corrompu mis de côté sans écrasement, JSON toujours valide |
| `portrait.test.mjs` | 9 | Vraies photos (jpg, webp, selfie) → pochoir 512 px < 1,5 s, déterminisme, entrées invalides (vide, texte, HTML, tronqué, 8×8), **bombe de décompression 40 000²** refusée, avatar gris par défaut → monogramme, PNG transparent, GIF, 6 000×6 000, toutes les pannes de téléchargement (404, 500, HTML, trop lourd, flux sans fin, lent, connexion refusée, `file://`) |
| `portrait-pool.test.mjs` | 3 | Calcul en threads : résultat identique, fil principal jamais bloqué > 60 ms, thread qui ne démarre pas → pas de boucle infinie, repli |
| `tiktok-contract.test.mjs` | 7 | **Vraies trames binaires TikTok** (protobuf v3 + gzip) passées par le **vrai décodeur** de la bibliothèque : abonnement, chat, partage ≠ abonnement, likes, séries de cadeaux, 200 événements dans l'ordre, trames corrompues sans effet ; reconnexion 5/10/20/40/60 s, pas de double reconnexion, arrêt propre |
| `claude-contract.test.mjs` | 9 | Faux serveur de l'API Claude : requête exacte (modèle, bêta de repli, `fallbacks`, effort, schéma JSON, image PNG 256 px) ; photo refusée → monogramme ; refus du modèle ; valeurs hors vocabulaire, JSON tronqué, 500, 429, lenteur → le graffeur continue en local ; pas d'appel payant sans photo |
| `server.integration.test.mjs` | 10 | Vrai serveur + trames rejouées : parcours nominal, réabonnement sans doublon, portrait servi **seulement** pendant sa peinture, modération (insultes, emojis seuls, pseudos trop longs, doublons), 9 types de photos en panne, régie (pause, effacement, retrait, ajout), écran qui se connecte en cours de peinture, **kill -9 en pleine file → reprise sans perte ni doublon, dans l'ordre**, sécurité (rejeu interdit hors test, traversée de répertoires, message de 200 Ko, JSON invalide), garde-fou registre réel, **aucune photo écrite sur disque** |
| `soak.test.mjs` | 1 | **1 000 abonnés** en rafales de 100, flot de likes, 3 écrans dont un qui se reconnecte toutes les 2,5 s |
| `e2e.scene.test.mjs` | 6 | Chromium réel : phases dans l'ordre, peinture et effacement sans retour en arrière, photo bien peinte, sons chargés, monogramme, pause qui fige l'écran, bouton panique, **serveur tué en plein live → l'écran l'indique, se reconnecte, la file reprend**, absence de fuite mémoire GPU, ville à 5 000 habitants |

## Mesures (conteneur cloud, 4 CPU, sans carte graphique)
| Mesure | Valeur |
|---|---|
| 1 000 abonnés (rythme d'essai accéléré) | 51 s, 0 perte, 0 doublon, ordre strict, 2 écrans identiques |
| Latence du serveur en pointe (p99) | **35 ms** (240 ms avant le passage du calcul des portraits en threads) |
| Mémoire serveur max | 407 Mo |
| Portrait pochoir | 150–300 ms par photo, hors fil principal |
| Mémoire GPU de la scène | plafonnée : 29 textures après 16 puis après 24 portraits ; tas JS stable à 10 Mo |
| Images/s de la scène | 1 img/s en **rendu logiciel** (normal sans carte graphique) : **à mesurer chez toi avec `?fps`** (objectif ≥ 30) |

## Bugs trouvés et corrigés grâce à ces tests
1. **Séries de cadeaux comptées plusieurs fois** : le format v3 de TikTok marque les cadeaux enchaînables avec `gift.type`, pas `giftDetails` (test de contrat).
2. **Portrait affiché d'un coup puis disparaissant pendant la peinture** : `smoothstep` GLSL appelé avec des bornes inversées (revue visuelle).
3. **Raison de secours** : `true` au lieu d'un texte (test de file) ; « pas de photo » au lieu de « HTTP 404 » (intégration) ; flux sans fin signalé « trop lent » au lieu de « trop lourd » (portrait).
4. **Double reconnexion possible** : l'anti-doublon reposait sur la valeur du minuteur (contrat TikTok).
5. **Pertes possibles en cas de plantage** : jusqu'à 250 ms d'abonnés non écrits → journal en ajout seul (registre).
6. **Délai de secours compté depuis l'inscription** : en cas de pic, des photos pouvaient être remplacées par un monogramme sans raison (revue de code, puis test).
7. **Latence de 240 ms en pointe** : calcul des portraits sur le fil principal → threads (endurance).
8. **Boucle infinie** si un thread de calcul ne démarre pas (test du pool).
9. **Pause** : l'écran ne se figeait pas et reculait (navigateur).
10. **Fuite mémoire GPU** : texture libérée puis renvoyée au GPU par la scène 3D (second moteur React) et jamais relibérée, plus des étiquettes jamais libérées → libération différée et caches plafonnés (navigateur, prouvé par traçage).
11. **Recul visuel de la peinture** lors des resynchronisations → règle « le départ estimé ne peut que reculer » (navigateur, rejoué 3 fois).
12. **Tag masqué par le personnage** (perspective) et **fond noir du tag** (alpha ignoré) : revue visuelle.

## Ce qui ne peut PAS être testé ici (à vérifier chez toi)
- **Connexion réelle à TikTok** : tiktok.com et le service de signature Euler Stream sont bloqués depuis ce conteneur.
  Le format des messages est validé avec le vrai décodeur de la bibliothèque, mais pas la connexion elle-même.
  → Fais un live de test de 10 minutes avec un deuxième compte qui s'abonne.
- **Appels réels à Claude** : aucune clé dans le conteneur. Le contrat est validé avec un faux serveur qui suit le
  format de l'API. → Avec ta clé, la régie doit afficher « Graffeur : Claude ».
- **Fluidité sur ta machine** : ouvre la scène avec `?fps`.
- **Capture TikTok LIVE Studio / OBS** et **son dans OBS**.
