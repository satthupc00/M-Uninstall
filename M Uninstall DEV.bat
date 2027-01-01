@echo off
rem Mo M Uninstall ban DEV, chay thang tu code
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" call npm install
start "" "node_modules\electron\dist\electron.exe" .
