@echo off
setlocal
cd /d "%~dp0"
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Instal Node.js 24 dari https://nodejs.org/ lalu buka file ini lagi.
  pause
  exit /b 1
)
if not exist "node_modules\.cutloom-ready" (
  echo Menyiapkan Cutloom. Koneksi internet diperlukan untuk instalasi pertama.
  call npm ci
  if errorlevel 1 goto failed
  type nul > "node_modules\.cutloom-ready"
)
set CUTLOOM_OPEN=1
call npm start
if errorlevel 1 goto failed
exit /b 0
:failed
echo Cutloom gagal dijalankan. Lihat pesan di atas atau buka README.md.
pause
exit /b 1
