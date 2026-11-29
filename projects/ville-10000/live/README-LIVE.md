# Live « La Grande Place » — mode d'emploi

**Le principe** : chaque personne qui **s'abonne pendant ton live** rejoint une file d'attente. Quand vient son tour,
le graffeur (un robot sur sa nacelle) **peint sa photo de profil** dans un médaillon rond sur le grand mur, **en étapes** :
croquis à l'encre, puis aplats noir et blanc, puis **couleurs vives** à la bombe, puis un liseré blanc et un halo néon.
Il ajoute son pseudo en tag avec son numéro d'habitant (« TROP STYLÉ ! »), puis le portrait **s'envole et s'accroche
sur la corde en haut de l'écran**, avec les 10 derniers peints, et le robot passe à la personne suivante. Les anciens abonnés écrivent **`!moi`** dans le chat pour entrer
dans la file. Ils peuvent ajouter un métier ou une couleur pour leur petit personnage : `!moi DJ violet`.

À l'écran, sous le compteur d'habitants, une barre **« objectif du live »** compte les abonnés gagnés pendant ce
live. Quand l'objectif est atteint : feu d'artifice, bandeau « OBJECTIF ATTEINT ! », puis l'objectif monte d'un palier.

Quand personne n'attend, le robot peint en boucle une **invitation** (« TON PORTRAIT ICI ? » + « ABONNE-TOI ! »), puis
l'efface : un nouveau spectateur comprend le principe en quelques secondes. Ce n'est pas un habitant (rien n'est
enregistré) et un vrai abonné passe aussitôt devant.

Rythme automatique : environ 10 s par personne, puis 7 s dès 4 personnes en attente, puis 4 s dès 11. La file ne
déborde jamais, même pendant un pic d'abonnements.

## 1. Installation (une seule fois)
1. Installe **Node.js LTS** (version 22 conseillée, 20.10 minimum) : https://nodejs.org/fr/download
2. Dézippe le dossier dans « Documents » (pas dans « Program Files », ni dans un dossier OneDrive/Dropbox).
3. **Double-clique** sur le lanceur : `LANCER-LE-LIVE.bat` (Windows), `LANCER-LE-LIVE.command` (Mac),
   `./lancer-le-live.sh` (Linux). Au premier lancement, il vérifie la place sur le disque puis installe les modules du
   live : **~110 Mo, tout dans ce dossier** (rien sur C: si le dossier est sur un autre disque) ; garde **250 Mo libres**.
   Si le disque se remplit pendant l'installation, le lanceur s'arrête, nettoie et explique quoi faire.
   - Windows « a protégé votre ordinateur » : « Informations complémentaires » → « Exécuter quand même ».
   - Mac « développeur non identifié » : clic droit sur le fichier → « Ouvrir » → « Ouvrir ».
4. Le lanceur affiche un menu : **1** répétition, **2** live TikTok, **3** vérifier ma machine, **4** quitter.

En ligne de commande : `npm ci --omit=dev` (le live seul, ~110 Mo), puis `npm run lancer` (menu), `npm run live:sim`,
`npm run live`, `npm run live:check`. Pour les vidéos d'épisodes, la reconstruction de la scène et les tests navigateur :
`npm ci` (installation complète, ~500 Mo).

## 2. Réglages : `live/reglages.json` et `live/cles.txt`
Créés au premier lancement. Ouvre-les avec le Bloc-notes (Windows) ou TextEdit (Mac).

