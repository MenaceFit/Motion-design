# Faith Studio — colle un lien, récupère tes vidéos

Appli locale (sur ton ordinateur) : tu colles un lien **YouTube, TikTok ou Instagram** (scene pack, edit,
compilation) ou tu déposes un fichier vidéo, et le Studio sort des vidéos 9:16 prêtes à poster pour les
comptes chrétien et musulman.

Ce qui se passe à chaque lancement :
1. **Téléchargement** du lien (yt-dlp, meilleure qualité jusqu'en 1080p).
2. **Découpe en plans + mesures** (netteté, gros plan, mouvement, exposition) et retrait des doublons.
3. **L'IA (Claude) regarde les clips** (3 images par clip) :
   - elle écarte ceux qui ont du texte incrusté, un logo, un watermark ou un bandeau TV, et ceux qui sont flous ou coupés ;
   - elle répartit les clips entre les vidéos sans **jamais en réutiliser un** ;
   - elle met l'accroche la plus forte en premier ;
   - elle écrit la **phrase affichée**, la **légende** et les **hashtags** de chaque vidéo.
4. **Rendu** au format des comptes : miroir, noir et blanc, plan 4:3 sur fond noir, phrase, sticker, musique triste, contrôle qualité.

Sans clé Claude, tout fonctionne quand même : le choix se fait par les mesures, et les textes viennent de `templates/faith-edit/accounts.json`.

## Installation (une seule fois)

1. Installe **Python 3.10 ou plus** : https://www.python.org/downloads/.
   - Sur Windows, coche **« Add python.exe to PATH »**.
2. Récupère ce dossier sur ton ordinateur : bouton *Code › Download ZIP* sur GitHub, puis décompresse-le.
3. Double-clique sur l'installeur :
   - **Windows :** `INSTALLER-STUDIO.bat`
   - **Mac :** `INSTALLER-STUDIO.command`. La première fois, fais un clic droit › Ouvrir si macOS bloque.

   L'installeur installe les dépendances. ffmpeg est téléchargé automatiquement.

## Utilisation

1. Double-clique sur `LANCER-STUDIO.bat` (Windows) ou `LANCER-STUDIO.command` (Mac).
   - Le navigateur s'ouvre sur http://127.0.0.1:8765.
   - Laisse la fenêtre noire ouverte pendant que tu travailles.
2. **Réglages** (en haut à droite), à faire une fois :
   - colle ta **clé API Claude**. Crée-la sur console.anthropic.com, rubrique *API Keys* ; c'est un compte séparé de claude.ai, facturé à l'usage. La clé reste dans `studio/config.json` sur ton PC.
   - pour **Instagram**, choisis le navigateur où tu es connecté (cookies). Si ça échoue, ferme ce navigateur et relance.
3. Colle un ou plusieurs liens, ou dépose des fichiers. Choisis ensuite :
   - les comptes ;
   - le nombre de vidéos par compte (**Max** = autant que le matériel permet sans répéter un clip) ;
   - la durée ;
   - **Texte écrit par l'IA** (une phrase différente par vidéo) ou **Phrase des références** (« Fait tout si tu aimes Jésus./Allah. »).
4. **Créer les vidéos.** Une fois la tâche terminée, chaque vidéo s'affiche avec :
   - un aperçu ;
   - un bouton *Copier la légende* ;
   - un bouton *Télécharger*.

   Les fichiers sont aussi dans `renders/studio/<tâche>/chretien|musulman/`.

**Musique :** dépose tes mp3 dans `templates/faith-edit/music/chretien/` et `.../musulman/`. Sinon, une musique triste originale est générée. Le mieux reste d'ajouter un son tendance dans TikTok.

## Bon à savoir
- **Coût IA :** un appel à Claude par tâche, avec des planches d'images. Le coût exact dépend du nombre de clips et s'affiche dans le journal (jetons utilisés).
- **Si un téléchargement échoue :** le lanceur met yt-dlp à jour à chaque démarrage. Les sites changent souvent : relance le Studio et réessaie. Un compte privé ou une story ne se télécharge pas.
- **Droits :** les clips de matchs et les edits d'autres créateurs appartiennent à leurs ayants droit. Le Studio écarte les clips avec texte, logo ou watermark, mais ne rend pas leur usage libre. Rien ne garantit la monétisation.
- **Qualité :** une source en 360p donne une image douce. Préfère des packs en 1080p ou en 4K.

Code : `studio/app.py` (serveur local) · `studio/index.html` (interface) · `tools/fetch_video.py` (téléchargement) ·
`tools/ai_director.py` (IA) · `tools/pick_clips.py` (clips) · `tools/faith_edit.py` (rendu).
