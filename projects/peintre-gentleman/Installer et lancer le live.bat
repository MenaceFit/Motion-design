@echo off
rem ===========================================================================
rem  Le Peintre Gentleman : installe les dependances puis lance le live.
rem  A placer dans le dossier du projet (a cote de server.js), puis double-clic.
rem  1er lancement : verifie Node.js (18 ou plus), installe les modules npm,
rem  installe pillow + numpy si Python est la, demande ton pseudo TikTok.
rem  Lancements suivants : demarre directement.
rem ===========================================================================
setlocal
title Le Peintre Gentleman - installation et lancement
cd /d "%~dp0"
echo.
echo  ==========================================================
echo    LE PEINTRE GENTLEMAN - installation et lancement du live
echo  ==========================================================
echo.

rem ---------- 0) bon dossier ?
if not exist "server.js" goto :mauvais_dossier
if not exist "public\index.html" goto :mauvais_dossier

rem ---------- 1) Node.js 18 ou plus
where node >nul 2>&1
if errorlevel 1 goto :pas_de_node
node -e "process.exit(+process.versions.node.split('.')[0]>=18?0:1)" >nul 2>&1
if errorlevel 1 goto :node_trop_vieux
for /f "delims=" %%v in ('node -v') do echo  [OK] Node.js %%v
goto :npm

:node_trop_vieux
echo  [!] Node.js est trop ancien : il faut la version 18 ou plus.
goto :installer_node
:pas_de_node
echo  [!] Node.js n'est pas installe.
:installer_node
where winget >nul 2>&1
if errorlevel 1 goto :node_manuel
choice /c ON /n /m "     L'installer maintenant (version LTS) ? O = oui, N = non : "
if errorlevel 2 goto :node_manuel
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
echo.
echo  Node.js est installe. FERME cette fenetre puis relance ce fichier :
echo  Windows doit d'abord recharger le chemin de Node.js.
goto :fin_pause
:node_manuel
echo      Installe "Node.js LTS" depuis https://nodejs.org puis relance ce fichier.
start "" "https://nodejs.org/fr/download"
goto :fin_erreur

rem ---------- 2) modules npm (tiktok-live-connector, ws)
:npm
if not exist "node_modules\tiktok-live-connector\package.json" goto :npm_installer
if not exist "node_modules\ws\package.json" goto :npm_installer
echo  [OK] Dependances Node deja installees
goto :python
:npm_installer
echo  ... installation des dependances npm : 1 a 2 minutes ...
if exist "package-lock.json" call npm ci --no-audit --no-fund
if not exist "node_modules\tiktok-live-connector\package.json" call npm install --no-audit --no-fund
if not exist "node_modules\tiktok-live-connector\package.json" goto :npm_echec
if not exist "node_modules\ws\package.json" goto :npm_echec
echo  [OK] Dependances Node installees
goto :python
:npm_echec
echo  [X] Echec de l'installation des dependances npm.
echo      Verifie ta connexion Internet, puis relance ce fichier.
goto :fin_erreur

rem ---------- 3) clips promo automatiques (facultatifs)
rem  server.js enregistre un clip par heure et lance promo.py : il faut Python + pillow + numpy,
rem  ffmpeg, la cle ELEVENLABS_API_KEY et la police Poppins-Bold. S'il manque quelque chose,
rem  les clips sont desactives (PROMO_MAX=0) : le live, lui, marche sans.
:python
set "PROMOS=1"
python -c "import sys" >nul 2>&1
if errorlevel 1 goto :pas_de_python
python -c "import PIL, numpy" >nul 2>&1
if not errorlevel 1 goto :python_ok
echo  ... installation de pillow et numpy pour les clips promo ...
python -m pip install --user --quiet --disable-pip-version-check pillow numpy
python -c "import PIL, numpy" >nul 2>&1
if errorlevel 1 goto :python_libs_ko
:python_ok
echo  [OK] Python + pillow + numpy
goto :ffmpeg
:pas_de_python
echo  [i] Python absent : clips promo desactives.
set "PROMOS=0"
goto :ffmpeg
:python_libs_ko
echo  [i] pillow ou numpy non installes : clips promo desactives.
set "PROMOS=0"
:ffmpeg
where ffmpeg >nul 2>&1
if not errorlevel 1 goto :cle_elevenlabs
echo  [i] ffmpeg absent : clips promo desactives. Facultatif : winget install Gyan.FFmpeg
set "PROMOS=0"
:cle_elevenlabs
if defined ELEVENLABS_API_KEY goto :police
echo  [i] Cle ELEVENLABS_API_KEY non definie : clips promo desactives.
set "PROMOS=0"
:police
if exist "%LOCALAPPDATA%\Microsoft\Windows\Fonts\Poppins-Bold.ttf" goto :promos_bilan
echo  [i] Police Poppins-Bold non installee pour ton compte : clips promo desactives.
set "PROMOS=0"
:promos_bilan
if "%PROMOS%"=="1" echo  [OK] Clips promo automatiques actifs
if "%PROMOS%"=="0" set "PROMO_MAX=0"

