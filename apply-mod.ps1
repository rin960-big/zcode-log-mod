# 滚木开机动画 mod：安装脚本
# 流程：校验文件 → 等待 ZCode 完全退出 → 备份原 app.asar → 换入修改版 → 重新启动 ZCode
$ErrorActionPreference = "Stop"

$resources = Join-Path $env:LOCALAPPDATA "Programs\ZCode\resources"
$exe       = Join-Path $env:LOCALAPPDATA "Programs\ZCode\ZCode.exe"
$target    = Join-Path $resources "app.asar"
$backup    = Join-Path $resources "app.asar.orig"
$modded    = Join-Path $PSScriptRoot "dist\app.asar"

# 制作 mod 时对应的 ZCode 4.2.4 原版 / 修改版指纹
$origHash = "5fb193e313783182c77cf826fd2a01915ae8f1db72b83a6c68f74fb3cc30fd6d"
$modHash  = "ef1f3985d905f3675b3a6b58b30840463d180a1a8cfa3127b18bada64b065a6a"

function Get-Sha256([string]$p) { return (Get-FileHash -Algorithm SHA256 -Path $p).Hash.ToLower() }
function Wait-ZCodeExit {
  Write-Host ""
  Write-Host "  >>> 请现在完全退出 ZCode（如果缩到托盘了，也要在托盘里退出）<<<"
  Write-Host "  >>> 脚本会自动等待，装好后自动重新打开 ZCode <<<"
  Write-Host ""
  while (Get-Process -Name "ZCode" -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 500 }
  Start-Sleep -Seconds 1
}

Write-Host "=== 滚木开机动画 mod 安装 ===" -ForegroundColor Cyan
if (-not (Test-Path $target)) { throw "找不到 ZCode 的 app.asar：$target" }

Write-Host "校验当前安装..."
$current = Get-Sha256 $target
if ($current -eq $modHash) {
  Write-Host "修改版已经装好了，不需要重复安装。" -ForegroundColor Yellow
  exit 0
}
if ($current -ne $origHash) {
  throw "当前的 app.asar 和制作 mod 时的版本不一致（ZCode 可能已经更新过）。为了不把程序弄坏，已中止。需要对新版重新制作 mod。"
}

if (-not (Test-Path $modded)) {
  Write-Host "未找到本地 dist\app.asar，正在基于本机原版现场构建..." -ForegroundColor Cyan
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "缺少 Node.js 环境：请先安装 Node.js（https://nodejs.org/），再重新运行本脚本。"
  }
  $buildScript = Join-Path $PSScriptRoot "tools\build-mod.js"
  & node $buildScript $target $modded
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $modded)) {
    throw "现场构建 dist\app.asar 失败，已中止安装。"
  }
}

Write-Host "校验修改版文件..."
if ((Get-Sha256 $modded) -ne $modHash) { throw "dist\app.asar 校验失败，文件可能损坏，已中止。" }

Wait-ZCodeExit

try {
  if (-not (Test-Path $backup)) {
    Copy-Item $target $backup
    Write-Host "已备份原版 -> app.asar.orig" -ForegroundColor Green
  } else {
    Write-Host "备份已存在：app.asar.orig" -ForegroundColor DarkGray
  }
  Copy-Item $modded $target -Force
  Write-Host "已安装修改版。" -ForegroundColor Green
} catch {
  Write-Host "安装失败：$_" -ForegroundColor Red
  Write-Host "正在尝试还原原版..."
  if (Test-Path $backup) { Copy-Item $backup $target -Force; Write-Host "已还原。" -ForegroundColor Yellow }
  throw
}

Write-Host ""
Write-Host "正在启动 ZCode..." -ForegroundColor Cyan
Start-Process $exe
Write-Host "完成！开机时应该能看到滚木滚过来了。" -ForegroundColor Green
