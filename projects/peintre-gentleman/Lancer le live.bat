@echo off
title Le Peintre Gentleman
cd /d "%~dp0"
rem 1) serveur (lit le live TikTok, gere la file, enregistre les promos)
start "Peintre - serveur" /min cmd /k "node server.js %* >> live.log 2>&1"
rem 1b) alertes sur le telephone (appli ntfy) : paliers d'abonnes, live termine, chute des spectateurs
start "Peintre - alertes" /min cmd /k "node alertes.js 50 >> alertes.log 2>&1"
timeout /t 2 /nobreak >nul
rem 2) affichage : dans TikTok LIVE Studio, source "Lien" -> http://localhost:8765
rem (fenetre Chrome desactivee : LIVE Studio affiche la page via la source "Lien" http://localhost:8765)
rem start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="%LOCALAPPDATA%\PeintreGentleman" --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --window-position=0,0 --window-size=620,1080 --app=http://localhost:8765