rem ---------- 4) ton pseudo TikTok (garde dans pseudo_tiktok.txt ; supprime ce fichier pour en changer)
:pseudo
set "TT_USER="
if exist "pseudo_tiktok.txt" set /p TT_USER=<"pseudo_tiktok.txt"
if defined TT_USER goto :pseudo_lu
echo.
set /p "TT_USER=  Ton pseudo TikTok, sans le @ : "
if not defined TT_USER goto :pseudo
if "%TT_USER%"=="TON_PSEUDO_TIKTOK" goto :pseudo
>"pseudo_tiktok.txt" echo %TT_USER%
:pseudo_lu
if "%TT_USER:~0,1%"=="@" set "TT_USER=%TT_USER:~1%"
echo  [OK] Compte TikTok : @%TT_USER%

rem ---------- 5) alertes telephone (facultatif : il faut ntfy_sujet.txt, voir LISEZMOI_POUR_CLAUDE.md)
set "ALERTES=0"
if not exist "ntfy_sujet.txt" goto :alertes_non
if not exist "alertes.js" goto :alertes_non
rem  alertes.js a le pseudo ecrit en dur : une seule fois, il apprend a lire TT_USER
node -e "const fs=require('fs');let t=fs.readFileSync('alertes.js','utf8');const o=`const USER = 'TON_PSEUDO_TIKTOK'`;if(t.includes(o)){fs.writeFileSync('alertes.js',t.replace(o,`const USER = process.env.TT_USER || 'TON_PSEUDO_TIKTOK'`));console.log('  [OK] alertes.js lit maintenant ton pseudo')}"
set "ALERTES=1"
echo  [OK] Alertes telephone actives (ntfy)
goto :port
:alertes_non
echo  [i] Alertes telephone desactivees (pas de ntfy_sujet.txt) : facultatif.

rem ---------- 6) le serveur ne tourne pas deja ?
:port
node -e "require('net').connect(8765,'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))" >nul 2>&1
if errorlevel 1 goto :menu
echo.
echo  [!] Le port 8765 est deja utilise : le serveur du peintre tourne peut-etre deja.
echo      Ferme la fenetre "Peintre - serveur" (ou "Peintre - demo"), puis relance ce fichier.
goto :fin_erreur

rem ---------- 7) choix du decor (le dernier choix est garde dans scene.txt)
:menu
set "SCENE=paris"
if exist "scene.txt" set /p SCENE=<"scene.txt"
set "DEF=1"
if /i "%SCENE%"=="arc" set "DEF=2"
echo.
echo   Decor du live :
echo   [1] Paris - tour Eiffel
echo   [2] Champs-Elysees - Arc de Triomphe en 3D
choice /c 12 /n /t 15 /d %DEF% /m "  Ton choix : 1 ou 2 (le dernier choix tout seul dans 15 s) : "
if errorlevel 2 (set "SCENE=arc") else (set "SCENE=paris")
>"scene.txt" echo %SCENE%
if /i "%SCENE%"=="arc" if not exist "public\assets\arc\arc_nuit.jpg" (
  echo  [!] Fichiers du decor 3D absents : public\assets\arc. Decor de Paris utilise.
  set "SCENE=paris"
)
echo  [OK] Decor : %SCENE%

rem ---------- 7b) musique : les morceaux du dossier musique, son seul (pas de clip), ou rien (dernier choix garde)
if not exist "musique" mkdir "musique"
set "RADIO_CHOIX=1"
if exist "radio_choix.txt" set /p RADIO_CHOIX=<"radio_choix.txt"
if not "%RADIO_CHOIX%"=="2" set "RADIO_CHOIX=1"
set "NB_MUS=0"
for %%F in ("musique\*.mp3" "musique\*.m4a" "musique\*.aac" "musique\*.ogg" "musique\*.opus" "musique\*.wav" "musique\*.flac") do set /a NB_MUS+=1
echo.
echo   Musique du live (son seul, aucun clip a l'ecran) :
echo   [1] Musique : les morceaux du dossier musique - %NB_MUS% fichier(s)
echo   [2] Pas de musique
choice /c 12 /n /t 15 /d %RADIO_CHOIX% /m "  Ton choix : 1 ou 2 (le dernier choix tout seul dans 15 s) : "
if errorlevel 2 (set "RADIO_CHOIX=2") else (set "RADIO_CHOIX=1")
>"radio_choix.txt" echo %RADIO_CHOIX%
set "RADIO="
if "%RADIO_CHOIX%"=="2" set "RADIO=non"
if "%RADIO_CHOIX%"=="2" echo  [OK] Pas de musique
if "%RADIO_CHOIX%"=="1" if not "%NB_MUS%"=="0" echo  [OK] Musique : %NB_MUS% morceaux en aleatoire et en boucle. [!] Musique protegee : TikTok peut couper le son ou restreindre le live ; si ca arrive, relance avec le choix 2.
if "%RADIO_CHOIX%"=="1" if "%NB_MUS%"=="0" (
  echo  [!] Le dossier musique est vide : mets-y tes MP3 ^(ta liste : musique\playlist.txt^). Le dossier va s'ouvrir.
  echo      Tu peux les ajouter pendant le live : ils seront pris en compte tout seuls.
  start "" "%CD%\musique"
)

rem ---------- 7c) adresse de la page pour LIVE Studio : lien https Cloudflare ou adresse locale (dernier choix garde)
set "LIEN_CHOIX=1"
if exist "lien_choix.txt" set /p LIEN_CHOIX=<"lien_choix.txt"
if not "%LIEN_CHOIX%"=="2" set "LIEN_CHOIX=1"
echo.
echo   Adresse de la page pour la source "Lien" de LIVE Studio :
echo   [1] Lien https Cloudflare - gratuit, copie tout seul, nouveau a chaque lancement
echo   [2] Adresse locale http://localtest.me:8765
choice /c 12 /n /t 15 /d %LIEN_CHOIX% /m "  Ton choix : 1 ou 2 (le dernier choix tout seul dans 15 s) : "
if errorlevel 2 (set "LIEN_CHOIX=2") else (set "LIEN_CHOIX=1")
>"lien_choix.txt" echo %LIEN_CHOIX%
if "%LIEN_CHOIX%"=="1" echo  [OK] Lien https Cloudflare : il s'affichera dans la fenetre "Peintre - lien https"
if "%LIEN_CHOIX%"=="2" echo  [OK] Adresse locale http://localtest.me:8765
if exist "lien_live.txt" del /q "lien_live.txt"

