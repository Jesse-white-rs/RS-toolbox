# RS-Toolbox 开发环境一键启动
# 顺序：后端(Flask 1494) -> 前端(Vite 1495) -> Electron
# 说明：Electron 开发态不会自动拉起后端（见 electron/services/backend.js），后端必须手动启动

$ErrorActionPreference = 'Stop'

# 上溯到项目根（脚本位于 .codebuddy/skills/rs-toolbox-dev-env/scripts/）
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$root = Resolve-Path (Join-Path $scriptDir '..\..\..\..')

Write-Host "项目根: $root"

# 1) 后端（新窗口，便于看日志）
$backendCmd = "cd '$root\backend\src'; & '$root\backend\venv\Scripts\python.exe' seller_pc_helper_backend.py; Read-Host '后端已停止，按回车退出'"
Start-Process powershell -ArgumentList '-NoExit', '-Command', $backendCmd

# 2) 前端 Vite（新窗口）
$feCmd = "cd '$root\frontend'; npm run dev"
Start-Process powershell -ArgumentList '-NoExit', '-Command', $feCmd

# 3) 等待 Vite 端口 1495 就绪
Write-Host '等待前端 Vite (localhost:1495) 就绪...'
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
  if (Test-NetConnection -ComputerName localhost -Port 1495 -InformationLevel Quiet -WarningAction SilentlyContinue) {
    $ready = $true
    break
  }
  Start-Sleep -Seconds 2
}
if (-not $ready) {
  Write-Warning 'Vite 未在 120s 内就绪，请检查 frontend 日志。Electron 未启动。'
  exit 1
}

# 4) Electron（新窗口）
$elCmd = "cd '$root\electron'; npm run dev"
Start-Process powershell -ArgumentList '-NoExit', '-Command', $elCmd

Write-Host '开发环境已全部启动：后端(1494) / 前端(1495) / Electron'
