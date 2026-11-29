@echo off
rem La Grande Place - lanceur Windows : double-clic. Au premier lancement, installe les modules (internet requis).
setlocal
cd /d "%~dp0"
title La Grande Place - live TikTok
where node >nul 2>nul
if errorlevel 1 goto pasdenode
if not exist "node_modules\sharp\package.json" goto installer
if not exist "node_modules\tiktok-live-connector\package.json" goto installer

:lancer
node "live\lancer.mjs" %*
echo.
pause
exit /b 0

:installer
echo.
echo  Premiere utilisation : installation des modules, 2 a 5 minutes.
echo  Il faut une connexion internet. Ne ferme pas cette fenetre.
echo.
call npm ci --no-audit --no-fund
if errorlevel 1 goto echec
goto lancer

:echec
echo.
echo  L'installation a echoue. Verifie ta connexion internet puis relance ce fichier.
echo  Si ca recommence : supprime le dossier node_modules, puis relance.
echo.
pause
exit /b 1

:pasdenode
echo.
echo  Node.js n'est pas installe sur cet ordinateur.
echo    1. La page de telechargement va s'ouvrir : prends la version LTS.
echo    2. Installe-la : Suivant, Suivant, Terminer.
echo    3. Double-clique de nouveau sur LANCER-LE-LIVE.bat
echo.
start "" "https://nodejs.org/fr/download"
pause
exit /b 1
