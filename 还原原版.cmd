@echo off
chcp 65001 >nul
title 还原 ZCode 原版
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0restore-mod.ps1"
echo.
pause
