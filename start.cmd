@echo off
rem CapyPlanner launcher: start Docker if needed, bring the stack up, open the app.
rem One click from the Desktop shortcut; safe to run when the stack is already up.
setlocal
cd /d "%~dp0"

rem WEB_PORT in .env is 3000; change both if you change it.
set "URL=http://127.0.0.1:3000"
set "DOCKER_DESKTOP=%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"

docker info >nul 2>&1
if errorlevel 1 (
  if not exist "%DOCKER_DESKTOP%" (
    echo Docker Desktop not found at "%DOCKER_DESKTOP%".
    pause
    exit /b 1
  )
  echo Starting Docker Desktop...
  start "" "%DOCKER_DESKTOP%"
)

echo Waiting for the Docker engine...
set /a tries=0
:wait_engine
docker info >nul 2>&1
if not errorlevel 1 goto engine_ready
set /a tries+=1
if %tries% geq 90 (
  echo Docker did not start within 3 minutes.
  pause
  exit /b 1
)
rem ping, not timeout: timeout.exe fails when stdin is redirected.
ping -n 3 127.0.0.1 >nul
goto wait_engine
:engine_ready

echo Starting CapyPlanner...
docker compose up -d
if errorlevel 1 (
  echo "docker compose up -d" failed. Scroll up for the error.
  pause
  exit /b 1
)

echo Waiting for %URL% ...
set /a tries=0
:wait_web
curl -s -o nul "%URL%"
if not errorlevel 1 goto open
set /a tries+=1
if %tries% geq 90 (
  echo The app did not answer within 3 minutes. Check "docker compose logs web".
  pause
  exit /b 1
)
ping -n 3 127.0.0.1 >nul
goto wait_web

:open
start "" "%URL%"
exit /b 0
