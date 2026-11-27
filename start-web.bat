@echo off
setlocal
cd /d "%~dp0"

if exist "SourceCode\web\node_modules" goto check_catalog
echo [1/3] Installing frontend dependencies...
call pnpm --dir SourceCode/web install
if errorlevel 1 goto fail

:check_catalog
if exist "SourceCode\web\public\data\catalog.json" goto start_dev
echo [2/3] Syncing podcast catalog and media...
node SourceCode/pipeline/sync-site.mjs
if errorlevel 1 goto fail

:start_dev
echo [3/3] Starting BeingPodcast web server at http://127.0.0.1:24200 ...
if "%~1"=="--no-open" (
  call pnpm --dir SourceCode/web run dev
) else (
  call pnpm --dir SourceCode/web run dev -- --open
)
if errorlevel 1 goto fail
goto :eof

:fail
echo Failed to start BeingPodcast frontend.
if not "%~1"=="--no-open" pause
exit /b 1
