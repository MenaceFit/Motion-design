# Script ElevenLabs — la voix du peintre de Londres (live)

Une réplique = un fichier. Le but : à chaque action du peintre, le live joue une réplique de la bonne catégorie, tirée au
hasard, sans répéter la même deux fois de suite. La lecture des fichiers dans le live n'est pas encore branchée : elle se
fait une fois tes fichiers générés.

## Réglages
- **Modèle** : Eleven v3. C'est le modèle qui comprend les balises entre crochets. Avec un autre modèle
  (Multilingual v2, Flash, Turbo), enlève les balises, sinon elles seront lues à voix haute.
- **Voix** : masculine, chaleureuse, joueuse, un peu théâtrale (un artiste de rue qui aime son public). Garde la
  même voix pour toutes les répliques.
- **Stabilité** : « Natural ». Si une réplique sonne mal, régénère-la plutôt que de changer de voix.
- **Format** : MP3 44,1 kHz 128 kbit/s ou plus. Nom exact du fichier ci-dessous (`debut-01.mp3`…), à déposer dans le
  dossier `voix/peintre/` du live.
- **Durée** : chaque réplique doit tenir dans sa durée max (le peintre ne parle pas pendant 10 secondes).
  Si elle dépasse, régénère-la.

À savoir pour TikTok : c'est une voix générée par IA. Ne la présente jamais comme ta vraie voix. Le plus sûr est de
l'indiquer dans le titre ou la description du live (« voix du peintre générée par IA »). Et continue à parler
toi-même : la voix du peintre accompagne ta présence, elle ne la remplace pas.

---

## 1. Il commence un portrait — environ 1 fois sur 2 (durée max 2,5 s)
| Fichier | Texte à coller |
|---|---|
| `debut-01` | `[warmly] À toi maintenant !` |
| `debut-02` | `[softly] Ne bouge plus… [short pause] je te peins !` |
| `debut-03` | `[surprised] Oh, quel beau visage !` |
| `debut-04` | `[excited] Ton portrait arrive !` |
| `debut-05` | `[happy] Installe-toi, c'est ton tour !` |
| `debut-06` | `[curious] Voyons voir… [chuckles] oui, j'ai une idée !` |
| `debut-07` | `[mischievously] Souris… c'est pour la galerie !` |
| `debut-08` | `[excited] Pinceau prêt… on y va !` |

## 2. Il passe aux couleurs — environ 1 fois sur 3 (durée max 2 s)
| Fichier | Texte à coller |
|---|---|
| `couleur-01` | `[curious] Et maintenant… un peu de couleur !` |
| `couleur-02` | `[softly] Là, une touche de lumière…` |
| `couleur-03` | `[happy] Ah, ça prend vie !` |

## 3. Il finit un portrait — environ 7 fois sur 10 (durée max 3 s)
| Fichier | Texte à coller |
|---|---|
| `fin-01` | `[excited] Magnifique !` |
| `fin-02` | `[happy] Et voilà… [short pause] un vrai chef-d'œuvre !` |
| `fin-03` | `[warmly] Superbe, celui-là !` |
| `fin-04` | `[gasps] Oh… [softly] je crois que c'est mon préféré.` |
| `fin-05` | `[chuckles] Brilliant ! Direction la galerie !` |
| `fin-06` | `[dramatically] Encadré… [pause] et accroché !` |
| `fin-07` | `[happy] Tu es superbe ! Va rejoindre la galerie !` |
| `fin-08` | `[laughs] Même le roi n'a pas un portrait pareil !` |

## 4. Croquis de bienvenue, quand la file est vide (durée max 2,5 s)
| Fichier | Texte à coller |
|---|---|
| `croquis-01` | `[warmly] Bienvenue dans mon atelier !` |
| `croquis-02` | `[softly] Petit croquis de bienvenue…` |
| `croquis-03` | `[happy] Un petit dessin pour vous accueillir !` |
| `croquis-04` | `[curious] Et ce portrait-là… [short pause] ce sera peut-être le tien ?` |

## 5. Quand c'est calme — toutes les 14 s environ, s'il ne se passe rien (durée max 4 s)
Ici on invite à commenter, jamais à « s'abonner pour avoir un portrait » (voir les règles TikTok dans
`live/README-LIVE.md`, section 6).
| Fichier | Texte à coller |
|---|---|
| `calme-01` | `[warmly] Écris le mot « moi » dans le chat… et je peins ton portrait !` |
| `calme-02` | `[happy] Bienvenue à Londres, dans mon atelier !` |
| `calme-03` | `[curious] Qui veut son portrait ? [short pause] Écris « moi » dans le chat !` |
| `calme-04` | `[softly] Big Ben veille sur nous… et mon pinceau t'attend.` |
| `calme-05` | `[chuckles] Mes pinceaux s'ennuient… [happy] écris « moi » !` |
| `calme-06` | `[warmly] Nouveaux arrivants, installez-vous ! Ici, chacun a son portrait.` |
| `calme-07` | `[happy] Si tu aimes l'atelier, abonne-toi… on se retrouve bientôt !` |
| `calme-08` | `[mischievously] Un commentaire… [short pause] et ton visage finit dans la galerie !` |

## 6. Quelqu'un envoie un cadeau (durée max 2,5 s)
Remerciement seulement : ne jamais demander d'autres cadeaux ni promettre quelque chose en échange.
| Fichier | Texte à coller |
|---|---|
| `cadeau-01` | `[happy] Merci beaucoup, c'est très gentil !` |
| `cadeau-02` | `[surprised] Oh ! [warmly] Merci, ça me touche !` |
| `cadeau-03` | `[chuckles] Oh, merci ! Tu es adorable !` |

