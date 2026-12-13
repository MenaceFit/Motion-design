#!/usr/bin/env bash
# La Tour des 10 000 : même installation et même menu (1 à 5) que le live, pour le jeu de la tour.
cd "$(dirname "$0")" || exit 1
exec ./LANCER-LE-LIVE.command --scene tour "$@"
