#!/bin/bash
cd "$(dirname "$0")"
[ -f .venv/bin/activate ] && source .venv/bin/activate
export PYTHONUTF8=1
echo "Mise à jour du téléchargeur (yt-dlp)…"
python3 -m pip install -q -U "yt-dlp[default]" >/dev/null 2>&1
python3 studio/app.py
