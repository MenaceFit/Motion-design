# Live « Le peintre de Londres » — mode d'emploi

**Mise en page (01/12, recalée sur la capture d'un live de référence, mesurée en coordonnées vidéo 1080 × 1920 ;
nos propres décor, personnage et textes)** : panneaux à droite, **à taille réelle** (plus aucune réduction : textes nets),
aux mêmes tailles que la référence : néon **« ⭐ ABONNE-TOI ⭐ »** (titre 60 px, ampoules en chenillard, objectif
d'abonnés), **file d'attente** « FILE D'ATTENTE (n) · 🎨 n aujourd'hui » en **2 rangées de 7 grandes photos (86 px)**
numérotées (badge doré pour le n°1, étoile sur la rangée qui passe bientôt, « +N » au-delà de 14, le nouvel arrivé
grossit puis prend sa place), pied « Un commentaire = ta place dans la file » ; enseigne **« COMMENTE — même une
lettre → je peins ton portrait »** (58 px ; « ÉCRIS « MOI » » si `declencheur` vaut `"moi"`) ; **grande toile : 488 px peints** (avant ~405) dans un cadre crème façon polaroïd, le pseudo écrit à la main
dans la bande du bas, plaque « Portrait n° » sous la tablette du chevalet. Colonne de gauche : Big Ben, barre de likes,
les 3 derniers arrivés (photo + pseudo), compteur de l'album et la bulle du gentleman. Ruban « pseudo s'abonne » sur le
panneau ABONNE-TOI.

**Version finale (refonte)** :
- **Le Gentleman de Londres** : haut-de-forme, monocle à chaînette dorée, moustache en guidon, redingote, gilet bordeaux
  à boutons d'or, guêtres, gants blancs, **pinceau laqué noir à viroles dorées**. Il **marche vraiment** (jambes
  articulées, pas calés sur la distance, pieds qui ne glissent pas), fait les cent pas quand il attend, fait un
  moulinet de pinceau avant de peindre, recule pour admirer, **soulève son chapeau** pour saluer. Pendant qu'il peint :
  **traînée de peinture et paillettes dorées** derrière le pinceau, main qui tapote, poignet qui tourne. Mouvement lissé
  par des ressorts (test automatique : aucun saut du pinceau).
- **Trois scènes** : Londres la nuit → coucher de soleil sur Tower Bridge → Londres sous la neige (sapin, neige qui
  tombe). **À chaque objectif de likes**, rideau de théâtre en velours rouge, « NOUVELLE SCÈNE », feu d'artifice, et
  la musique change. La barre de likes annonce la prochaine scène.