## 7. Feu d'artifice (objectif de likes atteint) (durée max 3 s)
| Fichier | Texte à coller |
|---|---|
| `feu-01` | `[excited] Regardez le ciel de Londres !` |
| `feu-02` | `[gasps] Oh… [excited] que c'est beau !` |
| `feu-03` | `[happy] Merci pour les likes ! [laughs] Big Ben n'en revient pas !` |

## 8. Objectif d'abonnés du live atteint (durée max 3 s)
| Fichier | Texte à coller |
|---|---|
| `objectif-01` | `[excited] Objectif atteint ! [happy] Merci à tous !` |
| `objectif-02` | `[laughs] On l'a fait ! Merci, merci !` |

## 9. Il y a du monde, il accélère (durée max 2,5 s)
| Fichier | Texte à coller |
|---|---|
| `rush-01` | `[excited] Il y a du monde ! [short pause] Je peins plus vite !` |
| `rush-02` | `[breathless] Ouh là… tout le monde veut son portrait !` |

## 10. Bouton panique : il efface tout de suite (durée max 2 s)
Une phrase neutre, qui ne commente pas la photo.
| Fichier | Texte à coller |
|---|---|
| `efface-01` | `[softly] On passe au suivant.` |
| `efface-02` | `[softly] Petit coup de chiffon… et on continue.` |

---

**Total : 43 répliques.** Les règles de déclenchement (« 1 fois sur 2 », « toutes les 14 s »…) sont prévues pour
qu'une même phrase revienne rarement. TikTok exclut de la monétisation les lives « largement passifs et répétitifs » : plus il y a de variantes,
mieux c'est, et ta propre voix reste indispensable.
Tu peux ajouter tes propres répliques en suivant les mêmes noms (`fin-09`, `calme-09`…).

---

## Nouvelles répliques (à générer, puis déposer dans `voix/peintre/` avec ces noms exacts)
Tant qu'un fichier manque, le live affiche la phrase dans la bulle sans la dire. Tu peux les coller **d'une traite**
(une par ligne, `[long pause]` entre deux) et me renvoyer l'audio : je le découpe comme la première fois.

| Fichier | Moment | Texte à coller |
|---|---|---|
| `partage-01` | quelqu'un partage le live | `[excited] Merci pour le partage ! [happy] Plus on est nombreux, plus c'est beau !` |
| `partage-02` | quelqu'un partage le live | `[warmly] Un partage ! [chuckles] Bienvenue aux nouveaux venus !` |
| `partage-03` | quelqu'un partage le live | `[happy] Merci ! Londres entière va venir voir l'atelier !` |
| `abonne-01` | nouvel abonné (remerciement) | `[warmly] Bienvenue dans la famille de l'atelier !` |
| `abonne-02` | nouvel abonné (remerciement) | `[happy] Oh, un nouvel abonné ! [chuckles] Merci beaucoup !` |
| `abonne-03` | nouvel abonné (remerciement) | `[excited] Merci ! Ça me donne envie de peindre encore plus !` |
| `vote-01` | début du vote de couleur | `[curious] À vous de choisir… [short pause] quelle couleur pour l'atelier ? Écrivez-la dans le chat !` |
| `vote-02` | début du vote de couleur | `[mischievously] Petit vote ! [happy] Écrivez votre couleur préférée !` |
| `votefin-01` | résultat du vote | `[excited] Le chat a décidé ! [happy] Nouvelle couleur pour l'atelier !` |
| `votefin-02` | résultat du vote | `[dramatically] Et la couleur gagnante est… [pause] [excited] la voilà !` |
| `record-01` | record de spectateurs | `[gasps] Oh ! [excited] On n'a jamais été aussi nombreux !` |
| `record-02` | record de spectateurs | `[laughs] Record battu ! Bienvenue à tous !` |
| `place-01` | quelqu'un écrit « moi » et entre dans la file | `[warmly] C'est noté ! Ton portrait arrive bientôt, reste avec nous !` |
| `place-02` | quelqu'un écrit « moi » et entre dans la file | `[happy] Je t'ai inscrit ! Ne pars pas, ton tour arrive !` |

### Mini-jeu « Devine le dessin » (à générer aussi)
| Fichier | Moment | Texte à coller |
|---|---|---|
| `devine-01` | début d'une manche « Devine le dessin » | `[excited] À vous de jouer ! [curious] Qu'est-ce que je dessine ?` |
| `devine-02` | début d'une manche « Devine le dessin » | `[mischievously] Devinez mon dessin… [short pause] le plus rapide gagne !` |
| `devine-03` | début d'une manche « Devine le dessin » | `[curious] Hmm… qu'est-ce que ça pourrait bien être ?` |
| `bravo-01` | quelqu'un a trouvé | `[excited] Bravo ! [laughs] Trouvé !` |
| `bravo-02` | quelqu'un a trouvé | `[happy] Quel œil ! Champion !` |
| `bravo-03` | quelqu'un a trouvé | `[surprised] Déjà ? [chuckles] Impressionnant !` |
| `perdu-01` | personne n'a trouvé | `[sighs] Personne ? [chuckles] C'était pourtant facile !` |
| `perdu-02` | personne n'a trouvé | `[mischievously] Trop dur ? On retente tout de suite !` |
| `proche-01` | une réponse presque juste | `[excited] Oh, ça chauffe !` |
| `proche-02` | une réponse presque juste | `[curious] Presque… presque !` |
