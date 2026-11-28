---
name: comments-ingest
description: Transforme des commentaires bruts (data/comments.json) en registre d'habitants — nettoyage des pseudos (emojis, longueur max 16, liens), doublons, modération des insultes, détection de métier et de couleur, numéros d'habitant stables attribués dans l'ordre d'arrivée. À utiliser avant chaque épisode d'une série participative (« La Ville des 10 000 ») ou pour tout traitement de pseudos de commentaires.
---

# comments-ingest — des commentaires aux habitants

Code : `projects/ville-10000/shared/ingest.mjs` (fonctions pures), CLI `scripts/ingest.mjs`,
données métiers/couleurs `shared/metiers.mjs`.

## Format d'entrée (`data/comments.json`)
```json
[
  { "pseudo": "lucas_92", "texte": "lucas_92 boulanger", "date": "2026-11-29T10:12:00Z" }
]
```
Si `pseudo` manque, le premier mot de `texte` est utilisé. Le fichier peut contenir tout l'historique :
l'ingestion est **idempotente** (un pseudo déjà habitant est ignoré).

## Règle absolue
Aucun faux habitant. Seuls les commentaires réels deviennent des personnages. Jamais de pseudo inventé,
« pour remplir », ni de test laissé dans `data/`. Les tests se font dans un dossier temporaire
(`--comments /tmp/x.json --registry /tmp/r.json --rejected /tmp/j.json`).

## Pipeline
1. **Tri** par `date` croissante (puis ordre du fichier) ⇒ premier arrivé = plus petit numéro.
2. **Nettoyage** `cleanPseudo` : NFKC ; retire largeur nulle/bidi, emojis (`\p{Extended_Pictographic}`,
   modificateurs, composants), `@` initial ; garde lettres (accents inclus), chiffres, `_ . -`, espaces
   simples ; rejette liens (`http`, `www`, `.com/.fr/…`) ; rejette si < 2 graphèmes ; tronque à
   **16 graphèmes** (`15 + …`).
3. **Modération** `moderate` sur le pseudo ET le texte : forme repliée (minuscules, sans accents, leet
   `0→o 1→i 3→e 4→a 5→s 7→t @→a $→s`, lettres répétées réduites). Mots courts comparés au **mot entier**
   (`pute`, `pd`, `fdp`, `con`… — évite « député ») ; insultes/slurs longs en sous-chaîne (`connard`,
   `salope`, `encule`…). Tout rejet est journalisé dans `data/rejected.json` avec la raison → relecture
   humaine possible (faux positifs).
4. **Doublons** : clé `dedupKey` = minuscules sans accents ni séparateurs (`Lucas_92` = `lucas.92`).
5. **Détection** dans le texte (pseudo retiré) : couleur d'abord (expressions de 2 mots prioritaires :
   « bleu ciel », « bleu marine »), puis métier par synonymes (22 métiers, `boulangère`, `dev`, `flic`…).
6. **Attribution** : `n = taille du registre + 1`, `episode = N` (épisode en cours). Append-only : un
   numéro n'est jamais réattribué. Plafond 10 000.

## Utilisation
```bash
node scripts/ingest.mjs --episode 2            # met à jour data/residents.json + data/rejected.json
node scripts/ingest.mjs --dry                  # aperçu sans écrire
npm run episode -- --numero 2                  # ingestion incluse
```
Sortie console : `+3 habitant(s) · 2 écarté(s) · total 3 / 10 000` puis la liste.

## Test de référence (vérifié, sur données de test hors dépôt)
| Entrée | Résultat |
|---|---|
| `nina` / « nina, infirmière, bleu ciel stp » (10:11) | N°1 · infirmier · bleu ciel (date la plus ancienne) |
| `lucas_92` / « lucas_92 boulanger » | N°2 · boulanger |
| `@Mïa.Rose🌸` / « … DJ en violet » | N°3 `Mïa.Rose` · dj · violet |
| `LUCAS.92` | écarté : doublon |
| `c0nnard_du_93` | écarté : contenu insultant |
| `député_jean` / « pompier rouge » | accepté (pas de faux positif « pute ») · pompier · rouge |
| `unpseudovraimenttroplongpourlaville` | `unpseudovraimen…` |
| `🔥🔥` | écarté : vide après nettoyage |
| `www.spam.com` | écarté : lien |
| `violette` / « violette » | accepté, sans couleur (le pseudo n'est pas lu comme « violet ») |
Relancer l'ingestion sur le même fichier : `+0 habitant(s)`.

## Limites connues
La liste d'insultes n'est pas exhaustive (FR/EN courants) : relire `data/rejected.json` et les nouveaux
pseudos avant publication. Un pseudo peut être offensant sans mot interdit — la validation humaine reste
la dernière étape.
