@echo off
rem La Grande Place - lanceur Windows : double-clic. Au premier lancement, installe les modules du live (~110 Mo, internet requis).
rem Tout (modules + telechargements) reste dans ce dossier : rien n'est ecrit sur C: si le dossier est sur un autre disque.
setlocal
cd /d "%~dp0"
title La Grande Place - live TikTok
where node >nul 2>nul
if %errorlevel% neq 0 goto pasdenode
rem verifie TOUS les modules et leur version (un ancien node_modules ou une installation coupee -> reinstallation)
node "live\preinstall.mjs" --etat
if %errorlevel% neq 0 goto installer

:lancer
node "live\lancer.mjs" %*
echo.
pause
exit /b 0

:installer
echo.
echo  Premiere utilisation : installation des modules du live, environ 110 Mo, 1 a 5 minutes.
echo  Il faut une connexion internet. Ne ferme pas cette fenetre.
echo.
node "live\preinstall.mjs"
if %errorlevel% neq 0 goto findisque
rem journal d'erreurs dans CE dossier (le disque C: est peut-etre celui qui est plein)
set "NPMLOG=%~dp0installation-erreurs.txt"
rem npm renvoie parfois un code NEGATIF (ex. -4055 disque plein) : "if errorlevel 1" ne le voit pas, d'ou "neq 0"
rem on repart TOUJOURS de zero : ancien node_modules supprime avant l'installation
node "live\preinstall.mjs" --nettoyer
call npm ci --omit=dev --no-audit --no-fund --loglevel=error --cache "%~dp0.npm-cache" 2> "%NPMLOG%"
if %errorlevel% neq 0 goto reessai
node "live\preinstall.mjs" --etat
if %errorlevel% neq 0 goto reessai
goto installok

:reessai
findstr /c:"ENOSPC" "%NPMLOG%" >nul 2>nul
if %errorlevel% equ 0 goto pleinpendant
echo  Premier essai rate : nettoyage complet et deuxieme essai...
node "live\preinstall.mjs" --nettoyer
call npm cache clean --force --cache "%~dp0.npm-cache" >nul 2>nul
call npm ci --omit=dev --no-audit --no-fund --loglevel=error --cache "%~dp0.npm-cache" 2> "%NPMLOG%"
if %errorlevel% neq 0 goto echec
node "live\preinstall.mjs" --etat
if %errorlevel% neq 0 goto echec

:installok
rmdir /s /q "%~dp0.npm-cache" >nul 2>nul
del "%NPMLOG%" >nul 2>nul
echo  Installation terminee.
goto lancer

:echec
echo.
findstr /c:"ENOSPC" "%NPMLOG%" >nul 2>nul
if %errorlevel% equ 0 goto pleinpendant
type "%NPMLOG%"
echo.
echo  L'installation a echoue. Verifie ta connexion internet puis relance ce fichier.
echo  Si ca recommence : supprime le dossier node_modules, puis relance.
echo.
pause
exit /b 1

:pleinpendant
rmdir /s /q "%~dp0.npm-cache" >nul 2>nul
rmdir /s /q "%~dp0node_modules" >nul 2>nul
node "live\preinstall.mjs"
echo.
echo  Le disque s'est rempli pendant l'installation. Les fichiers a moitie installes ont ete supprimes.
echo  Fais de la place comme indique ci-dessus, puis relance ce fichier.
echo.
pause
exit /b 1

:findisque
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
