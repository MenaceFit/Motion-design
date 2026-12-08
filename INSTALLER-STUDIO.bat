@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === Faith Studio : installation ===
set PY=python
where py >nul 2>nul
if %errorlevel%==0 set PY=py -3
%PY% --version >nul 2>nul || (
  echo Python est introuvable. Installe-le depuis https://www.python.org/downloads/
  echo en cochant "Add python.exe to PATH", puis relance ce fichier.
  pause & exit /b 1
)
%PY% -m pip install --upgrade pip
%PY% -m pip install --upgrade -r studio\requirements.txt || (echo Echec de l'installation. & pause & exit /b 1)
%PY% -c "import static_ffmpeg; static_ffmpeg.add_paths()"
echo.
echo Installation terminee. Double-clique sur LANCER-STUDIO.bat
pause
