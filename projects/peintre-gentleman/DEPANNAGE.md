# Dépannage — Le Peintre Gentleman

Tout se lit dans la fenêtre **« Peintre - serveur »** (ouverte par `Installer et lancer le live.bat`).

## Quand j'écris dans le chat du live, rien ne se passe
1. **La fenêtre affiche-t-elle `✅ CONNECTÉ au live de @ton_pseudo` ?**
   - Non, elle répète `⏳ Pas connecté au live…` : la raison est écrite juste après.
     - « pas en live en ce moment, ou pseudo faux » : vérifie `pseudo_tiktok.txt` (sans @). Pour changer de compte,
       supprime ce fichier et relance le .bat.
     - « service de signature saturé » : crée une clé gratuite sur eulerstream.com, puis définis la variable
       d'environnement `EULER_KEY` (Windows : « Modifier les variables d'environnement pour votre compte »).
     - « pas d'accès à TikTok » : connexion Internet, pare-feu ou VPN.
   - Le serveur réessaie tout seul toutes les 20 s : lance le live dans LIVE Studio, il s'y connecte.
2. **Connecté : chaque commentaire s'affiche dans la fenêtre sous la forme `[CHAT] pseudo : texte`.**
   Si ton commentaire n'y apparaît pas, TikTok ne l'envoie pas (réessaie, ou depuis un autre compte).
3. **Ce que tu dois voir à l'écran pour chaque commentaire :**
   - la bulle du commentaire en bas à gauche ;
   - 1er commentaire : « pseudo rejoint la file · n°X », le gentleman soulève son chapeau ;
   - commentaires suivants (au plus un toutes les 20 s par personne) : « pseudo · tu es n°X dans la file »,
     « · c'est ton tour, je te peins ! » ou « · ton portrait est déjà fait ✅ » (un portrait par personne et par
     décor : la file repart à zéro au changement jour/nuit, toutes les 10 min).
   Avant cette version, un 2e commentaire de la même personne n'affichait que sa bulle, sans aucune réaction du
   gentleman ni de la file : c'est ce qu'on voit quand on teste avec son propre compte.

## L'image du live est floue / mal cadrée
La page dessine toujours une image de **1080 × 1920**, puis l'adapte à la taille de la source. Si la source « Lien »
n'a pas cette taille (souvent **1920 × 1080** par défaut), l'image est réduite au milieu, puis « Remplir l'écran »
l'agrandit d'environ 1,8 fois : **floue**, et les bords sont coupés.
1. LIVE Studio : clic droit sur la source « Lien » → **Propriétés** → coche **Résolution personnalisée** →
   largeur **1080**, hauteur **1920** → OK.
2. Clic droit sur la source → **Ajuster à l'écran** (pas « Remplir l'écran », pas d'agrandissement à la main).
3. La fenêtre du serveur doit afficher : `🖥  Écran connecté : 1080×1920 (vertical, pleine définition) : image nette ✔`.
   Sinon elle affiche `⚠ Écran connecté : 1920×1080…` avec le réglage à corriger. Tant que la source est en paysage,
   le mode d'emploi s'affiche aussi à côté de l'image (hors du cadre vertical).
4. LIVE Studio → Paramètres → Vidéo : orientation portrait, **1080 × 1920**, **30 i/s**, débit le plus élevé proposé
   (6 000 kbit/s ou plus si ta connexion envoie au moins 10 Mbit/s), encodeur matériel s'il est proposé.
