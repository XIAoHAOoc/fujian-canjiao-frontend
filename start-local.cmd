@echo off
setlocal
cd /d "%~dp0"
echo Starting the local teaching system. Please keep this window open.
echo Checking Node.js and project files...
if exist "%~dp0.local\runtime\node\node.exe" set "PATH=%~dp0.local\runtime\node;%PATH%"
where node >nul 2>nul
if not errorlevel 1 node -e "process.exit(require('node:buffer').SlowBuffer ? 0 : 1)" >nul 2>nul
if errorlevel 1 (
  set "PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
)
node -e "process.exit(require('node:buffer').SlowBuffer ? 0 : 1)" >nul 2>nul
if errorlevel 1 (
  echo A compatible Node.js runtime was not found. Install Node.js 24 LTS and try again.
  pause
  exit /b 1
)
if not exist "node_modules\mysql2\package.json" (
  echo Project dependencies are missing. See the installation section in the project guide.
  if exist "install-classroom.cmd" echo Double-click install-classroom.cmd first.
  pause
  exit /b 1
)
node local\start.cjs %*
set "start_result=%errorlevel%"
if "%~1"=="" (
  pause
) else if not "%start_result%"=="0" (
  pause
)
exit /b %start_result%
