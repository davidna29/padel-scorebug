@echo off
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js tidak ditemukan.
  echo   Instal Node.js dulu dari https://nodejs.org, lalu jalankan lagi.
  echo.
  pause
  exit /b 1
)

if "%PORT%"=="" set PORT=3000
start "" http://localhost:%PORT%/
node server.js
pause
