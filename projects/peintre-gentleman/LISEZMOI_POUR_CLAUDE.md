# Le Peintre Gentleman — live TikTok automatique

> À donner tel quel à Claude (Claude Code, application de bureau) : « Lis LISEZMOI_POUR_CLAUDE.md et aide-moi à installer ce projet et à l'adapter à mon compte. »

## Le concept
Un live TikTok qui tourne tout seul. Un gentleman cartoon peint, dans un atelier à Paris, la photo de profil de chaque personne qui commente le live. Le but est de gagner des abonnés.
- **Commenter** = une place dans la file d'attente, affichée en haut de l'écran.
- **S'abonner** = +20 places dans la file. Le panneau « ABONNE-TOI » est placé juste au-dessus de « COMMENTE ».
- **Grand portrait** : toutes les 10 min, un spectateur est tiré au sort.
- **Peinture accélérée** quand la file dépasse 15 personnes.
- **Décor jour / nuit** qui alterne toutes les 10 min ; la file est remise à zéro à chaque changement.
- **Voix** du gentleman : phrases pré-enregistrées avec ElevenLabs.
- **Décor de Noël** : la tour Eiffel change de couleur automatiquement.
- **Deux décors au choix** au lancement : **Paris** (tour Eiffel, d'origine) ou **Champs-Élysées** (Arc de Triomphe
  en 3D, illuminé la nuit, doré au soleil couchant le « jour », drapeau qui flotte sous la voûte, traînées de phares
  autour de l'Étoile, terrasse en marbre avec balustrade). `node server.js --scene arc` ou variable `SCENE=arc` ; le .bat propose le choix et retient le dernier.
- **Couleurs par le chat** : un commentaire contenant `rouge`, `bleu`, `vert`, `rose`, `or`, `violet`, `arc-en-ciel`,
  `tricolore` (ou `france`, `bleu blanc rouge`) colore la tour ou l'Arc 15 s (« Léa a illuminé l'Arc en violet ! ») ;
  `neige` lance une tempête de neige. Au plus un effet toutes les 8 s.
- **Compteur de likes** en bas à droite : total des likes du live (donné par TikTok), objectif suivant, jauge,
  « plus que N », main qui tapote. À chaque palier (250 / 500 / 1 000 / 5 000 selon le total) : feu d'artifice,
  confettis et « Regardez le ciel de Paris ! » (au plus une fête toutes les 30 s).
