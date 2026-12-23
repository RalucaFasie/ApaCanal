@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Este necesar Node.js 24 LTS. Descarca de la https://nodejs.org/
 pause
 exit /b 1
)
node admin.mjs setup admin_demo
if errorlevel 1 (
 pause
 exit /b 1
)
echo.
echo Deschide in browser http://127.0.0.1:8080
echo Pastreaza fereastra deschisa. Ctrl+C opreste serverul.
node server.mjs
pause
