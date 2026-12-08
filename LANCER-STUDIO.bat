@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PYTHONUTF8=1
set PY=python
where py >nul 2>nul
if %errorlevel%==0 set PY=py -3
echo Mise a jour du telechargeur (yt-dlp)...
%PY% -m pip install -q -U "yt-dlp[default]" >nul 2>nul
%PY% studio\app.py
pause
