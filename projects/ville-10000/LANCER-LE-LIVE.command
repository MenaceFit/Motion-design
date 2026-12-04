#!/usr/bin/env bash
# La Grande Place — lanceur Mac (double-clic sur LANCER-LE-LIVE.command) et Linux (./lancer-le-live.sh).
# Au premier lancement, installe les modules du live (~110 Mo, connexion internet nécessaire), tout dans ce dossier.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.volta/bin"
if ! command -v node >/dev/null 2>&1 && [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1; fi
fin() { if [ -t 0 ]; then printf '\nAppuie sur Entrée pour fermer cette fenêtre.'; read -r _; fi; }
ouvrir() { if command -v open >/dev/null 2>&1; then open "$1"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$1" >/dev/null 2>&1; fi; }
if ! command -v node >/dev/null 2>&1; then
  echo
  echo "  Node.js n'est pas installé sur cet ordinateur."
  echo "    1. La page de téléchargement va s'ouvrir : prends la version LTS."
  echo "    2. Installe-la, puis double-clique de nouveau sur ce fichier."
  ouvrir "https://nodejs.org/fr/download"
  fin; exit 1
fi
# vérifie TOUS les modules et leur version (ancien node_modules, installation coupée -> réinstallation)
if ! node live/preinstall.mjs --etat; then
  echo
  echo "  Première utilisation : installation des modules du live (~110 Mo, 1 à 5 minutes, connexion internet nécessaire)…"
  echo
  node live/preinstall.mjs || { fin; exit 1; }
  log="$PWD/installation-erreurs.txt"   # dans ce dossier (le disque système est peut-être celui qui est plein)
  installer() { node live/preinstall.mjs --nettoyer && npm ci --omit=dev --no-audit --no-fund --loglevel=error --cache "$PWD/.npm-cache" 2>"$log" && node live/preinstall.mjs --etat; }
  if ! installer && { grep -q ENOSPC "$log" 2>/dev/null || { echo "  Premier essai raté : nettoyage complet et deuxième essai…"; ! installer; }; }; then
    if grep -q ENOSPC "$log" 2>/dev/null; then
      rm -rf .npm-cache node_modules
      node live/preinstall.mjs
      echo "  Le disque s'est rempli pendant l'installation. Les fichiers à moitié installés ont été supprimés."
      echo "  Fais de la place comme indiqué ci-dessus, puis relance."
    else
      cat "$log"
      echo
      echo "  L'installation a échoué. Vérifie ta connexion internet puis relance."
      echo "  Si ça recommence : supprime le dossier node_modules, puis relance."
    fi
    fin; exit 1
  fi
  rm -rf .npm-cache "$log"
  echo "  Installation terminée."
fi
node live/lancer.mjs "$@"
code=$?
fin
exit $code
