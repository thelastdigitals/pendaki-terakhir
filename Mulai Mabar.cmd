@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Pasang Node.js di komputer yang menjadi tuan rumah, lalu buka kembali file ini.
 pause
 exit /b
)
node host.cjs
pause
