@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto missing
node -e "const [a,b]=process.versions.node.split('.').map(Number);if(a<22||(a===22&&b<13))process.exit(1)" || goto missing
node --disable-warning=ExperimentalWarning scripts/fast-local.mjs --open
if errorlevel 1 pause
exit /b
:missing
echo Install Node.js 22.13 or newer, then open this file again.
pause
exit /b 1
