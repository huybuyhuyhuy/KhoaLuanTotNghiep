@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title BenFashion - Start Local App

echo ============================================
echo   BEN FASHION - START LOCAL APP
echo ============================================
echo.
echo Starting backend and frontend in parallel...
echo.

start "BenFashion Server" cmd /k "cd /d %~dp0server && npm.cmd run dev"
start "BenFashion Frontend" cmd /k "cd /d %~dp0frontend && npm.cmd run dev"

echo.
echo Ready:
echo   Frontend: http://localhost:5173/
echo   Backend : http://localhost:5000/api/health
echo.
pause
