@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0.local\runtime\node\node.exe" set "PATH=%~dp0.local\runtime\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 set "PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
node local\stop.cjs
if errorlevel 1 pause
