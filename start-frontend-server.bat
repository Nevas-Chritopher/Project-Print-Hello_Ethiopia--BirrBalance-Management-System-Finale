@echo off
setlocal

REM BirrBalance frontend startup for Windows Task Scheduler
REM Keep this file in the project root beside the "frontend" folder.

set "PROJECT_DIR=%~dp0"
set "FRONTEND_DIR=%PROJECT_DIR%frontend"
set "LOG_DIR=%PROJECT_DIR%logs"
set "LOG_FILE=%LOG_DIR%\frontend.log"

if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

echo [%date% %time%] Frontend startup requested.>> "%LOG_FILE%"

if not exist "%FRONTEND_DIR%\package.json" (
    echo [%date% %time%] ERROR: Frontend package.json was not found at "%FRONTEND_DIR%".>> "%LOG_FILE%"
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [%date% %time%] ERROR: npm was not found in PATH for this Windows account.>> "%LOG_FILE%"
    exit /b 1
)

cd /d "%FRONTEND_DIR%"
if errorlevel 1 (
    echo [%date% %time%] ERROR: Could not change to frontend directory.>> "%LOG_FILE%"
    exit /b 1
)

echo [%date% %time%] Running: npm run dev -- --host 0.0.0.0>> "%LOG_FILE%"
call npm run dev -- --host 0.0.0.0 >> "%LOG_FILE%" 2>&1
set "EXIT_CODE=%ERRORLEVEL%"

echo [%date% %time%] Frontend process exited with code %EXIT_CODE%.>> "%LOG_FILE%"
exit /b %EXIT_CODE%
