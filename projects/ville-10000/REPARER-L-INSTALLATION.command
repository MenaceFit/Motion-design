#!/usr/bin/env bash
# Réparer : supprime les modules installés puis relance le live (qui réinstalle tout proprement).
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.volta/bin"
echo "  Suppression des modules installés (node_modules)…"
node live/preinstall.mjs --nettoyer 2>/dev/null || rm -rf node_modules .npm-cache
exec ./LANCER-LE-LIVE.command "$@"