- **« rejoint la file »** : un **portrait encadré d'or** descend au bout d'un cordon, se balance, montre la photo
  (peinte dès qu'elle est prête), le pseudo, un ruban de velours et un **sceau de cire « n° »**, puis s'envole vers sa
  place dans la file.
- **Sons originaux** (`tools/sfx_atelier.py`, libres de droits) : pinceau sur la toile, tapotements, pas sur les pavés,
  harpe, cadre en bois, rideau, reflet du monocle, applaudissements. **Musique de fond** (`tools/musique_atelier.py`) :
  une valse feutrée originale par scène (célesta, harpe, pizzicati, cordes ; clarinette au coucher de soleil ;
  grelots et glockenspiel sous la neige), boucle continue, volume discret (−18 LUFS, baissée encore pendant que le
  gentleman parle). Analysés par mesure (tonalité, tempo, loudness, raccord de boucle) : je ne peux pas les écouter.
- Plus clair : les messages d'appel tournent dans le pied du panneau de la file (plus rien ne cache le personnage) ;
  la bulle du gentleman est au-dessus de sa tête.

**Le principe** : les spectateurs écrivent **« moi »** (ou « me ») dans le chat, et les **nouveaux abonnés** du live
entrent aussi dans la file d'attente. Quand vient son tour, le peintre (devant Big Ben) **peint sa photo de profil** sur
la toile du chevalet, **en étapes** : croquis à l'encre, aplats noir et blanc, **couleurs vives**, puis un liseré blanc
et un halo néon. Il l'admire (« Magnifique ! »), le portrait **s'envole dans un cadre doré de la galerie**, et il passe
au suivant. Pour choisir l'apparence de son petit personnage : `moi DJ violet`.

**Nouveau (référence ref11)** : la photo **entière** est repeinte **coup de pinceau par coup de pinceau** (grosses touches,
puis de plus en plus fines, rendu « peinture à l'huile »), le peintre **écrit le pseudo à la main** sous le tableau, la
plaque indique **« Portrait n°N »**, un **cadre doré** apparaît à la fin. À gauche : bandeau **« pseudo rejoint la file ·
n°X »** qui va se ranger dans la file. « moi » est reconnu **n'importe où dans le message** et sous toutes ses
formes : « moi », « Moi stp », « Moi, s'il te plaît », « mi », « me », « moaaa »…

À l'écran (tout est animé) :
- **Big Ben donne l'heure réelle**, la grande roue tourne, bus et taxi passent sur le pont, la Tamise scintille,
  étoiles, nuages, oiseaux, guirlande lumineuse ;
- **l'enseigne** « ÉCRIS « MOI » et je peins ton portrait » (lettres qui ondulent et brillent) ;
- **la barre de likes** : « LIKES : 37 % → FEU D'ARTIFICE SUR LONDRES ! ». Objectif atteint : feu d'artifice,
  cloche de Big Ben, bandeau « MERCI POUR LES LIKES ! », puis l'objectif suivant ;
- **la file d'attente** avec les médaillons des personnes (numérotés), l'objectif d'abonnés du live (🎯) et le nombre
  de portraits peints ;
- **la galerie** des 4 derniers portraits, la **plaque** du nom sous la toile, les **bulles** du peintre ;
- **la voix du peintre** (43 répliques ElevenLabs, dossier `voix/peintre/`) : une phrase à chaque action — début
  d'un portrait (1 fois sur 2), passage aux couleurs (1 fois sur 3), fin (7 fois sur 10), invitation
  quand c'est calme (toutes les 14 s s'il ne se passe rien), merci pour un cadeau, feu d'artifice, objectif atteint,
  « il y a du monde ». Tirage au hasard sans répéter la même deux fois de suite ; la **bulle affiche exactement ce qu'il
  dit**, sa **bouche bouge au rythme de la voix** et la musique baisse pendant qu'il parle ;
- **chaque commentaire** fait monter une petite bulle « 💬 pseudo ✎ » et le peintre hoche la tête (le pseudo seulement,
  jamais le texte du commentaire : rien d'insultant ne peut s'afficher) ;
- **l'album du live** : le compteur « 📚 N croquis » au-dessus de la galerie, et l'album complet (tous les croquis de ce
  live avec les pseudos) qui s'affiche tout seul quand c'est calme (toutes les ~3 min) ou depuis la régie. Sur ton
  ordinateur, la page **http://localhost:8787/album** les montre tous (clic droit → enregistrer pour en garder un).
  Les croquis restent **en mémoire** pendant le live et ne sont jamais écrits sur le disque ;
- **engagement (classement du live)** — tout en restant dans les règles TikTok (rien n'est promis en échange d'un
  abonnement, d'un like, d'un partage ou d'un cadeau : on invite et on remercie) :
  - **vote du chat** toutes les 5 min (`"voteMinutes"`, 0 = seulement depuis la régie) : « écris VERT ou ROUGE »,
    barres en direct pendant 45 s, la couleur gagnante habille l'atelier (cadre et lumière de la toile). Fait écrire
    beaucoup de commentaires, un signal fort pour TikTok ;
  - **partage** : colombes qui traversent le ciel + « MERCI pseudo POUR LE PARTAGE ! » + compteur 🔁 ;
  - **nouvel abonné** : petite étiquette « ❤️ pseudo rejoint l'atelier » et un merci du peintre ;
  - **« moi »** : « 🎨 pseudo : 3e · ~30 s » — chacun voit sa place et son attente, donc reste regarder (temps de visionnage) ;
  - **record de spectateurs** du live : grand « 👀 RECORD ! », cloche et feu d'artifice ;
  - **bandeau d'appels** en rotation : écrire « moi », s'abonner pour ne rater aucun live, partager à un ami, vote à venir ;
  - 14 nouvelles répliques (partage, abonné, vote, résultat, record, place) : affichées dans la bulle tant que tu n'as
    pas généré leur audio (texte à coller en bas de `voix/peintre/SCRIPT-ELEVENLABS.md`) ;
- **likes** : feu d'artifice à **chaque** palier (500, 1 000, 1 500… avec `"objectifLikes": 500`) ;
- quand personne n'attend, le peintre peint une **invitation** (« TON PORTRAIT ICI ? »), sans jamais créer de faux
  habitant, et un vrai spectateur passe aussitôt devant.

Rythme automatique : ~10 s par personne, 7 s dès 4 personnes en attente, 4 s dès 11.
Ancien décor : la Grande Place en 3D avec le robot graffeur, en ajoutant `?decor=ville` à l'adresse de la scène.

## 1. Installation (une seule fois)
1. Installe **Node.js LTS** (version 22 conseillée, 20.10 minimum) : https://nodejs.org/fr/download
2. Dézippe le dossier dans « Documents » (pas dans « Program Files », ni dans un dossier OneDrive/Dropbox).
3. **Double-clique** sur le lanceur : `LANCER-LE-LIVE.bat` (Windows), `LANCER-LE-LIVE.command` (Mac),
   `./lancer-le-live.sh` (Linux). Au premier lancement, il vérifie la place sur le disque puis installe les modules du
   live : **~110 Mo, tout dans ce dossier** ; garde **250 Mo libres**. Disque plein : il s'arrête, nettoie et explique.
   - Windows « a protégé votre ordinateur » : « Informations complémentaires » → « Exécuter quand même ».
   - Mac « développeur non identifié » : clic droit sur le fichier → « Ouvrir » → « Ouvrir ».
4. Menu : **1** répétition · **2** live TikTok · **3** live TikTok **+ lien https pour LIVE Studio** · **4** vérifier
   ma machine · **5** quitter.

En ligne de commande : `npm ci --omit=dev` (le live seul), puis `npm run lancer`, `npm run live:sim`, `npm run live`,
`npm run live:check`. Vidéos d'épisodes, reconstruction de la scène, tests navigateur : `npm ci` (complet, ~500 Mo).

## Autre jeu, à part : « La Tour des 10 000 » 🧱
Lancement : **menu du lanceur, choix 6 (répétition), 7 (live + lien https) ou 8 (live)**, ou double-clic sur
**LANCER-LA-TOUR** (même installation, menu 1 à 5 de la tour). Le lien pour LIVE Studio fonctionne pareil (1080 × 1920).
- **Chaque spectateur qui écrit « moi »** (ou « moi stp », « mi »…) pose **sa brique avec son nom** : elle pend à la
  grue au sommet, tombe, se pose avec un petit choc et de la poussière. Une brique par personne et par live.
- **Chaque nouvel abonné** pose une **brique dorée** (ou sa brique devient dorée s'il en avait déjà une) : bandeau
  « ❤️ MERCI pseudo ! », feu d'artifice. C'est un merci visible : tout le monde peut jouer sans s'abonner.
- **Les likes font avancer la grue** : tous les 300 likes, un étage bonus collectif. Beaucoup de likes : la tour se balance.
- **Objectif d'abonnés du live** (comme l'objectif natif de TikTok) : atteint → **toit doré** et feu d'artifice.
- **Repères de hauteur** (3 m par brique) : Tower Bridge, Big Ben, le London Eye, The Shard, la tour Eiffel… jusqu'à
  **10 000 briques = la stratosphère**. À chaque repère franchi : grand bandeau et feu d'artifice.
- **La tour est gardée d'un live à l'autre** (`data/tour.json`) : les gens reviennent voir leur brique et la tour
  monter — c'est ce qui donne envie de s'abonner (« abonne-toi pour voir la tour grandir à chaque live »).
- Quand c'est calme : **visite de la tour** (la caméra descend jusqu'au pied et remonte).
- Régie : « Ajouter à la main » pose une brique ; le journal affiche chaque brique ; la répétition n'écrit jamais
  dans la vraie tour (`out/live-sim/tour.json`).

## Entre deux portraits (version du 30/11)
Le mini-jeu « Devine le dessin » et le croquis d'attente ont été **retirés**. Quand la file est vide, la toile reste
prête (« TON PORTRAIT ICI ? commente, même une lettre 👇 ») et le gentleman **enchaîne des gestes** (toutes les 6 s) :
il fait les cent pas, **salue le public**, **montre la toile**, **soulève son chapeau**, **lisse sa moustache**. Un vrai
spectateur qui écrit « moi » passe aussitôt. Si ton ancien `reglages.json` contient `jeu` ou `devineToutesLes`, ces
lignes sont simplement ignorées (avertissement au lancement).

**Bulles de BD** : chaque parole du gentleman (réplique enregistrée ou phrase écrite) s'affiche dans une bulle posée
dans la colonne de gauche, **juste au-dessus de son chapeau** (elle ne cache jamais le tableau), avec une **queue qui
descend à gauche du chapeau jusqu'à sa joue** et le suit (marche, saut, penché). Le texte s'écrit
vite (au plus tard au tiers de la réplique) : on lit pendant qu'il parle. Quand il parle au public, il **regarde la caméra**.

**Peinture (version du 01/12 — plus rapide)** : un portrait se peint en **1,5 s**, un spectateur passe **toutes les
3,2 s** (2,55 s puis 2 s quand la file s'allonge), le gentleman reste au chevalet. Sa main vise le point du trajet où
sera le pinceau un instant plus tard (le trajet est connu d'avance) : le pinceau colle à la peinture même à cette
vitesse (écart médian ~32 px, aucun à-coup). **Cadre animé** : moulure dorée à perles et rosaces, un reflet de lumière
en fait le tour en permanence, un liseré lumineux le parcourt au rythme de la peinture, petit rebond à chaque nouveau
portrait, rosaces qui s'illuminent et étincelles qui jaillissent des coins quand le portrait est fini. Grosses touches lisibles en moins d'une
seconde, touches de plus en plus fines, puis le **glacis** : le pinceau repasse et révèle la vraie photo (envoyée en
640 px au lieu de 384) là où il passe : le tableau fini est **net et ressemble à la personne**, avec la texture des
touches encore visible. Pendant la signature, un **reflet de vernis** balaie le tableau. Planche des étapes :
`node scripts/etapes-peinture.mjs <dossier> [photo]`.

**Cadrage (01/12)** : les panneaux sont à taille réelle (1 px de la scène = 1 px de la vidéo). Seuls la toile, le
chevalet et le gentleman sont dessinés à l'échelle 0,85 (gentleman de ~810 px de haut, comme la référence). Tout tient
entre 22 et 1 030 px de large (marges des téléphones allongés) et sous l'en-tête de TikTok (180 px). Comme sur la
référence, le bas du gentleman passe sous les commentaires. Pour vérifier : ouvre la scène avec `?zones` (zones de
l'interface TikTok dessinées par-dessus) ou lance `node scripts/cadrage.mjs <dossier>` (file pleine de 16 spectateurs
avec photos).

## Qualité de l'image : ce que la scène fait elle-même (01/12)
Ce qui faisait perdre de la qualité **avant même LIVE Studio**, et qui est corrigé :
1. **Photos de profil floues** : pendant le live, TikTok n'envoie souvent que la **miniature de 100 × 100 px** ; peinte
   sur une toile de ~490 px, elle était agrandie près de 5 fois. Le serveur demande maintenant la même photo en
   **720 px** au serveur d'images de TikTok (même adresse, taille changée) et ne revient à la miniature que si TikTok
   refuse. Si seule la miniature est disponible, elle est lissée façon peinture à l'huile au lieu d'être accentuée (plus
   de gros pixels). Ce point ne se vérifie qu'en vrai live : regarde si les portraits sont nets.
2. **Scène réduite à 90 %** : toute l'image (textes compris) était rééchantillonnée, donc un peu floue. Les panneaux sont
   maintenant à taille réelle, avec des textes plus grands (tailles de la référence).
3. **Source presque à la bonne taille** (ex. 1080 × 1904) : la scène était réduite à 99 %, et toute l'image devenait
   floue. Elle reste maintenant à 1 pixel pour 1 pixel, quelques pixels du bord sont rognés.
4. **Textes qui bougeaient en permanence** (lettres qui ondulent, titre qui respire, néon arc-en-ciel qui tourne, barre
   à rayures qui défile) : l'encodeur vidéo doit les refaire à chaque image et ils bavent dans le live. Ils sont
   maintenant **fixes**, avec un petit rebond toutes les 8 s. Les ampoules clignotent par paliers.
5. **Neige fine et dense, étoiles qui scintillent fort** : 120 flocons sur tout l'écran obligeaient l'encodeur à baisser
   la netteté de toute l'image. Il reste 44 flocons plus gros et plus lents (comme la référence) et un scintillement doux.
6. **Polices** : petits textes en **Bitter**, une police à empattements épais (les traits fins disparaissent à la
   compression) ; contours nets sans flou.

## Qualité de l'image et du son, cadrage (à régler une fois dans TikTok LIVE Studio)
Sur la capture d'un live envoyée le 29/11 (téléphone 1080 × 2412), la scène n'occupait qu'une bande de 1080 × 1920
sous une bande noire : TikTok l'affichait **réduite dans un cadre**, avec l'en-tête « Classement quotidien » des lives
de jeux. Le live de référence, lui, est en plein écran. Réglages à faire :
1. **Catégorie du live : pas « Gaming »**. Choisis une catégorie non-jeu (art / créatif / divertissement, selon ce que
   LIVE Studio propose). C'est très probablement ce qui fait afficher le live réduit avec une bande noire.
2. **Vidéo** (LIVE Studio → Paramètres → Vidéo) : orientation **portrait**, résolution **1080 × 1920**, **30 ou 60 i/s**,
   **débit le plus élevé proposé** (6 000 kbit/s ou plus si ta connexion envoie au moins 10 Mbit/s : fais un test de
   débit montant), encodeur matériel (NVIDIA / AMD / Intel) s'il est proposé.
3. **Source « Lien »** : résolution personnalisée **1080 × 1920**, « Toujours garder active », puis clic droit →
   « Ajuster à l'écran ». Ne jamais agrandir la source à la main (c'est ce qui rend flou).
4. **Son** : LIVE Studio → Audio : **48 kHz**, débit audio le plus haut ; dans la source « Lien », « Activer le son » ;
   pas d'autre musique en parallèle. La scène sort déjà un son propre (compresseur + limiteur : aucune saturation
   quand la voix, la musique et les bruitages se superposent).
5. Ferme les programmes lourds (jeux, autres navigateurs) pendant le live.
6. **Fluidité** : le décor est allégé (étoiles, nuages et neige dessinés dans des calques que la carte graphique
   anime seule ; le reste animé par groupes) : 40 % de calcul en moins par image, mesuré avec
   `node scripts/perf-scene.mjs` (PC modeste simulé : 19 -> 26 images/s). Dans LIVE Studio, garde
   « accélération matérielle » activée si l'option existe.

## 2. Réglages : `live/reglages.json` et `live/cles.txt`
Créés au premier lancement. Ouvre-les avec le Bloc-notes (Windows) ou TextEdit (Mac).

| Réglage | Par défaut | Rôle |
|---|---|---|
| `tiktok` | `""` | ton pseudo TikTok, sans @ (le lanceur le demande au premier live) |
| `appel` | `"commentaire"` | texte de l'enseigne : `"commentaire"` (« COMMENTE — même une lettre → je peins ton portrait ») ou `"abonnement"` (« ABONNE-TOI ») |
| `declencheur` | `"tout"` | qui entre dans la file : `"tout"` = **n'importe quel commentaire, même une seule lettre** (une place par personne, pas de doublon ; commentaire vide ou insultant ignoré) ; `"moi"` = seulement les commentaires « moi » (ancien fonctionnement, l'enseigne affiche alors « ÉCRIS « MOI » ») |
| `prioriteAbonne` | `20` | places gagnées dans la file par un **nouvel abonné** (panneau « ABONNE-TOI = +20 PLACES DANS LA FILE », ruban « s'abonne · +20 places »). De 0 à 100 ; `0` = aucun avantage. ⚠ Offrir un avantage contre un abonnement peut être vu par TikTok comme une incitation (section 6) : c'est ton choix, mets `0` si tu veux le live le plus sûr pour la monétisation. |
| `voteMinutes` | `5` | vote de couleur du chat toutes les N minutes (0 = seulement depuis la régie) |
| `objectifLikes` | `500` | objectif de likes de la barre (puis +500 à chaque fois ; réglable en direct dans la régie) |
| `objectif` | `20` | objectif d'abonnés pendant le live (🎯 dans le panneau de la file) |
| `palier` | (absent) | de combien l'objectif d'abonnés monte une fois atteint ; absent = de sa valeur de départ |
| `rythme` | `"auto"` | `auto` (normal 3,2 s par spectateur dont 1,5 s de peinture, soutenu 2,55 s dès 4 en attente, rush 2 s dès 11), `normal`, `soutenu`, `rush`, ou `calme` (10,6 s : live plus posé) |
| `port` | `8787` | à changer seulement si le lanceur dit qu'il est occupé |
| `silenceMinutes` | `3` | sans aucun message de TikTok pendant ce temps : reconnexion automatique |
| `ouvrirNavigateur` | `true` | ouvre la régie et la fenêtre de capture au démarrage |

**`live/cles.txt`** (reste sur ton ordinateur, ne l'envoie à personne) : `ANTHROPIC_API_KEY=sk-ant-…` (clé Claude,
console.anthropic.com) et, si besoin, `EULER_API_KEY=` (voir Dépannage). Avec la clé, Claude **vérifie chaque photo
avant de la peindre en direct** (photo choquante, document privé, jeune enfant visible : monogramme à la place). Sans
clé, tout fonctionne, mais garde le bouton **« Effacer maintenant »** sous la main.

## 3. Répétition (sans TikTok)
Lanceur, choix **1** : de faux spectateurs de test arrivent (jamais ajoutés à la vraie ville). La régie s'ouvre, avec
une **fenêtre de capture 9:16** de la scène. Dans la régie, « Écran : … img/s » doit afficher 30 ou plus.

## 4. Mettre la scène dans ton live (trois façons)
**A. Le lien https pour TikTok LIVE Studio** (le plus simple) : lanceur, choix **3**. Le lanceur crée un lien
`https://….trycloudflare.com` (tunnel gratuit de Cloudflare, sans compte ; l'outil `cloudflared` d'environ 40 Mo est
téléchargé une seule fois). Le lien est **copié automatiquement** et affiché dans la régie (bouton « Copier »).
Dans LIVE Studio : scène en **portrait** → **Ajouter une source → Lien** → colle le lien → **active « Résolution
personnalisée » → Largeur 1080, Hauteur 1920** → Ajouter. Sans ce réglage, LIVE Studio ouvre la page en paysage :
la scène est petite au milieu avec des bandes noires et, si tu l'agrandis à la main, floue. La scène le détecte et
affiche le mode d'emploi dans les bandes ; il disparaît tout seul dès que la taille est bonne. Source déjà ajoutée :
clic droit → Propriétés → même réglage, puis clic droit → Ajuster à l'écran (jamais « étirer »).
- Le lien **change à chaque lancement** : recolle-le dans LIVE Studio à chaque live.
- Par ce lien, **seule la scène** est visible : la régie, le journal et les commandes restent sur ton ordinateur.
- C'est un service gratuit de Cloudflare, sans garantie de disponibilité : garde la solution B ou C en secours.

**B. OBS (gratuit) — la meilleure qualité** : source **Navigateur** `http://localhost:8787/`, 1080 × 1920, résolution
OBS 1080 × 1920. Puis ta **clé de diffusion** TikTok si tu en as une (débit ~6 000 kb/s), sinon **« Démarrer la caméra
virtuelle »** et, dans LIVE Studio, une source caméra « OBS Virtual Camera ».

**C. Capture de fenêtre** : la fenêtre « La Grande Place — live » (verticale, sans barre d'adresse) s'ouvre toute
seule ; LIVE Studio → Ajouter une source → Capture de fenêtre. Sur un écran 1920×1080 elle fait ~600×1080 : moins net
(la régie affiche alors « ⚠ capture floue »). Touches : **F** plein écran, **R** recadrer en 9:16.

Je n'ai pas pu ouvrir LIVE Studio ni créer un vrai tunnel depuis mon atelier : le lien est testé avec un faux
cloudflared (adresse lue, copiée, affichée, relancée si besoin ; régie inaccessible par le lien).

## 5. La régie (adresse affichée par le lanceur, avec sa clé `?cle=…`)
La régie **exige sa clé** : sans elle, elle affiche tout mais ne pilote rien (protection indispensable dès qu'un lien
public existe). Ouvre-la toujours depuis le lanceur ou l'adresse qu'il affiche.

| Élément | Effet |
|---|---|
| ⏸ Pause / ▶ Reprendre | fige la toile et la file (pour parler à ton public) |
| ⏭ Passer | termine tout de suite la personne en cours |
| **🧽 Effacer maintenant** | **bouton panique** : efface la toile tout de suite ; le portrait n'ira jamais dans la galerie |
| Retirer | enlève quelqu'un (troll, pseudo déplacé) de la file, de la galerie et des vidéos |
| Ajouter à la main | si TikTok coupe le connecteur : tu tapes le pseudo, le live continue |
| Objectif −5 / +5 · Likes ÷2 / ×2 | ajuste l'objectif d'abonnés et l'objectif de likes en direct |
| 🗣 Voix : active / coupée | coupe ou remet la voix du peintre (ou `"voix": false` dans `reglages.json`) |
| Faire dire : 👋 🎨 ✨ 🎁 🎆 ✏️ | le peintre dit tout de suite une réplique de cette catégorie (pour relancer le chat) |
| 🎨 / 🔀 / ✏️ · Nouvelle manche · Arrêter | mode du mini-jeu ; lancer ou arrêter une manche ; **la réponse s'affiche ici pour toi seul** |
| 🗳 Lancer un vote | vote de couleur tout de suite (45 s) ; compteurs commentaires · partages · votes à côté |
| 📚 Montrer l'album · voir l'album ici | affiche l'album à l'écran du live · ouvre la page de tous les croquis |
| 🔗 lien · 👀 spectateurs · Écran | lien https à coller dans LIVE Studio ; spectateurs ; fluidité et taille réelle de la capture |

## 6. Règles TikTok : ce que fait le live pour éviter les sanctions, et ce que TU dois faire
D'après les règles de monétisation des lives TikTok (« LIVE Monetization Guidelines », lues via des extraits de
recherche : tiktok.com n'était pas joignable depuis mon atelier, vérifie la page officielle) :
- est sanctionné ce qui « manipule l'engagement », dont « offrir des likes, des abonnements ou des cadeaux en échange
  d'engagement » ou les promesses « follow-for-follow » ;
- sont exclus de la monétisation les contenus « largement passifs, répétitifs, sans personne derrière, ou sans réelle
  interaction », ainsi que les vidéos préenregistrées ou en boucle présentées comme du direct ;
- les règles communautaires excluent aussi les écrans noirs, vides ou flous.

**Ce que fait le live** :
- l'appel principal est **« COMMENTE — même une lettre »** (comme les lives « commente et je peins ton portrait ») ;
- **par défaut (à ta demande du 01/12), un nouvel abonné gagne 20 places dans la file** (`prioriteAbonne`). C'est
  exactement le genre d'avantage contre un abonnement que les règles citées plus haut peuvent sanctionner : si ton
  live doit être monétisé, mets `"prioriteAbonne": 0` dans `reglages.json` (le panneau dit alors « pour ne rater aucun
  portrait de l'atelier », sans promesse) ;
- **personne n'est servi en priorité contre un cadeau** ; les cadeaux et les likes ne déclenchent que des effets visuels ;
- tout est **dessiné en direct** et réagit aux spectateurs (pas de vidéo en boucle) ; écran jamais noir, même en panne ;
- **photos vérifiées par Claude** (avec ta clé) : choquante, document privé, jeune enfant visible → monogramme ;
  bouton panique ; pseudos insultants refusés ; aucune photo enregistrée ;
- musique et sons **originaux** (synthétisés), décor dessiné pour ce live : aucun contenu d'un autre créateur.

**Ce que tu dois faire** (le logiciel ne peut pas le faire à ta place) :
- **être présent** : parle, réponds au chat, accueille les gens ; idéalement ajoute **ta caméra** dans un coin
  (LIVE Studio : source caméra). Un live « sans personne derrière » est exactement ce que TikTok pénalise ;
- ne promets **jamais** une récompense contre un cadeau (« envoie une rose et tu passes avant ») ;
- pas de musique protégée par-dessus ; respecte l'âge minimum de TikTok pour faire des lives (18 ans) ;
- utilise « Retirer » et « Effacer maintenant » sans hésiter.

Personne ne peut garantir qu'un live ne sera jamais restreint : ces réglages réduisent le risque, ils ne l'annulent pas.

## 7. Ce qui est garanti (vérifié par les tests automatiques, voir `live/TESTS.md`)
- Chaque personne passe une seule fois, dans l'ordre d'arrivée, même pour 1 000 d'affilée.
- Aucun abonné perdu si le PC plante (journal) ; registre résistant aux verrous de Windows.
- Les photos ne sont jamais écrites sur le disque ; un portrait effacé par la panique n'est jamais affiché ailleurs.
- La régie ne peut pas être pilotée sans sa clé, ni du tout par le lien public.
- Une photo en panne donne un monogramme ; si l'écran perd le serveur, il se reconnecte seul.
- Le zip s'installe et passe ses tests sur une machine neuve (Node 22 et 20).

## 8. Après le live
Les nouveaux habitants sont dans `data/residents.json`. Un bilan chiffré (abonnés, likes, portraits) est dans
`out/lives/`. La vidéo récap : `npm run episode -- --numero N` (Mac/Linux). Garde une copie de `data/residents.json`.

## 9. Dépannage
| Problème | Solution |
|---|---|
| Quelque chose ne va pas | Lanceur, choix **4** (ou `npm run live:check`) : il dit quoi et comment corriger. |
| `ENOSPC` / « disque plein » | Libère de la place (Corbeille, zips et dossiers en double « (1) ») ou dézippe ailleurs. ~250 Mo libres. |
| « Le port 8787 est déjà utilisé » | Un live tourne déjà : ferme l'autre fenêtre, ou mets `"port": 8788` dans `live/reglages.json`. |
| Les boutons de la régie ne font rien | La régie a été ouverte sans sa clé : utilise l'adresse `…/control?cle=…` affichée par le lanceur. |
| Lien https : « téléchargement impossible » | Pare-feu ou réseau filtré : installe cloudflared toi-même (site de Cloudflare) ou utilise OBS / la capture de fenêtre. |
| LIVE Studio refuse le lien | Le lien doit commencer par `https://` ; vérifie qu'il est à jour (il change à chaque lancement). |
| « connexion impossible » à TikTok | Es-tu bien en live ? Le pseudo est-il le bon ? Mets à jour : `npm install tiktok-live-connector@latest`. |
| « signature » / « rate limit » | Clé Euler Stream (eulerstream.com, vérifie leurs conditions) dans `live/cles.txt` : `EULER_API_KEY=`. |
| Image floue dans le live | 1) Source « Lien » en **résolution personnalisée 1080 × 1920**, « Ajuster à l'écran », jamais agrandie à la main. 2) LIVE Studio → Paramètres → Vidéo : **1080 × 1920**, débit **6 000 kbit/s ou plus** (le débit compte plus que tout : à 2 500 kbit/s tout bave), encodeur matériel. 3) Régie : « Écran » doit afficher 1080 × 1920 ; « ⚠ capture floue » = source trop petite. 4) Test de débit montant : il faut au moins 10 Mbit/s. 5) Sinon OBS (section 4 B) : la meilleure qualité. |
| « Modules installés pour un autre ordinateur » | Supprime `node_modules` et relance le lanceur. |
