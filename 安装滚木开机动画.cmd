@echo off
chcp 65001 >nul
title 安装滚木开机动画 mod
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0apply-mod.ps1"
echo.
pause
