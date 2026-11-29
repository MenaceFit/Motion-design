# Live « La Grande Place » — mode d'emploi

**Le principe** : chaque personne qui **s'abonne pendant ton live** rejoint une file d'attente. Quand vient son tour,
le graffeur (un robot sur sa nacelle) **peint sa photo de profil** sur le grand mur, passe par passe, à la bombe,
en style pochoir. Il ajoute son pseudo en tag avec son numéro d'habitant, laisse le portrait quelques secondes,
puis **l'efface** et passe à la personne suivante. Les anciens abonnés écrivent **`!moi`** dans le chat pour entrer
dans la file. Ils peuvent ajouter un métier ou une couleur pour leur petit personnage : `!moi DJ violet`.

Rythme automatique : environ 10 s par personne, puis 7 s dès 4 personnes en attente, puis 4 s dès 11. La file ne
déborde jamais, même pendant un pic d'abonnements.

## 1. Installation (une seule fois, sur ton PC)
1. Installe [Node.js 20 ou plus récent](https://nodejs.org) et Git.
2. Puis :
   ```bash
   cd projects/ville-10000
   npm install
   npm run live:build
   ```
3. **Graffeur Claude** (recommandé) : crée une clé API sur console.anthropic.com et donne-la au serveur.
   - Windows (PowerShell) : `$env:ANTHROPIC_API_KEY="sk-ant-..."`
   - Mac : `export ANTHROPIC_API_KEY="sk-ant-..."`

   Avec la clé, Claude **vérifie que chaque photo peut être montrée en direct** (sinon il peint un monogramme
   avec les initiales). Il choisit aussi l'apparence du petit personnage. Sans clé, tout fonctionne quand même,
   mais sans vérification automatique des photos : garde le bouton **« Effacer maintenant »** de la régie sous la main.

## 2. Répétition (sans TikTok, faux abonnés de test avec de vraies photos d'exemple)
```bash
npm run live:sim
```
Ouvre http://localhost:8787/ pour la scène et http://localhost:8787/control pour la régie. Les faux abonnés sont
écrits dans `out/live-sim/`, **jamais** dans le vrai registre. Ajoute `?fps` à l'adresse de la scène pour afficher
les images par seconde : il faut **30 ou plus** sur ton PC.

## 3. Le jour du live
1. Lance ton live TikTok.
2. Puis : `npm run live -- --user TON_PSEUDO_TIKTOK` (sans le @).
3. La régie doit afficher « ● connecté ». Sinon, le serveur réessaie seul (5 s, 10 s, 20 s… jusqu'à 60 s).
4. **Capture de la scène** :
   - **OBS** : source « Navigateur », URL `http://localhost:8787/`, largeur 1080, hauteur 1920, coche
     « Contrôler l'audio via OBS ».
   - **TikTok LIVE Studio** : source « lien / navigateur » si ton logiciel la propose. Sinon, ouvre la scène dans
     Chrome et capture la fenêtre. Je n'ai pas pu vérifier les menus de LIVE Studio.
5. Garde la **régie** ouverte (deuxième écran, ou téléphone si tu lances avec `--host 0.0.0.0`). La régie n'a pas
   de mot de passe : n'utilise `--host 0.0.0.0` que sur ton réseau à la maison.

## 4. La régie
| Bouton | Effet |
|---|---|
| ⏸ Pause / ▶ Reprendre | fige le mur et la file (pour parler, faire une annonce) |
| ⏭ Passer | termine tout de suite la personne en cours |
| **🧽 Effacer maintenant** | **bouton panique** : efface immédiatement le portrait affiché (photo inappropriée) |
| Retirer | enlève quelqu'un (troll, pseudo déplacé) : il disparaît du mur, de la file et des vidéos |
| Ajouter à la main | mode secours si TikTok coupe le connecteur : tu tapes le pseudo, le live continue |

La régie affiche aussi l'état de chaque portrait (📷 photo / 🔤 monogramme, avec la raison : photo introuvable,
trop lente, avatar par défaut…) et la santé du serveur.

## 5. Ce qui est garanti (vérifié par les tests automatiques, voir `live/TESTS.md`)
- **Chaque abonné passe, une seule fois, dans l'ordre d'arrivée**, même pour 1 000 abonnés d'affilée.
- **Aucun abonné perdu si le PC plante** : un journal est écrit avant tout. Au redémarrage, la file reprend
  là où elle s'était arrêtée.
- **Les photos ne sont jamais écrites sur le disque** : elles restent en mémoire le temps du portrait, puis sont effacées.
- Une photo en panne (introuvable, lente, énorme, corrompue) donne un monogramme, et le live ne s'arrête jamais.
- Si l'écran perd le serveur, il l'affiche, se reconnecte seul et reprend.

## 6. Après le live
Les nouveaux habitants sont dans `data/residents.json`, avec leur apparence. La vidéo récap se lance comme
d'habitude : `npm run episode -- --numero N`. Ensuite, commite `data/residents.json`.

## 7. Dépannage
| Problème | Solution |
|---|---|
| « connexion impossible » | Vérifie que tu es bien en live et que le pseudo est le bon. Mets à jour : `npm install tiktok-live-connector@latest`. |
| « signature » / « rate limit » | Le connecteur passe par le service de signature Euler Stream. Crée une clé sur eulerstream.com (vérifie leurs conditions) et ajoute `--sign-key TA_CLE`. |
| Plus aucun événement | TikTok a peut-être changé son protocole. Passe en mode secours (ajout manuel), puis mets à jour la bibliothèque après le live. |
| « Graffeur : local » alors que tu as une clé | La variable `ANTHROPIC_API_KEY` doit être définie dans **le même terminal** que `npm run live`. |
| Moins de 30 img/s (`?fps`) | Active l'accélération matérielle de la source navigateur dans OBS, ferme les autres onglets lourds. |
| Vérifier que tout marche après une mise à jour | `npm test` (environ 3 min), `npm run test:complet` (avec endurance et navigateur, environ 15 min). |

## 8. Règles (portée TikTok et confiance)
- **Tout abonné du live est peint**, sans tirage au sort : la promesse affichée est toujours tenue.
- **Les cadeaux ne donnent jamais de priorité** dans la file. Ils déclenchent seulement des feux d'artifice, et
  les likes des cœurs.
- **Les photos de profil sont publiques sur TikTok**, mais on les montre en direct : vérification par Claude si la
  clé est présente, bouton panique sinon. Aucune photo n'est conservée.
- **Le connecteur TikTok n'est pas officiel** : il peut casser du jour au lendemain. Garde toujours la régie sous la main.
