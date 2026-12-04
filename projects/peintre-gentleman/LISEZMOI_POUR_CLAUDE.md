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

## Fichiers
| Fichier | Rôle |
|---|---|
| `server.js` | Lit le live (bibliothèque `tiktok-live-connector`), gère la file et envoie tout à la page par WebSocket (port 8765). |
| `public/index.html` | La page affichée dans le live : canvas 1080×1920, dessin, animations, sons. |
| `public/assets/` | Images du gentleman, du fond de Paris et de la musique jazz. |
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
   - dans TikTok LIVE Studio, ajouter une source « Lien » avec l'adresse `http://localtest.me:8765`, en format vertical 1080×1920 ;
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
- **Les images et la voix sont celles du projet d'origine.** Idéalement, crée ton propre personnage et ta propre voix pour avoir une identité à toi.
