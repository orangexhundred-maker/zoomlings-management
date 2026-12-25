@echo off
cd /d "%~dp0"
call npm install || goto fail
call npm run dist || goto fail
explorer dist
exit /b
:fail
echo Build failed. Check that Node.js LTS is installed and you are online.
pause
