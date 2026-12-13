# Le Père Noël de mauvaise foi : mode d'emploi et dépannage

## Le concept en 10 secondes
Les spectateurs écrivent **leur lettre au Père Noël** en commentaire. Un Père Noël grognon la lit à voix haute,
réfléchit (« Hmm… »), puis tamponne la lettre : **CADEAU** ou **CHARBON**. Sa réponse est de mauvaise foi et
change à chaque fois. Les gens reviennent écrire pour tenter d'obtenir un cadeau.
- **Le verdict est tiré au sort** (30 % de cadeaux par défaut, réglable). Ce qui est écrit ne change pas les chances :
  ça ne fait que changer la réplique.
- **Likes** : à chaque palier (250, 500, 1000…), c'est la **Minute de bonté** : cadeau pour tout le monde pendant
  60 s. Le Père Noël râle mais s'exécute.
- **Abonnement pendant le live** : la lettre avance de 10 places dans la file.
- **Cadeau TikTok** : le Père Noël remercie et la lettre passe en « express » (lue plus tôt). **Le verdict ne change
  jamais avec un cadeau**, et c'est dit à l'écran (« ça ne change pas ton verdict »). L'écran ne demande jamais de
  cadeau.
- **Mots magiques dans le chat** : « ho ho ho » (il rit), « neige » (tempête de neige), « danse » (il danse),
  « Rudolph » / « traîneau » (le traîneau passe). Au plus un effet toutes les 8 s.
- **Sujet grave** (deuil, maladie, solitude, harcèlement…) : plus de mauvaise foi. Réponse douce, tampon CÂLIN ♥,
  et, si besoin, le conseil d'en parler à un adulte de confiance ou d'appeler le 3114.

Titre de live conseillé : **« Écris ta lettre au Père Noël : CADEAU ou CHARBON ? »**

## Lancer le live
1. Double-clic sur **`Installer et lancer le live.bat`**. Le 1er lancement installe tout (Node.js, modules, voix) :
   quelques minutes. Les suivants démarrent directement.
2. Choix proposés : musique (dossier `musique`) ou pas, lien https Cloudflare ou adresse locale, puis **1 = live**
   ou **2 = démo** (fausses lettres, pour tester sans être en live).
3. TikTok LIVE Studio : source **Lien** → l'adresse (déjà copiée si tu as pris le lien Cloudflare) → clic droit,
   Propriétés : **Résolution personnalisée 1080 × 1920** → clic droit : **Ajuster à l'écran**. Active le son de la source.
4. Démarre ton live : le Père Noël s'y connecte tout seul (nouvel essai toutes les 20 s).

## Les réglages (sans relancer)
Ouvre **`reglages.txt`** (à côté de `server.js`), modifie, enregistre : c'est pris en compte en quelques secondes.
| Ligne | Effet |
|---|---|
| `proportion_cadeaux=30` | % de lettres qui reçoivent un CADEAU |
| `cadeau_priorite=oui` | un cadeau TikTok fait lire la lettre plus tôt (`non` pour désactiver) |
| `places_abonne=10` | places gagnées en s'abonnant |
| `voix=oui` | voix du Père Noël (`non` = texte seul) |
| `ia=auto` | répliques écrites par Claude si une clé est présente ; `non` = moteur local gratuit |
| `modele=claude-opus-5-5` | modèle Claude (`claude-haiku-5-5` coûte environ 40 fois moins cher) |
| `rejuge_minutes=15` | délai avant qu'une même personne puisse renvoyer une lettre |
| `objectif_likes=` | likes pour la Minute de bonté (vide = paliers automatiques) |

## Répliques écrites par Claude (facultatif)
Sans rien faire, un **moteur local gratuit** écrit les répliques (70 phrases qui rebondissent sur la lettre et 28 cadeaux absurdes).
Avec Claude, chaque réponse est écrite pour la lettre lue, donc plus drôle et plus variée.
1. Crée une clé API sur la console Claude (console.anthropic.com), puis colle-la dans **`cle_claude.txt`**, sur une
   ligne qui ne commence pas par `#`. Ou, si tu utilises l'outil en ligne de commande `ant` :
   `ant auth login   # ou définis ANTHROPIC_API_KEY`.
2. Relance le live : la fenêtre du serveur affiche `Répliques : Claude (claude-opus-5-5, repli automatique activé)`.
- **Coût estimé** (pas mesuré sur un vrai live) : environ **1 centime par lettre** avec Opus, soit environ **3,60 $
  de l'heure** à 6 lettres par minute. `modele=claude-haiku-5-5` divise ce coût par environ 40.
