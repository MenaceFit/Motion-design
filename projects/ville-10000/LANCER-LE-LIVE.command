#!/usr/bin/env bash
# La Grande Place — lanceur Mac (double-clic sur LANCER-LE-LIVE.command) et Linux (./lancer-le-live.sh).
# Au premier lancement, installe les modules (connexion internet nécessaire).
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
if [ ! -f node_modules/sharp/package.json ] || [ ! -f node_modules/tiktok-live-connector/package.json ]; then
  echo
  echo "  Première utilisation : installation des modules (2 à 5 minutes, connexion internet nécessaire)…"
  echo
  if ! npm ci --no-audit --no-fund; then
    echo
    echo "  L'installation a échoué. Vérifie ta connexion internet puis relance."
    echo "  Si ça recommence : supprime le dossier node_modules, puis relance."
    fin; exit 1
  fi
fi
node live/lancer.mjs "$@"
code=$?
fin
exit $code
