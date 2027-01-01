@echo off
chcp 65001 >nul
title M Uninstall DEV
cd /d "%~dp0"
echo Đang lấy code mới nhất từ GitHub...
git pull --ff-only || echo Chưa lấy được code mới, chạy bằng code đang có trên máy.
set "EL=node_modules\electron\dist\electron.exe"
if exist "%EL%" "%EL%" . --quit
ping -n 3 127.0.0.1 >nul
fc /b package-lock.json node_modules\.mu-lock >nul 2>&1 && if exist "%EL%" goto run
echo Đang cài những thứ còn thiếu...
call npm install --no-save --no-audit --no-fund
if errorlevel 1 (
  echo Cài bị lỗi, chụp màn hình này gửi Claude nhé.
  pause
  exit /b 1
)
copy /y package-lock.json node_modules\.mu-lock >nul
:run
start "" "%EL%" .
