@echo off
cd /d "%~dp0"
where git >nul 2>nul || (echo Git is required & pause & exit /b 1)
where py >nul 2>nul
if errorlevel 1 (
 python restore.py
) else (
 py -3 restore.py
)
pause
