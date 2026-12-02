@echo off
setlocal
cd /d "%~dp0"
echo Installing the classroom system on this computer...
where node >nul 2>nul
if errorlevel 1 goto missing_node
where npm.cmd >nul 2>nul
if errorlevel 1 goto missing_node
node -e "process.exit(Number(process.versions.node.split('.')[0]) < 22 ? 1 : 0)"
if errorlevel 1 goto missing_node
call npm.cmd ci --legacy-peer-deps --ignore-scripts --no-fund
if errorlevel 1 goto install_failed
node local\start.cjs --build-classroom
if errorlevel 1 goto install_failed
echo.
echo Installation complete. Double-click start-local.cmd to open the system.
pause
exit /b 0

:missing_node
echo Install Node.js 22 or newer with npm, then run this file again.
pause
exit /b 1

:install_failed
echo Installation failed. Check the error shown above, then run this file again.
pause
exit /b 1
