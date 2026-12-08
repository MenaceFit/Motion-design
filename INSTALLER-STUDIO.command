#!/bin/bash
# Faith Studio : installation (macOS / Linux) — double-clic sur macOS
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null; then
  echo "Python 3 introuvable : installe-le depuis https://www.python.org/downloads/ puis relance."; read -r; exit 1
fi
python3 -m venv .venv && source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install --upgrade -r studio/requirements.txt || { echo "Échec de l'installation."; read -r; exit 1; }
python -c "import static_ffmpeg; static_ffmpeg.add_paths()"
echo; echo "Installation terminée. Double-clique sur LANCER-STUDIO.command"; read -r
