# Le Peintre Gentleman — analyse du projet (02/12, zip `Peintre_Gentleman_partage.zip`)

Projet fourni par l'utilisateur, désormais **seule référence** pour le live TikTok. Fichiers d'origine non modifiés,
sauf ajout de `Installer et lancer le live.bat`, `.gitignore` et ce fichier.
Vérifié ici : `npm ci` (60 paquets), `node server.js --demo`, page ouverte dans Chromium.

## Ce que fait le live
- Gentleman cartoon (images PNG `public/assets/g2_*`) qui peint dans un atelier à Paris (tour Eiffel, décor de Noël),
  page canvas 1080×1920 (`public/index.html`, ~55 Ko), serveur Node (`server.js`, port 8765, WebSocket).
- Commentaire = une place dans la file ; abonnement = +20 places (une fois) ; cadeau = simple entrée + remerciement ;
  un portrait par personne et par live ; désabonné pendant l'attente = retiré de la file.
- File affichée en haut (2 rangées de 7), « ABONNE-TOI = +20 PLACES DANS LA FILE », « COMMENTE et je peins ton
  portrait », grand portrait tiré au sort toutes les 10 min, décor jour/nuit toutes les 10 min (la file est vidée à
  chaque changement), croquis d'un spectateur récent quand la file est vide, mots-clés (rouge, bleu, neige…) qui
  changent la couleur de la tour Eiffel, feu d'artifice avec les likes.
- Voix : 15 phrases ElevenLabs déjà présentes (`public/voix/`). La musique jazz d'origine (coupée par défaut) a été
  retirée le 06/12 ; depuis le 07/12, la musique vient des fichiers du dossier `musique/` (son seul, pas de clip).
- Clips promo automatiques : 1 par heure (7 max/jour) enregistrés par la page puis montés par `promo.py`
  (il faut Python + pillow + numpy, ffmpeg, `ELEVENLABS_API_KEY`, la police Poppins-Bold) ; désactivés par le .bat
  (`PROMO_MAX=0`) s'il manque l'un d'eux.
- `alertes.js` (facultatif) : notifications téléphone via ntfy.sh (sujet secret dans `ntfy_sujet.txt`) : début/fin
  du live, paliers d'abonnés, chute des spectateurs, rappel « arrête et relance » à la 12e minute.

## Points d'attention relevés
- `alertes.js` avait le pseudo écrit en dur et plante sans `ntfy_sujet.txt` ; l'ancien `Lancer le live.bat` le lançait
  toujours. Le nouveau .bat ne le lance que si `ntfy_sujet.txt` existe et lui fait lire `TT_USER` (modification d'une
  ligne, faite une seule fois).
- `server.js` accepte, en local, des images POSTées sur `/asset` depuis le site chatgpt.com (CORS ouvert à ce seul
  site) : reste d'un outil de développement qui peut remplacer les images du décor. Bloqué depuis Internet.
- Les images du gentleman et la voix viennent du projet d'origine (le LISEZMOI conseille de créer les siennes).
- Le mode démo cherche des photos dans `public/demo/` (absent du zip) : il affiche des initiales à la place.

## Modifications du 02/12 (soir) — « le chat ne réagit pas », « image de mauvaise qualité »
- `server.js` : réponse visible à chaque commentaire (`rappel` : « tu es n°X dans la file », « c'est ton tour »,
  « ton portrait est déjà fait », au plus une toutes les 20 s par personne) ; un désabonné retiré n'est plus confondu
  avec un « déjà peint » ; chaque commentaire reçu est écrit dans la fenêtre (`[CHAT] pseudo : texte`) ; connexion au
  live expliquée en clair (pas en live / pseudo faux / signature saturée / réseau) ; bilan toutes les 2 min ; la page
  signale sa taille réelle et la fenêtre prévient si la source n'est pas en 1080×1920 ; démo : des spectateurs
  recommentent (on voit les réponses).
- `public/index.html` : affiche les réponses (même bandeau que « rejoint la file », le gentleman salue) ; envoie sa
  taille au serveur ; en paysage, mode d'emploi du réglage dans la bande à côté de l'image.
