@echo off
setlocal

set "APP_DIR=%~dp0.."
set "WEB_URL=http://127.0.0.1:5173"

cd /d "%APP_DIR%"
if errorlevel 1 (
  echo Failed to enter "%APP_DIR%".
  pause
  exit /b 1
)

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 5; Start-Process '%WEB_URL%'"

echo Starting Claude Web dev server...
echo.
npm run dev

echo.
echo Claude Web dev server stopped.
pause
