# Live « La Grande Place » — mode d'emploi

Chaque personne qui **s'abonne pendant ton live** entre dans la file d'attente. Le graffeur (un robot) peint son
personnage d'après sa photo de profil, puis le personnage rejoint la place. Le compteur avance vers 10 000. Les
anciens abonnés écrivent **`!moi`** dans le chat pour entrer dans la file (on peut ajouter un métier ou une
couleur : `!moi DJ violet`).

## 1. Installation (une seule fois, sur ton PC)
1. Installe [Node.js 20 ou plus récent](https://nodejs.org) et Git.
2. Récupère le dépôt, puis :
   ```bash
   cd projects/ville-10000
   npm install
   npm run live:build
   ```
3. **Graffeur Claude** (recommandé) : crée une clé API sur console.anthropic.com et donne-la au serveur.
   - Windows (PowerShell) : `$env:ANTHROPIC_API_KEY="sk-ant-..."`
   - Mac : `export ANTHROPIC_API_KEY="sk-ant-..."`

   Sans clé, le graffeur passe en mode local : il prend les couleurs de la photo et choisit le reste au hasard
   à partir du pseudo. Ça marche, mais c'est moins fidèle. Coût estimé avec Claude : moins d'un centime par
   personne (estimation, pas encore mesurée).

## 2. Répétition générale (sans TikTok, faux abonnés de test)
```bash
npm run live:sim
```
Ouvre http://localhost:8787/ pour la scène et http://localhost:8787/control pour la régie. Les faux abonnés
sont écrits dans `out/live-sim/` et **jamais** dans le vrai registre. Vérifie aussi que le son marche : dans un
navigateur classique, il faut cliquer une fois sur la scène.

## 3. Le jour du live
1. Lance ton live TikTok.
2. Puis : `npm run live -- --user TON_PSEUDO_TIKTOK` (sans le @).
3. La régie doit afficher « ● connecté ». Sinon, le serveur réessaie tout seul (5 s, 10 s, 20 s…).
4. **Capture de la scène** :
   - **OBS** : source « Navigateur », URL `http://localhost:8787/`, largeur 1080, hauteur 1920, coche
     « Contrôler l'audio via OBS ». Le son démarre automatiquement.
   - **TikTok LIVE Studio** : ajoute la page comme source « lien / navigateur » si ton logiciel le propose.
     Sinon, ouvre `http://localhost:8787/` dans Chrome et utilise une source « capture de fenêtre ».
     (Je n'ai pas pu vérifier les menus exacts de LIVE Studio.)
5. Garde la **régie** ouverte sur un deuxième écran ou un téléphone du même réseau. Pour le téléphone, il faut
   lancer le serveur avec `--host 0.0.0.0`. Attention : la régie n'a pas de mot de passe, ne fais ça que chez toi.

## 4. La régie pendant le live
| Bouton | Effet |
|---|---|
| Pause / Reprendre | gèle la file (pour parler, faire une annonce) |
| Passer | termine tout de suite la peinture en cours |
| Retirer | enlève quelqu'un de la file ou du mur (pseudo déplacé, troll). Il est marqué `banni` dans le registre et n'apparaîtra dans aucune vidéo. |
| Ajouter à la main | **mode secours** si TikTok coupe le connecteur : tu tapes le pseudo et le live continue |

## 5. Après le live
Les nouveaux habitants sont dans `data/residents.json`, avec leur apparence peinte. La vidéo récap se fait
avec la commande habituelle : `npm run episode -- --numero N`. Les habitants du live y apparaissent
exactement comme sur la place. Ensuite, commite `data/residents.json`.

## 6. Dépannage
| Problème | Solution |
|---|---|
| « connexion impossible » | Vérifie que tu es bien en live et que le pseudo est le bon. Mets à jour la bibliothèque : `npm install tiktok-live-connector@latest`. |
| « signature » / « rate limit » | Le connecteur passe par le service de signature Euler Stream. Crée une clé sur eulerstream.com (vérifie leurs conditions) et ajoute `--sign-key TA_CLE`. |
| Plus aucun événement | TikTok a peut-être changé son protocole. Passe en mode secours (ajout manuel) et mets à jour la bibliothèque après le live. |
| « Graffeur : local » alors que tu as une clé | La variable `ANTHROPIC_API_KEY` doit être définie dans **le même terminal** que `npm run live`. |
| Scène noire dans OBS | Active l'accélération matérielle de la source navigateur dans OBS, ou relance `npm run live:build`. |
| Le cadrage ne convient pas | Teste `http://localhost:8787/?cam=20,1.2,-2.5,14` (distance, hauteur, profondeur, élévation). |

## 7. Règles (à respecter pour ne pas perdre la portée ni la confiance)
- **Tout abonné du live est peint**, sans tirage au sort. La promesse affichée doit toujours être tenue.
- **Les cadeaux ne donnent jamais de priorité** dans la file. Ils déclenchent seulement des feux d'artifice,
  et les likes des cœurs.
- **La photo de profil n'est jamais affichée ni enregistrée.** Seule l'apparence peinte est gardée. Le
  graffeur ne déduit rien sur l'âge, l'origine ou le genre, et une photo inappropriée donne un personnage
  par défaut.
- **Le connecteur TikTok n'est pas officiel.** Il peut casser du jour au lendemain, donc garde toujours la
  régie sous la main.