- **Musique (son seul, aucun clip à l'écran)** : la page joue les fichiers audio du dossier `musique/` (MP3 de
  l'utilisateur ; sa playlist de 50 hits rap FR — Gims, Hamza, Ninho, Tiakola… — est dans `musique/playlist.txt`), en
  aléatoire sans répétition et en boucle, fondu enchaîné de 3 s, volume ×0,4 quand le gentleman parle, fichier illisible
  passé tout seul. Petit bandeau « ♪ Artiste – Titre » (étiquettes ID3 ou nom du fichier) 9 s à chaque morceau puis 6 s
  toutes les 75 s. Fenêtre du serveur : `[MUSIQUE] ♪ …`, nombre de morceaux et ceux de la playlist qui manquent
  (`musique/manquants.txt`). Fichiers ajoutés/retirés et `radio.txt` pris en compte en quelques secondes.
  Le .bat demande « musique / pas de musique », retient le choix et ouvre le dossier s'il est vide. La musique sort
  directement vers les haut-parleurs : elle n'entre jamais dans les clips promo enregistrés.
  Pas de lecteur YouTube : ses règles interdisent de cacher le lecteur, et l'utilisateur ne veut pas voir les clips.
  ⚠ Musique protégée sur TikTok LIVE : le son peut être coupé ou le live restreint. Si ça arrive, « pas de musique ».

## Fichiers
| Fichier | Rôle |
|---|---|
| `server.js` | Lit le live (bibliothèque `tiktok-live-connector`), gère la file et envoie tout à la page par WebSocket (port 8765). |
| `public/index.html` | La page affichée dans le live : canvas 1080×1920, dessin, animations, sons. |
| `public/assets/` | Images du gentleman et du fond de Paris. |
| `musique/` | Fichiers audio de l'utilisateur (MP3 conseillé, aussi m4a/ogg/wav/flac), non versionnés. `LISEZ-MOI.txt` (mode d'emploi) et `playlist.txt` (sa liste « Artiste – Titre ») sont dans le dépôt. |
| `lien.js` | Lien https public pour LIVE Studio : tunnel Cloudflare gratuit sans compte (`https://xxxx.trycloudflare.com/?k=<clé>`, nouveau à chaque lancement de `lien.js`, pas à chaque redémarrage du serveur). Télécharge `cloudflared` une fois depuis les versions officielles (GitHub), crée `cle_page.txt` (clé secrète), copie le lien, l'écrit dans `lien_live.txt`, le relance s'il se coupe. Par Internet, le serveur refuse tout sans la clé (paramètre `k`, référent ou cookie `pk`) et refuse toujours `/asset`. |
| `radio.txt` | Créé au 1er lancement (et converti s'il contient encore un lien YouTube) : `volume=35`, `titres=oui/non` (bandeau du morceau), `non` pour couper. Variables `RADIO` / `RADIO_VOLUME`. |
| `public/assets/arc/` | Décor Champs-Élysées : rendus 3D nuit/jour (`arc_nuit.jpg`, `arc_jour.jpg`), masques de l'Arc (`arc_masque.png`, `arc_avant.png`) et positions projetées (`arc_geo.json` : drapeau, voûte, anneaux de circulation, guirlandes). |
| `blender/` | Pour refaire ce décor : `arc_de_triomphe.py` (modèle et rendus Blender, `pip install bpy==5.2.3`, ~12 min sur CPU) puis `retouche.py` (halo, étalonnage, JPEG, masques). |
| `Installer et lancer le live.bat` | Installe ce qu'il faut, demande le pseudo, le décor (Paris / Champs-Élysées) et le mode (live / démo), lance le serveur et le relance s'il s'arrête. |
| `public/voix/` | Phrases du gentleman (MP3) et `phrases.json`. |
| `voixlive.py` | Génère les phrases avec ElevenLabs. Elles sont déjà présentes ; à relancer seulement pour changer de voix. |
| `promo.py` | Transforme un enregistrement du live (`enregistrements/*.webm`) en vidéo promo 9:16 avec voix et sous-titres. |
| `alertes.js` | Optionnel. Envoie des notifications sur le téléphone via l'appli ntfy : paliers d'abonnés, live coupé, restriction probable. |
| `Lancer le live.bat` | Lance le serveur et les alertes sous Windows. |

## Installation (Windows)
1. **Logiciels à installer :** Node.js (LTS), Python 3 (avec `pip install pillow numpy`), ffmpeg dans le PATH, et TikTok LIVE Studio.
2. **Dépendances :** dans ce dossier, lancer `npm install`.
3. **Ton compte :** remplacer `TON_PSEUDO_TIKTOK` par ton pseudo TikTok, sans le @, dans `server.js` et `alertes.js`. On peut aussi définir la variable d'environnement `TT_USER`.
4. **Alertes (optionnel) :**
   - créer `ntfy_sujet.txt` contenant un nom de sujet secret (par exemple une suite de lettres aléatoires) ;
   - installer l'appli ntfy sur le téléphone et s'abonner à ce sujet.
   - Si tu ne veux pas d'alertes, retirer la ligne `alertes.js` de `Lancer le live.bat`.
5. **Voix ElevenLabs (seulement pour `promo.py` ou pour regénérer les voix) :**
   - définir la variable d'environnement `ELEVENLABS_API_KEY` ;
   - changer l'identifiant de voix `VOICE` dans `voixlive.py` et `promo.py`.
   - Ne jamais écrire la clé dans un fichier partagé.
6. **Test sans être en live :** `node server.js --demo` simule des commentaires et des abonnés (`node server.js --demo --scene arc` pour les Champs-Élysées). Ouvrir ensuite http://localhost:8765 dans Chrome (`?scene=arc` force un décor dans un aperçu).
   Variable `THEME_START=nuit` : le live commence de nuit (le décor alterne ensuite toutes les `THEME_MIN` minutes, 10 par défaut).
7. **Le vrai live :**
   - lancer `Lancer le live.bat` ;
   - dans TikTok LIVE Studio, ajouter une source « Lien » en format vertical 1080×1920, avec soit le **lien https
     Cloudflare** (choix 1 de `Installer et lancer le live.bat` : `node lien.js` dans la fenêtre « Peintre - lien https »,
     lien déjà copié et écrit dans `lien_live.txt`), soit l'adresse locale `http://localtest.me:8765` ;
   - démarrer le live. Le serveur s'y connecte tout seul, en réessayant toutes les 20 s.
8. **Remise à zéro (« reset ») :** redémarrer `server.js`. La file se vide et la page se recharge toute seule, sans couper le live.

## Vidéos promo
Ouvrir la page en mode enregistrement muet dans un Chrome sans interface (headless) :
```
chrome --headless=new --mute-audio --window-size=1080,1920 "http://localhost:8765/?rec=24&muet"
```
- La page enregistre 24 s et le fichier arrive dans `enregistrements/`.
- Ensuite : `python promo.py enregistrements/<fichier>.webm`. La vidéo est créée dans `promos/<date>/`.
- Le mode `muet` est indispensable pendant un live : sinon le son sort sur le live.

## Conseils tirés de l'expérience
- **Meilleures heures :** de 17h à 22h, beaucoup plus d'abonnés que le matin.
- **Restriction :** si TikTok restreint le live (chute brutale des spectateurs), arrêter le live et en relancer un nouveau.
- **Musique :** le dossier `musique/` contient de la musique protégée (choix de l'utilisateur). TikTok peut couper le son
  ou restreindre le live ; dans ce cas, choisir « pas de musique » au lancement (ou écrire `non` dans `radio.txt`).
  Ne jamais télécharger de morceaux pour l'utilisateur : il fournit ses fichiers.
- **Les images et la voix sont celles du projet d'origine.** Idéalement, crée ton propre personnage et ta propre voix pour avoir une identité à toi.
