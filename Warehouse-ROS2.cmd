@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
    echo Node.js 22.18 or newer is required.
    pause
    exit /b 1
)
node.exe warehouse-server.mjs --open
if errorlevel 1 pause
