@echo off
title Free Gemini ChatBot
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [ERROR] Node.js not found.
  echo  Please install Node.js 18 or newer from https://nodejs.org/
  echo.
  pause
  exit /b 1
)
cd /d "%~dp0"
echo.
echo  Starting ChatBot server...
echo  It will open in your browser automatically.
echo  Close this window (or press Ctrl+C) to stop the server.
echo.
start "" powershell -NoProfile -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:15425'"
node server.js
pause
