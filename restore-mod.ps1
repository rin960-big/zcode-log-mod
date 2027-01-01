# 滚木开机动画 mod：还原脚本
# 流程：确认当前是修改版 → 等待 ZCode 完全退出 → 用备份换回原版 → 重新启动 ZCode
$ErrorActionPreference = "Stop"

$resources = Join-Path $env:LOCALAPPDATA "Programs\ZCode\resources"
$exe       = Join-Path $env:LOCALAPPDATA "Programs\ZCode\ZCode.exe"
$target    = Join-Path $resources "app.asar"
$backup    = Join-Path $resources "app.asar.orig"
$modHash   = "ef1f3985d905f3675b3a6b58b30840463d180a1a8cfa3127b18bada64b065a6a"

function Get-Sha256([string]$p) { return (Get-FileHash -Algorithm SHA256 -Path $p).Hash.ToLower() }

Write-Host "=== 滚木开机动画 mod 还原 ===" -ForegroundColor Cyan
if (-not (Test-Path $target)) { throw "找不到 ZCode 的 app.asar：$target" }

$current = Get-Sha256 $target
if ($current -ne $modHash) {
  Write-Host "当前的 app.asar 不是修改版（可能已经还原过，或者 ZCode 已更新覆盖），不需要还原。" -ForegroundColor Yellow
  exit 0
}
if (-not (Test-Path $backup)) {
  throw "找不到备份文件 app.asar.orig，无法还原。可以重新安装 ZCode 来恢复原版。"
}

Write-Host ""
Write-Host "  >>> 请现在完全退出 ZCode（如果缩到托盘了，也要在托盘里退出）<<<"
Write-Host "  >>> 脚本会自动等待，还原后自动重新打开 ZCode <<<"
Write-Host ""
while (Get-Process -Name "ZCode" -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 500 }
Start-Sleep -Seconds 1

Copy-Item $backup $target -Force
Write-Host "已还原原版 app.asar（备份文件保留，方便以后再装回去）。" -ForegroundColor Green

Write-Host ""
Write-Host "正在启动 ZCode..." -ForegroundColor Cyan
Start-Process $exe
Write-Host "完成。" -ForegroundColor Green
