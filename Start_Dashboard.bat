@echo off
echo Starting Environmental Monitoring Dashboard...
echo.
echo Running local server to bypass CORS restrictions for JSON files.
echo Please leave this window open while using the dashboard.
echo.
"%~dp0node_extract\node-v20.10.0-win-x64\node.exe" "%~dp0server.js"
pause
