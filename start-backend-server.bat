@echo off
setlocal

REM BirrBalance backend startup for Windows Task Scheduler
REM Keep this file in the project root beside the "backend" folder.

set "PROJECT_DIR=%~dp0"
set "BACKEND_DIR=%PROJECT_DIR%backend"
set "LOG_DIR=%PROJECT_DIR%logs"
set "LOG_FILE=%LOG_DIR%\backend.log"

if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

echo [%date% %time%] Backend startup requested.>> "%LOG_FILE%"

if not exist "%BACKEND_DIR%\package.json" (
    echo [%date% %time%] ERROR: Backend package.json was not found at "%BACKEND_DIR%".>> "%LOG_FILE%"
    exit /b 1
)

if not exist "%BACKEND_DIR%\.env" (
    echo [%date% %time%] ERROR: backend\.env is missing. Configure it before starting the server.>> "%LOG_FILE%"
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [%date% %time%] ERROR: npm was not found in PATH for this Windows account.>> "%LOG_FILE%"
    exit /b 1
)

cd /d "%BACKEND_DIR%"
if errorlevel 1 (
    echo [%date% %time%] ERROR: Could not change to backend directory.>> "%LOG_FILE%"
    exit /b 1
)

echo [%date% %time%] Running: npm run dev>> "%LOG_FILE%"
call npm run dev >> "%LOG_FILE%" 2>&1
set "EXIT_CODE=%ERRORLEVEL%"

echo [%date% %time%] Backend process exited with code %EXIT_CODE%.>> "%LOG_FILE%"
exit /b %EXIT_CODE%