rem ---------- 8) lancement
echo.
echo   [1] Lancer le live TikTok de @%TT_USER%
echo   [2] Tester sans live : mode demo, s'ouvre dans le navigateur
choice /c 12 /n /t 15 /d 1 /m "  Ton choix : 1 ou 2 (1 tout seul dans 15 s) : "
if errorlevel 2 goto :demo

:live
rem  serveur relance tout seul s'il s'arrete (plantage, coupure) : la page se reconnecte d'elle-meme
if "%LIEN_CHOIX%"=="1" start "Peintre - lien https" cmd /k node lien.js
start "Peintre - serveur" cmd /k "for /l %%i in (0,0,1) do (node server.js & echo. & echo  [!] Serveur arrete - redemarrage dans 5 s - ferme cette fenetre pour tout arreter & timeout /t 5 /nobreak >nul)"
if "%ALERTES%"=="1" start "Peintre - alertes" /min cmd /k "node alertes.js 50 >> alertes.log 2>&1"
echo.
echo  Le serveur demarre dans la fenetre "Peintre - serveur".
echo.
echo  Dans TikTok LIVE Studio :
echo    1. Ajouter une source : Lien
if "%LIEN_CHOIX%"=="1" (
  echo    2. Adresse : le lien https de la fenetre "Peintre - lien https"
  echo       ^(deja copie : fais Ctrl+V^). Il change a chaque lancement : recolle-le a chaque live.
) else (
  echo    2. Adresse : http://localtest.me:8765
)
echo    3. Clic droit sur la source, Proprietes : Resolution personnalisee 1080 x 1920
echo       puis clic droit : Ajuster a l'ecran (PAS "Remplir l'ecran" : image floue)
echo    4. Demarre ton live : le peintre s'y connecte tout seul (nouvel essai toutes les 20 s).
echo    5. Son : active le son de la source Lien (voix du gentleman, pinceau, musique).
echo.
echo  La fenetre "Peintre - serveur" te dit tout :
echo    - "CONNECTE au live" puis une ligne [CHAT] pour chaque commentaire recu ;
echo    - "Ecran connecte : 1080x1920 ... image nette" si le cadrage est bon,
echo      sinon un avertissement avec le reglage a corriger (image floue).
echo  Aide : DEPANNAGE.md
echo.
echo  Pour tout arreter : ferme les fenetres "Peintre - serveur" et "Peintre - lien https".
goto :fin

:demo
if "%LIEN_CHOIX%"=="1" start "Peintre - lien https" cmd /k node lien.js
start "Peintre - demo" cmd /k node server.js --demo
timeout /t 2 /nobreak >nul
start "" "http://localhost:8765"
echo.
echo  Mode demo : faux commentaires et faux abonnes, rien n'est envoye sur TikTok.
if "%LIEN_CHOIX%"=="1" echo  Le lien https de test est dans la fenetre "Peintre - lien https".
echo  Pour arreter : ferme la fenetre "Peintre - demo".
goto :fin

:mauvais_dossier
echo  [X] Ce fichier doit etre dans le dossier du projet, a cote de server.js.
echo      Dezippe d'abord le projet, copie ce fichier dans le dossier
echo      "peintre-gentleman", puis double-clique dessus.
goto :fin_erreur

:fin
echo.
echo  Tu peux fermer cette fenetre.
timeout /t 30 >nul
exit /b 0
:fin_pause
echo.
pause
exit /b 0
:fin_erreur
echo.
pause
exit /b 1
