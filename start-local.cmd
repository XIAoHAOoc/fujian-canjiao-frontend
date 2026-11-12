@echo off
setlocal
cd /d "%~dp0"
echo Starting the local teaching system. Please keep this window open.
echo Checking Node.js and project files...
where node >nul 2>nul
if errorlevel 1 set "PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found.
  pause
  exit /b 1
)
if not exist "node_modules\mysql2\package.json" (
  echo Project dependencies are missing. Install them using pnpm 8 first.
  pause
  exit /b 1
)
node local\start.cjs
if errorlevel 1 pause
