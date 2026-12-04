# Script voix off ElevenLabs — Vidéo n°1 « La ville est vide »

Objectif : faire comprendre en 20 s « **commente ton pseudo + abonne-toi** → ton personnage apparaît dans la ville ».
Durée totale de voix ≈ 15 s sur 20 s : la musique et les sons respirent entre les phrases.

## Réglages conseillés
- **Modèle** : Eleven v3 (c'est lui qui comprend les balises d'émotion entre crochets, en anglais : `[whispers]`,
  `[excited]`… ; les pauses se font avec « … » et les sauts de ligne). Avec un autre
  modèle (Multilingual v2, Flash), **supprime les balises** : elles seraient lues à voix haute.
- **Voix** : française native, chaleureuse, ton de conteur complice, 25–35 ans. Garde la même voix pour toute la série.
- **Stabilité** : « Natural » (≈ 0,5). Trop bas = voix instable ; trop haut = voix monotone.
- **Vitesse** : 1,0 à 1,05. Si une réplique dépasse sa durée max, régénère-la un peu plus vite plutôt que de couper le texte.
- **Format** : WAV 44,1/48 kHz, ou MP3 192 kbit/s minimum.

## Méthode recommandée : 1 fichier par réplique
Génère chaque ligne séparément et nomme le fichier `v1.mp3` … `v7.mp3` (ou `.wav`). Dépose-les dans
`projects/ville-10000/voix/video-01/`. Le pipeline coupe les silences, cale chaque réplique sur sa frame, vérifie
qu'elle tient dans sa durée max et baisse la musique sous la voix. Il suffit ensuite de lancer
`npm run episode -- --numero 1 --remix` : l'image déjà rendue est réutilisée, seul le son est refait (≈ 2 min).

| Fichier | Début | Durée max | Ce qu'on voit | Texte à coller dans ElevenLabs |
|---|---|---|---|---|
| `v1` | 0,1 s | 1,5 s | lampadaire qui grésille, nuit | `[whispers] Cette ville est vide.` |
| `v2` | 1,4 s | 2,1 s | la caméra recule, la ville déserte, compteur 0 | `Zéro habitant…… sur dix mille.` |
| `v3` | 3,7 s | 3,0 s | un emplacement clignote, le fantôme « TON PSEUDO » apparaît | `[curious] Commente ton pseudo… et ton personnage apparaît ici.` |
| `v4` | 7,2 s | 3,4 s | bouton S'ABONNER → ABONNÉ, la fenêtre s'allume | `[warmly] Abonne-toi… ta fenêtre s'allume. Tu vis ici.` |
| `v5` | 11,1 s | 3,6 s | boulanger → DJ → pompier | `[excited] Ajoute ton métier : boulanger… DJ… pompier.` |
| `v6` | 15,3 s | 2,9 s | plan large, halo devant la maison n°1 | `Le premier qui commente devient l'habitant numéro un.` |
| `v7` | 18,3 s | 1,7 s | retour au lampadaire, bouton S'ABONNER | `[softly] Abonne-toi pour te voir demain.` |

## Variante : une seule prise
Si tu préfères générer tout d'un coup, colle le bloc ci-dessous. Envoie-moi le fichier : je le découpe aux silences
et je recale chaque phrase (déjà fait pour Teddy).

```
[whispers] Cette ville est vide.

Zéro habitant…… sur dix mille.

[curious] Commente ton pseudo… et ton personnage apparaît ici.

[warmly] Abonne-toi… ta fenêtre s'allume. Tu vis ici.

[excited] Ajoute ton métier : boulanger… DJ… pompier.

Le premier qui commente devient l'habitant numéro un.

[softly] Abonne-toi pour te voir demain.
```

## Pourquoi ces formulations
- « Commente ton pseudo… et ton personnage apparaît » : c'est vrai pour chaque commentaire réel (règle : aucun faux habitant).
- « Abonne-toi pour te voir demain » : l'abonnement sert à **voir** son personnage arriver dans les prochains épisodes,
  ce n'est pas un ticket d'entrée. On ne peut pas vérifier qui s'abonne à partir des commentaires. Et TikTok
  classe les « fausses incitations à suivre » parmi les contenus exclus du fil Pour toi (source : guide FYF cité par
  post2all.com, je n'ai pas pu ouvrir la page officielle de TikTok). Une promesse vraie et tenue évite ce piège.
