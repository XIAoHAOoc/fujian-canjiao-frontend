@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  set "PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js before starting this project.
  pause
  exit /b 1
)

if not exist "node_modules\next\dist\bin\next" (
  echo Project dependencies are missing. Run pnpm install first.
  pause
  exit /b 1
)

set "NODE_ENV=development"
set "basePath=/app"
set "assetPrefix=/app"
set "NEXT_TELEMETRY_DISABLED=1"

echo Frontend URL: http://127.0.0.1:8080/app
echo Login and business features require the original backend services.
node node_modules\next\dist\bin\next dev next -p 8080 -H 127.0.0.1
if errorlevel 1 pause
