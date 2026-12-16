@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules\electron\dist\electron.exe" (
  echo HeySolvely dependencies are missing.
  echo Run npm install in this folder first.
  pause
  exit /b 1
)

call npm run dev
if not "%ERRORLEVEL%"=="0" (
  echo.
  echo The local preview stopped with exit code %ERRORLEVEL%.
  pause
)