- `DEPANNAGE.md` ; le .bat rappelle le bon réglage (Résolution personnalisée 1080×1920 + « Ajuster à l'écran »).
- Vérifié ici : page 1080×1920 -> « image nette ✔ », page 1920×1080 -> avertissement + aide dans la bande ; réponses
  reçues en démo (« c'est ton tour », « déjà fait ») ; aucune erreur de page. Non vérifiable ici : la connexion à un
  vrai live TikTok et LIVE Studio.

## Modifications du 02/12 (nuit) — autres axes
- Fluidité réelle de l'écran (images/s, mémoire) envoyée toutes les 10 s : la fenêtre du serveur affiche
  « Fluidité de l'écran : N images/s ✔ » ou « ⚠ L'écran du live saccade » avec quoi faire (vérifié : 45 i/s ici).
- Cache des photos de la page borné à 160 (jamais celles affichées) : sur un live de plusieurs heures, la mémoire
  ne grossit plus sans fin (vérifié : 160 après 400 chargements).
- Compte à rebours dans le pied de la file pendant la dernière minute avant le changement de décor (« ⏳ Nouveau décor
  dans 0:16 · la file repart à zéro ») : les spectateurs comprennent pourquoi la file se vide (vérifié en démo, décor
  réglé à 1 min).
- Accueil des nouveaux spectateurs par leur nom (« Bienvenue Léa ! Commente pour ton portrait 🎨 ») : bulle du
  gentleman + coup de chapeau, au plus 1 toutes les 12 s, seulement quand la file est courte (< 6) et quand il ne
  parle pas déjà (vérifié par injection ; en démo accélérée il parle sans arrêt, donc pas de place).
- Clips promo enregistrés en VP8 (au lieu de VP9) : bien moins de calcul pendant le live, donc pas de saccade.
- Relais des photos `/img` : seulement les vrais domaines de TikTok (« faux-tiktokcdn.com » était accepté).
- Le .bat relance le serveur tout seul s'il s'arrête (la page se reconnecte et se recharge d'elle-même) et rappelle
  d'activer le son de la source.
- Vérifié dans la bibliothèque tiktok-live-connector 2.5.0 : après la fin d'un live, la reconnexion repart sur le
  NOUVEAU live (le numéro de salle est remis à zéro) ; une erreur de connexion ne fait pas planter le serveur.

## Modifications du 03/12 — 2e décor « Champs-Élysées / Arc de Triomphe », gentleman retravaillé
- **Décor 3D** modélisé en code dans Blender (`blender/arc_de_triomphe.py`, aucune photo réutilisée) : Arc aux bonnes
  proportions (45 × 50 m, voûte à caissons, frise, attique, groupes sculptés), place de l'Étoile, immeubles
  haussmanniens, arbres illuminés de rouge et de blanc ; rendu Cycles nuit (projecteurs dorés, heure bleue) et jour.
  `blender/retouche.py` ajoute le halo des lumières et l'étalonnage. L'Arc est cadré dans la colonne libre à gauche
  de l'interface, la voûte visible.
- **Animations dans la page** (`decorArc`) : drapeau tricolore qui flotte sous la voûte (entre les piliers grâce au
  masque « avant »), traînées de phares qui tournent autour de l'Étoile (devant et derrière l'Arc), guirlandes qui
  scintillent, étoiles, feux d'artifice derrière l'Arc, terrasse avec balustrade et guirlande dorée.
- **Projecteurs de couleur** sur l'Arc (fusion « color » + « soft-light » : la pierre garde son relief) : automatiques
  la nuit (tricolore, or, bleu, rose, arc-en-ciel…) et à la demande du chat (mots-clés, voir LISEZMOI). Les effets
  automatiques s'éteignent en fondu quand le jour revient ; ceux demandés par un spectateur restent.
- **Panneaux en verre dépoli** dans ce décor : la file d'attente floute le décor derrière elle (lisible, plus premium).
- **Gentleman** redessiné dans les deux décors : volumes (dégradés sur le manteau, la peau, le haut-de-forme en soie),
  reflets dans les yeux et le monocle, ombre au sol ; aux Champs-Élysées : manteau bleu nuit, écharpe tricolore,
  ruban rouge au chapeau, contre-jour chaud des projecteurs la nuit ; à Paris : bonnet de Noël ombré.
- **Choix du décor** dans le .bat (retenu dans `scene.txt`, Paris par défaut si les images de l'Arc manquent),
  `--scene arc` / `SCENE=arc` pour `node server.js`.
- **Autres axes faits** : les mots-clés de couleur du chat, présents dans le code d'origine mais jamais branchés,
  marchent maintenant (`[EFFET] pseudo : violet` dans la fenêtre) ; `THEME_START=nuit` pour commencer de nuit.
- Vérifié ici : rendus Blender, page dans Chromium (jour, nuit, effets tricolore/violet, aucun message d'erreur),
  37 images/s mesurées en headless sans carte graphique, scène Paris inchangée, vidéo de démo passée au contrôle
  qualité. NON vérifié : Windows / LIVE Studio réels.

## Modifications du 04/12 — rendu de l'Arc encore amélioré
- **Modèle 3D plus riche** : modillons sous la grande corniche et denticules sous le couronnement (lignes d'ombre
  régulières), moulures de l'attique, boucliers en vrai relief (disque, bourrelet, umbo), archivoltes moulurées et clés
  de voûte, Victoires ailées couchées au-dessus de la grande arche, pilastre d'angle, appareillage des pierres (joints).
  Les groupes sculptés ne sont plus des masses : guerriers (têtes, épaules, bras levé, épée, bouclier) et génie ailé au
  bras tendu, ailes déployées.
- **Éclairage de nuit** : projecteurs rasants au pied des piliers (traits de lumière qui montent, ombres vers le haut
  sous les corniches), groupes éclairés d'en bas, voûte dorée.
- **Le jour devient une heure dorée** (fin d'après-midi d'hiver) : soleil bas orangé venant de la droite, ombres
  longues, ciel pêche → bleu profond, quelques fenêtres et lanternes déjà allumées ; étalonnage orangé dans
  `retouche.py`. Les phares des voitures et les guirlandes restent visibles (plus discrets).
- **Projecteurs de couleur** : la pierre passe en niveaux de gris puis est multipliée par la couleur (comme un vrai
  projecteur : le relief et les ombres restent) ; halo coloré dans l'air autour de l'Arc et lumière colorée sur la terrasse.
- **Terrasse** : dalles de marbre nuancées une à une, sol lustré où se reflètent la balustrade et les ampoules de la
  guirlande ; palette chaude à l'heure dorée.
- **Profondeur** : lumières floues hors mise au point (bokeh) dans les coins du bas, devant le gentleman ; vignettage
  sous les panneaux (qui restent nets).
- **Gentleman** : pan du manteau ombré avec un pli ; à l'heure dorée, liseré orangé du soleil sur le côté droit.

## Modifications du 06/12 — compteur de likes et radio des hits (référence ref16)
- **Bug corrigé** : la bibliothèque TikTok (v2.5, protocole v3) envoie les likes dans `count` / `total` ; le serveur
  lisait `likeCount` (ancien nom) et comptait donc 1 like par paquet, quel que soit le nombre de tapes.
- **Compteur de likes** (carte 290 × 200 en x 772, y 1572) : total officiel du live (le serveur garde le maximum reçu,
  remis à zéro à chaque nouveau live, renvoyé à la page à chaque connexion), chiffre qui « roule » et rebondit, objectif
  suivant, jauge avec reflet, « plus que N », main qui tapote ; cœurs qui montent de la carte. Palier atteint : feu
  d'artifice, confettis, carte dorée, bandeau « 🎉 28 000 likes ! Merci ❤️ », phrase « Regardez le ciel de Paris ! ».
- **Radio** : lecteur YouTube officiel (API IFrame) posé sur l'écran d'un petit poste de télé bordeaux et or
  (x 384–762, y 1562–1814, écran 356 × 200), playlist mélangée en boucle, volume ×0,4 pendant la voix du gentleman,
  titres refusés à l'intégration (erreurs 101/150) passés tout seuls, arrêt et nouvel essai 1 min plus tard si YouTube
  est injoignable (le poste disparaît alors). Si le navigateur bloque le son automatique, la radio joue en muet et un
  clic sur la page rend le son. Coupée dans les enregistrements muets (`?muet`, `?rec`) et avec `?radio=0` (aperçu).
  Les clips promo ne contiennent pas la musique (elle ne passe pas par le son de la page) ; le poste y montre un égaliseur.
- **Playlist par défaut** : « Playlist du Moment 2026 - Rap Français 2026 - Hits Playlist » (chaîne Hitsify, 100 clips,
  vérifiée le 06/12 : Leto, Tiakola, Ninho, Gims, Hamza, SDM, Jul, La Mano 1.9…). Autre choix vérifié, plus pop :
  « Playlist Du Moment 2026 ♫ Top France Musique 2026 » (Redlist, 120 titres) :
  `https://www.youtube.com/playlist?list=PLw-VjHDlEOgs6-KNB6I3xb6M2WfeH35mm`.
- **Musique jazz retirée** (`public/assets/jazz.mp3`, son générateur `jazz.py` et son code).
- **Testé ici** : YouTube est bloqué dans le conteneur de test, donc la radio a été vérifiée avec un faux lecteur qui
  imite l'API YouTube (mélange, saut d'un titre refusé, baisse de volume pendant la voix, titre affiché, changement de
  `radio.txt` à chaud) et dans le cas réel « YouTube injoignable ». **La lecture d'une vraie vidéo YouTube dans la source
  « Lien » de LIVE Studio n'a pas pu être testée.** Fluidité (navigateur sans carte graphique) : environ -2 à -3 i/s.

## Modifications du 07/12 — musique sans clip (dossier `musique/`)
- **Demande** : « je ne veux pas qu'on voie le clip, je veux juste les musiques », avec une playlist de 50 hits rap FR.
- **Radio YouTube retirée** (poste de télé, lecteur IFrame). Les règles de YouTube exigent un lecteur visible : le
  cacher pour ne garder que le son n'est pas permis. Spotify et Deezer n'offrent pas de lecture intégrable du morceau
  entier sans compte, et leurs fichiers hors ligne sont protégés.
- **Lecture de fichiers locaux** : le serveur liste les fichiers audio de `musique/` (toutes les 5 s), lit artiste et
  titre dans les étiquettes ID3 v2.2/2.3/2.4 (latin-1, UTF-16, UTF-8) ou dans le nom du fichier, et les sert par
  plages (`/musique/<nom>`, réponses 206 ; seul un fichier de la liste est servi). Il compare le dossier à
  `musique/playlist.txt` (la liste de l'utilisateur) : titre normalisé contenu dans le nom ou les étiquettes, artiste
  exigé pour les titres de moins de 6 lettres sauf fichier nommé exactement comme le titre ; les manquants vont dans
  `musique/manquants.txt`.
- **Page** : deux platines `<audio>` → gains → bus musique → **sortie directe** (pas le `master` des bruitages, donc
  pas dans les clips promo enregistrés) ; tirage aléatoire sans remise, jamais deux fois le même morceau de suite ;
  fondu enchaîné de 3 s déclenché 3 s avant la fin ; volume `radio.txt` ×0,4 sous la voix du gentleman ; fichier
  illisible passé (arrêt + nouvel essai 1 min après si tout échoue) ; titre annoncé seulement quand le morceau joue.
  Bandeau 362 × 58 en x 398, y 1644 (à gauche du compteur de likes) : barres d'égaliseur + « Artiste – Titre »,
  défilant si trop long, 9 s au début puis 6 s toutes les 75 s, caché pendant les clips promo et avec `titres=non`.
- **Testé ici** (faux MP3 = sons purs étiquetés, Chromium sans écran) : étiquettes et accents, lecture par plages,
  refus des chemins hors dossier, conversion de l'ancien `radio.txt`, fondu (2 morceaux audibles à ~50/50 mesurés par
  analyseur de spectre), ordre sans répétition sur 9 enchaînements, fichier abîmé passé sans être annoncé, ajout et
  retrait de fichiers en direct (le morceau retiré est remplacé), volume 60 / titres cachés / coupure / reprise par
  `radio.txt`, baisse sous la voix (0,35 → 0,14 → 0,35), son bloqué puis débloqué par un clic, musique absente d'un
  enregistrement promo (0,013 % de l'énergie à la fréquence du morceau joué). **Pas testé : LIVE Studio sous Windows
  avec de vrais morceaux.**

## Pistes proposées, non faites (choix de l'utilisateur)
- Retirer le dépôt d'images `/asset` ouvert à chatgpt.com.
- Garder la file au changement de décor (aujourd'hui vidée toutes les 10 min, choix d'origine).
- Vérifier les photos de profil avant de les peindre (aucune vérification aujourd'hui).
- Créer son propre gentleman et sa propre voix (le LISEZMOI d'origine le conseille).
