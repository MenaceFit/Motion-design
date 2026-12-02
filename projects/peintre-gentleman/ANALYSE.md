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
- Voix : 15 phrases ElevenLabs déjà présentes (`public/voix/`), musique jazz coupée par défaut (`?musique=1`).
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