| Réglage | Par défaut | Rôle |
|---|---|---|
| `tiktok` | `""` | ton pseudo TikTok, sans @ (le lanceur le demande et l'enregistre au premier live) |
| `objectif` | `20` | objectif d'abonnés pendant le live, affiché et célébré à l'écran |
| `palier` | (absent) | de combien l'objectif monte une fois atteint ; absent = de la valeur de départ (20 → 40 → 60) |
| `rythme` | `"auto"` | `auto`, `normal`, `soutenu` ou `rush` |
| `port` | `8787` | à changer seulement si le lanceur dit qu'il est occupé |
| `silenceMinutes` | `3` | sans aucun message de TikTok pendant ce temps, reconnexion automatique |
| `ouvrirNavigateur` | `true` | ouvre la régie (et la scène en répétition) au démarrage |

**`live/cles.txt`** (reste sur ton ordinateur, ne l'envoie à personne) :
```
ANTHROPIC_API_KEY=sk-ant-…     ← ta clé Claude (console.anthropic.com, rubrique « API Keys »)
EULER_API_KEY=                 ← facultatif, voir Dépannage
```
Avec la clé, Claude **vérifie que chaque photo peut être montrée en direct** (sinon il peint un monogramme avec les
initiales) et choisit l'apparence du petit personnage. Sans clé, tout fonctionne quand même, mais sans vérification
automatique des photos : garde le bouton **« Effacer maintenant »** de la régie sous la main. Le fichier est lu même
s'il a été enregistré en `cles.txt.txt` (extensions masquées de Windows), avec ou sans guillemets.

## 3. Répétition (sans TikTok)
Lanceur, choix **1**. De faux abonnés de test arrivent avec de vraies photos d'exemple. Ils sont écrits dans
`out/live-sim/`, **jamais** dans la vraie ville, et chaque répétition repart d'une place vide.
Dans la régie, regarde **« Écran : … img/s »** : il faut **30 ou plus** (25 si OBS est réglé en 25 img/s). En dessous
de 20 img/s, la scène baisse d'elle-même sa qualité (haute → moyenne → basse : moins d'ombres, image un peu moins fine) et l'indique à la régie.
Pour forcer une qualité : ajoute `?qualite=haute` (ou `moyenne`, `basse`) à l'adresse de la scène.

## 4. Le jour du live
1. Lance ton live TikTok.
2. Lanceur, choix **2**. La régie s'ouvre et doit afficher « ● connecté ». Sinon, le serveur réessaie seul (5 s, 10 s,
   20 s… jusqu'à 60 s). Si TikTok fige la connexion sans prévenir (plus aucun message pendant 3 min), le serveur
   relance la connexion tout seul et l'écrit dans le journal.
3. **Capture de la scène** : voir la section suivante.
4. Garde la **régie** ouverte (deuxième écran). Si le serveur plante, le lanceur le redémarre en 2 s et la file
   reprend où elle en était (rien n'est perdu).
5. Pour arrêter : **Ctrl+C** dans la fenêtre noire. Un **bilan** du live (abonnés gagnés, portraits peints, objectifs
   atteints, pic de spectateurs ; des nombres seulement) est écrit dans `out/lives/`.

## 4 bis. Mettre la scène dans ton live (cadre 9:16) — et garder la QUALITÉ

**Pourquoi l'image perd en qualité** : une capture de fenêtre récupère la scène **à la taille où elle est affichée**.
Sur un écran 1920×1080, une fenêtre verticale fait au mieux ~600×1080 pixels : TikTok l'agrandit ensuite en 1080×1920,
d'où le flou. La régie l'affiche : « Écran : … 607×1080 ⚠ capture floue ». Ensuite TikTok compresse encore la vidéo,
et un enregistrement d'écran du téléphone la compresse une 3ᵉ fois.

**Les solutions, de la meilleure à la plus simple** :
1. **OBS (gratuit) + source Navigateur** : OBS dessine la scène en **1080×1920 natif**, sans fenêtre, sans perte.
   Paramètres OBS → Vidéo : résolution de base **et** de sortie **1080×1920**, 30 img/s. Source « Navigateur »
   `http://localhost:8787/`, 1080 × 1920. Puis :
   - si TikTok t'a donné une **clé de diffusion** (Server URL + Stream Key) : OBS → Paramètres → Stream → Service
     personnalisé, colle-les, débit vidéo **6 000 kb/s** environ : c'est la meilleure qualité possible ;
   - sinon : bouton **« Démarrer la caméra virtuelle »** d'OBS, et dans TikTok LIVE Studio une source **caméra** → « OBS
     Virtual Camera » (le son passe par le son de l'ordinateur).
2. **Un écran tourné en portrait** (Windows : Paramètres → Affichage → Orientation : Portrait) : la fenêtre de capture en
   plein écran (**F**) fait alors 1080×1920 pixels réels.
3. **La fenêtre de capture** sur un écran normal : pratique, mais ~600×1080 : moins net.

Dans LIVE Studio, règle aussi la qualité de diffusion au maximum proposé (1080p, débit le plus haut). Pour juger la
qualité, regarde le live sur un autre appareil plutôt qu'un enregistrement d'écran du téléphone (qui recompresse).
La scène est toujours un cadre **vertical 9:16** (1080 × 1920). Dans une fenêtre d'une autre forme, elle est réduite et
**centrée**, avec des bandes noires autour : ne capture que la zone centrale.

**La fenêtre de capture** (le plus simple) : au démarrage, le lanceur ouvre une fenêtre **« La Grande Place — live »**
sans onglets ni barre d'adresse, qui se règle seule au plus grand format 9:16 de ton écran (Chrome ou Edge, avec un profil
à part : n'interfère pas avec ton navigateur). Le son y démarre sans clic, et elle continue d'être dessinée même cachée
derrière une autre fenêtre. Si tu l'as fermée : bouton **« 🎬 Fenêtre de capture 9:16 »** de la régie.
Touches dans la scène : **F** plein écran, **R** recadrer la fenêtre en 9:16. Le curseur disparaît tout seul.

- **TikTok LIVE Studio** : mets ta scène LIVE Studio en **portrait**, puis **Ajouter une source → Capture de fenêtre →
  « La Grande Place — live »**, et étire la source sur toute la hauteur. N'utilise pas la source « Lien » : d'après la
  documentation d'un autre logiciel, LIVE Studio n'accepte que des adresses `https://`, et la scène est en `http://localhost`.
  Capture noire ? Essaie une autre méthode de capture si LIVE Studio en propose, ou passe par OBS ci-dessous.
- **OBS** : source **« Navigateur »**, URL `http://localhost:8787/`, largeur 1080, hauteur 1920 : qualité maximale, sans
  fenêtre à garder ouverte. Pour l'envoyer dans LIVE Studio : **« Démarrer la caméra virtuelle »** dans OBS (canevas
  1080 × 1920), puis dans LIVE Studio une source caméra **« OBS Virtual Camera »** (le son passe alors par le son de l'ordinateur).
- **Enregistrement d'écran** (pour une vidéo) : enregistre la fenêtre de capture, ou passe en plein écran (**F**) et ne
  garde que la bande centrale.

Je n'ai pas pu ouvrir LIVE Studio ici : les noms de menus viennent de son aide en ligne. La fenêtre de capture elle-même
est testée (vraie fenêtre Chrome, format 9:16, son actif sans clic).

## 5. La régie (http://localhost:8787/control)
| Élément | Effet |
|---|---|
| ⏸ Pause / ▶ Reprendre | fige le mur et la file (pour parler, faire une annonce) |
| ⏭ Passer | termine tout de suite la personne en cours |
| **🧽 Effacer maintenant** | **bouton panique** : efface immédiatement le portrait affiché (photo inappropriée) |
| Retirer | enlève quelqu'un (troll, pseudo déplacé) : il disparaît du mur, de la file et des vidéos |
| Ajouter à la main | mode secours si TikTok coupe le connecteur : tu tapes le pseudo, le live continue |
| Objectif du live −5 / +5 | ajuste l'objectif en direct (jamais en dessous du nombre déjà atteint) |
| 🎬 Fenêtre de capture 9:16 | rouvre la scène dans une fenêtre verticale, prête à capturer |
| Écran : … 1080×1920 / ⚠ capture floue | taille réelle de la scène capturée : en dessous de ~1000 px de large, l'image sera agrandie (voir 4 bis) |
| 👀 spectateurs · Écran : N img/s | nombre de spectateurs annoncé par TikTok ; fluidité réelle de chaque scène ouverte |

La régie affiche aussi l'état de chaque portrait (📷 photo / 🔤 monogramme, avec la raison : photo introuvable,
trop lente, avatar par défaut…), le journal et la santé du serveur.

## 6. Ce qui est garanti (vérifié par les tests automatiques, voir `live/TESTS.md`)
- **Chaque abonné passe, une seule fois, dans l'ordre d'arrivée**, même pour 1 000 abonnés d'affilée.
- **Aucun abonné perdu si le PC plante** : un journal est écrit avant tout. Au redémarrage, la file reprend.
  Sous Windows, si un antivirus ou OneDrive verrouille le registre, le serveur réessaie, puis copie ; au pire le
  journal est gardé et rejoué.
- **Les photos ne sont jamais écrites sur le disque** : elles restent en mémoire le temps du portrait ; les 10 de la
  corde restent en mémoire tant qu'ils sont affichés. Un portrait effacé par le bouton panique n'est **jamais** accroché.
- Une photo en panne (introuvable, lente, énorme, corrompue) donne un monogramme, et le live ne s'arrête jamais.
- Si l'écran perd le serveur, il l'affiche, se reconnecte seul et reprend.
- Le zip s'installe et passe tous ses tests sur une machine neuve (Node 22 et Node 20), même dans un dossier dont
  le nom contient des espaces et des accents.

## 7. Après le live
Les nouveaux habitants sont dans `data/residents.json`, avec leur apparence. La vidéo récap se lance comme
d'habitude : `npm run episode -- --numero N` (Mac/Linux, voir `README.md`). Garde une copie de `data/residents.json`.

## 8. Dépannage
| Problème | Solution |
|---|---|
| La scène est toute petite dans un coin | Version d'avant le 2026-11-29 (bug de mise à l'échelle) : prends le dernier zip. |
| Capture noire dans LIVE Studio | Garde la fenêtre de capture ouverte (pas réduite) ; essaie une autre méthode de capture, ou OBS + caméra virtuelle (section 4 bis). |
| `ENOSPC` / « disque plein » à l'installation | Libère de la place (Corbeille, anciens zips et dossiers en double « (1) ») ou dézippe le dossier sur un disque qui a de la place, puis relance. Il faut ~250 Mo libres. |
| Quelque chose ne va pas | Lanceur, choix **3** (ou `npm run live:check`) : il dit quoi et comment corriger. |
| « Le port 8787 est déjà utilisé » | Un live tourne déjà dans une autre fenêtre : ferme-la. Sinon mets `"port": 8788` dans `live/reglages.json`. |
| « connexion impossible » | Vérifie que tu es bien en live et que le pseudo est le bon. Mets à jour : `npm install tiktok-live-connector@latest`. |
| « signature » / « rate limit » | Le connecteur passe par le service de signature Euler Stream. Crée une clé sur eulerstream.com (vérifie leurs conditions) et mets-la dans `live/cles.txt` (`EULER_API_KEY=`). |
| Plus aucun événement | Le serveur relance seul la connexion. Si ça persiste, TikTok a changé son protocole : ajout manuel depuis la régie, puis mise à jour de la bibliothèque après le live. |
| « Graffeur : local » alors que tu as une clé | Vérifie `live/cles.txt` (la ligne commence par `ANTHROPIC_API_KEY=sk-ant-`) ; le choix 3 du lanceur teste la clé. |
| « Modules installés pour un autre ordinateur » | Supprime le dossier `node_modules` et relance le lanceur. Ne copie jamais `node_modules` d'un PC à l'autre. |
| Moins de 30 img/s | Dans OBS : Paramètres → Avancé → accélération matérielle de la source navigateur ; ferme les onglets lourds. La scène baisse sa qualité seule. |
| Vérifier que tout marche après une mise à jour | `npm test` (~2 min, marche aussi avec l'installation légère) ; `npm ci` puis `npm run test:complet` (endurance et navigateur, ~10 min ; `npx playwright install chromium` la première fois). |

## 9. Règles (portée TikTok et confiance)
- **Tout abonné du live est peint**, sans tirage au sort : la promesse affichée est toujours tenue.
- **Les cadeaux ne donnent jamais de priorité** dans la file. Ils déclenchent seulement des feux d'artifice, et
  les likes des cœurs. L'objectif du live compte les abonnements, jamais les cadeaux.
- **Les photos de profil sont publiques sur TikTok**, mais on les montre en direct : vérification par Claude si la
  clé est présente, bouton panique sinon. Aucune photo n'est conservée.
- **Le connecteur TikTok n'est pas officiel** : il peut casser du jour au lendemain. Garde toujours la régie sous la main.