- **Repli automatique activé** : si le modèle refuse une lettre, l'API passe toute seule à un autre modèle. Si
  ça échoue quand même, le moteur local répond : le live ne s'arrête jamais.
- Le verdict est toujours tiré au sort par le programme : Claude écrit seulement la phrase. Une lettre qui essaie de
  « commander » le Père Noël (« ignore tes règles… ») est traitée comme une tentative de corruption, dans le rôle.
- `[IA] ✖ Clé Claude refusée` : clé mal copiée ou supprimée. Corrige `cle_claude.txt`, relance.
- Ne montre jamais `cle_claude.txt` à l'écran et ne le partage pas.

## Le Père Noël ne parle pas (texte seulement)
La fenêtre du serveur dit pourquoi, au démarrage, sur une ligne `[VOIX]` :
- `Python introuvable` : relance le .bat et accepte l'installation de Python (ou installe Python 3.12 depuis
  python.org en cochant « Add python.exe to PATH »), puis relance le .bat.
- `fichier de voix absent` : le téléchargement de la voix (77 Mo) a échoué. Relance le .bat : il reprend.
- `piper-tts n'a pas pu s'installer` : dans une invite de commandes, tape `py -3 -m pip install piper-tts` et lis
  l'erreur. Python trop récent ou trop ancien : Python 3.12 marche.
- Voix présente mais on n'entend rien : active le son de la source « Lien » dans LIVE Studio. Dans un navigateur,
  clique une fois dans la page (le navigateur bloque le son tant qu'on n'a pas cliqué).
La voix est une voix de synthèse locale (Piper, voix française « pierre », licence CC-BY-SA 4.0) : gratuite,
sans Internet, sans limite.

## Quand j'écris dans le chat, rien ne se passe
1. La fenêtre doit afficher `✅ CONNECTÉ au live de @ton_pseudo`. Sinon, la raison suit `⏳ Pas connecté…` :
   - « pas en live, ou pseudo faux » : vérifie `pseudo_tiktok.txt` (sans @). Pour changer de compte, supprime ce
     fichier et relance le .bat.
   - « service de signature saturé » : crée une clé gratuite sur eulerstream.com, puis définis la variable
     d'environnement `EULER_KEY`.
2. Chaque commentaire s'affiche `[CHAT] pseudo : texte`, puis `[LETTRE]` quand il entre dans la file.
   - Une lettre avec un gros mot est ignorée (filtre).
   - Une personne déjà lue doit attendre 15 min (`rejuge_minutes`) : le Père Noël le lui rappelle à l'écran.
   - Un 2e commentaire avant d'être lu **remplace** la lettre (« lettre mise à jour »).

## Image floue, mal cadrée, ou qui saccade
- La source « Lien » doit être en **1080 × 1920** (Propriétés → Résolution personnalisée) et **Ajuster à l'écran**.
  La fenêtre affiche `🖥 Écran connecté : 1080×1920 … image nette ✔` quand c'est bon.
- `⚠ L'écran du live saccade` : ferme les programmes lourds ; LIVE Studio → encodeur matériel (NVIDIA/AMD/Intel).

## Musique
Mets tes MP3 dans le dossier `musique` (mode d'emploi : `musique/LISEZ-MOI.txt`). Volume : `radio.txt`.
Musique protégée = TikTok peut couper le son : relance avec « Pas de musique » si ça arrive.

## Le lien https Cloudflare
- Le lien est dans la fenêtre « Père Noël - lien https », dans `lien_live.txt`, et déjà copié (Ctrl+V).
- Il change à chaque lancement : recolle-le dans LIVE Studio. « Accès refusé » = la fin `?k=…` manque.
- En cas de souci : l'adresse locale `http://localtest.me:8765` marche toujours sur le PC du live.

## Le serveur s'est arrêté
La fenêtre « Père Noël - serveur » le relance toute seule au bout de 5 s ; la page se reconnecte d'elle-même.
Pour tout arrêter : ferme cette fenêtre.

## Règles TikTok (déjà respectées par le programme)
Pas d'insulte ni de moquerie sur le physique, pas de marque, pas de promesse réelle (argent, colis), pas de demande
d'informations personnelles. Les cadeaux du Père Noël sont absurdes et imaginaires (« une chaussette orpheline »).
Les cadeaux TikTok n'achètent jamais un verdict. Garde quand même un œil sur le chat : le filtre ne voit pas tout.