5. Ferme les programmes lourds pendant le live. La fenêtre du serveur affiche la fluidité réelle de l'écran toutes
   les minutes en cas de problème (« ⚠ L'écran du live saccade : 18 images/s ») ; il en faut 30.
6. Son : active le son de la source « Lien » dans LIVE Studio (voix du gentleman, pinceau).

## Le décor Champs-Élysées ne s'affiche pas (c'est Paris)
- Le .bat retombe sur Paris si `public\assets\arc\arc_nuit.jpg` manque : vérifie que le dossier `public\assets\arc`
  a bien été extrait du zip (5 fichiers).
- La fenêtre du serveur affiche le décor au démarrage. Pour changer : relance le .bat et tape 2 (ou supprime `scene.txt`).
- Un aperçu dans le navigateur peut forcer un décor : `http://localhost:8765/?scene=arc`.

## Les couleurs demandées dans le chat ne changent rien
- La fenêtre doit afficher `[EFFET] pseudo : couleur`. Au plus un effet toutes les 8 s pour tout le live : les autres
  sont ignorés en silence. Mots reconnus : rouge, bleu, vert, rose, or, violet, arc-en-ciel, tricolore (france,
  bleu blanc rouge), neige.

## Pas de musique dans le live
- **La fenêtre du serveur dit ce qui se passe** : au démarrage `[MUSIQUE] N morceaux dans le dossier · playlist : X/50`,
  puis `[MUSIQUE] ♪ titre` à chaque morceau.
- **`le dossier « musique » est vide`** : mets tes fichiers audio (MP3 conseillé) dans le dossier `musique` à côté de
  `server.js` (le lanceur l'ouvre tout seul). Pris en compte en quelques secondes, même pendant le live.
  Ta liste de morceaux est dans `musique/playlist.txt` ; ceux qui manquent sont dans `musique/manquants.txt`.
- **`morceau passé, illisible`** : fichier abîmé, ou format que le navigateur ne lit pas. Convertis-le en MP3.
  Les morceaux téléchargés dans Spotify, Deezer ou YouTube Music ne sont pas des fichiers utilisables (protégés).
- **`le navigateur bloque le son automatique`** : ni musique ni voix tant qu'on n'a pas cliqué. Dans LIVE Studio,
  clic droit sur la source « Lien » → Interagir, puis un clic dans la page. Dans Chrome, un clic sur la page suffit.
- **Le bandeau « ♪ … » s'affiche mais on n'entend rien dans le live** : active le son de la source « Lien » dans
  LIVE Studio (c'est elle qui porte la voix, les bruitages et la musique).
- **Musique en double ou en écho** : une autre fenêtre de la page est ouverte (aperçu dans Chrome) et LIVE Studio
  capte aussi le son du bureau. Ferme l'aperçu, ou ouvre-le avec `http://localhost:8765/?radio=0`.
- **Trop fort / pas assez fort** : `volume=` dans `radio.txt` (0 à 100, 35 par défaut), pris en compte en quelques
  secondes. Le volume baisse déjà tout seul quand le gentleman parle.
- **Changer de musique** : ajoute ou retire des fichiers dans le dossier `musique`. Mets `non` dans `radio.txt` pour
  couper, `titres=non` pour cacher le nom du morceau à l'écran.
- **Mauvais nom de morceau à l'écran** : il vient des étiquettes du MP3 (artiste, titre), sinon du nom du fichier.
  Renomme le fichier « Artiste - Titre.mp3 » ou corrige ses étiquettes.
- **Son coupé par TikTok ou live restreint** : c'est la musique protégée. Relance avec « 2 = Pas de musique ».
- **Plutôt Spotify ou Deezer ?** Lance la playlist dans l'application du PC et ajoute dans LIVE Studio une source audio
  qui capte cette application. Laisse alors le dossier `musique` vide (sinon deux musiques), et sache que le volume
  ne baissera pas tout seul quand le gentleman parle.

## Le compteur de likes reste à 0
- Il affiche le total donné par TikTok, qui arrive avec le premier like reçu après la connexion
  (`CONNECTÉ au live` dans la fenêtre du serveur). Toutes les 2 min, la fenêtre écrit aussi le total (`… N likes`).
- Une tape ne compte que pendant que le serveur est connecté au live.

## Le lien https Cloudflare
- **Où est le lien ?** Dans la fenêtre « Peintre - lien https » (encadré « LIEN DU LIVE »), dans `lien_live.txt` et
  dans la fenêtre du serveur (`[LIEN] …`). Il est déjà copié : Ctrl+V dans la source « Lien » de LIVE Studio.
- **Il change à chaque lancement** : recolle-le dans LIVE Studio à chaque live. Un redémarrage du serveur ne le change
  pas. S'il se coupe en plein live, un nouveau lien arrive tout seul (« NOUVEAU LIEN ») : recolle-le.
- **« Accès refusé »** : le lien a été collé sans sa fin `?k=…`. Recopie-le en entier.
- **« Le lien ne répond pas encore »** : vérifie que la fenêtre « Peintre - serveur » tourne. Sinon, pare-feu ou
  antivirus qui bloque `cloudflared.exe` : autorise-le, ou repasse sur l'adresse locale (choix 2 du lanceur).
- **« téléchargement impossible »** : réseau filtré. Télécharge `cloudflared-windows-amd64.exe` sur le site de
  Cloudflare, renomme-le `cloudflared.exe` et mets-le à côté de `server.js`.
- C'est un service gratuit de Cloudflare, sans garantie : en cas de souci, l'adresse locale `http://localtest.me:8765`
  marche toujours sur le PC du live.
- Ne partage pas ce lien : avec lui, n'importe qui peut ouvrir la page du live (rien d'autre). Pour changer de clé,
  supprime `cle_page.txt` puis relance.

## Le serveur s'est arrêté
La fenêtre « Peintre - serveur » le relance toute seule au bout de 5 s ; la page se reconnecte et se recharge
d'elle-même. Pour tout arrêter : ferme cette fenêtre.

Les images d'origine (fond, gentleman) font 1024 × 1536 : elles sont légèrement agrandies pour remplir 1080 × 1920.
C'est fixe et peu visible ; le gros du flou vient toujours du réglage de la source.
