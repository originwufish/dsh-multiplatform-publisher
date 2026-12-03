# 把本仓库的 skill/ 同步到 DSH 安装目录
# 用法：pwsh -File skill/scripts/install-skill.ps1 [-Target <dir>] [-DryRun]
param(
  [string]$Target = "$env:USERPROFILE\Doubao\skills\project-multiplatform-publisher",
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Join-Path $here '..'

if (-not (Test-Path (Join-Path $src 'SKILL.md'))) {
  Write-Error "找不到 SKILL.md：$src"
  exit 2
}

$skipGit = Join-Path $src '.git'
$skipModules = Join-Path $src 'node_modules'
$filter = { $_.FullName -notlike "$skipGit*" -and $_.FullName -notlike "$skipModules*" }
$files = @(Get-ChildItem $src -Recurse -File -Force | Where-Object $filter)

Write-Host "源：$src（$($files.Count) 个文件）"
Write-Host "目标：$Target"

if ($DryRun) { Write-Host '[DryRun] 未写盘'; exit 0 }

New-Item -ItemType Directory -Path $Target -Force | Out-Null
Copy-Item (Join-Path $src '*') $Target -Recurse -Force

$installed = @(Get-ChildItem $Target -Recurse -File -Force | Where-Object $filter).Count
if ($installed -ne $files.Count) {
  Write-Error "同步后文件数不一致：源 $($files.Count)，目标 $installed"
  exit 1
}
Write-Host "已同步 $installed 个文件"
