@echo off
rem Reparer : supprime les modules installes puis relance le live (qui reinstalle tout proprement).
cd /d "%~dp0"
title Reparer l installation du live
echo.
echo  Suppression des modules installes (node_modules)...
node "live\preinstall.mjs" --nettoyer
if exist "node_modules" rmdir /s /q "node_modules"
echo  Reinstallation complete puis lancement du live.
call "%~dp0LANCER-LE-LIVE.bat" %*
