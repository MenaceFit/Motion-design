# Musiques des comptes « faith edits »

Dépose ici les musiques tristes à utiliser (mp3, wav, m4a, aac, flac, ogg) :
- `chretien/` → compte chrétien
- `musulman/` → compte musulman

`tools/faith_edit.py` prend les morceaux en rotation (une vidéo = un morceau, ordre mélangé mais
reproductible). Par défaut il démarre chaque morceau sur sa **section la plus intense** (mesure
de loudness momentanée, souvent le refrain / le drop). Pour imposer un départ, ajoute `@secondes`
au nom du fichier : `piano_triste@42.mp3` démarre à 42 s.

Les fichiers audio de ces dossiers sont **ignorés par git** (droits d'auteur) : ils restent sur
ta machine / dans la session.

Si aucun morceau n'est présent, l'outil génère une musique triste **originale** (piano lent +
nappe, `tools/music_gen.py --mood sad`). Pour la portée TikTok, le mieux reste souvent d'ajouter
le son tendance directement dans l'app (option `--audio none` ou `--audio original`).
