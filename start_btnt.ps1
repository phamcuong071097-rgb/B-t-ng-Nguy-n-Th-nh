$ErrorActionPreference = 'Stop'
$projectDir = $PSScriptRoot
$portableNode = Get-ChildItem -LiteralPath (Join-Path $projectDir '.node-runtime') -Directory -Filter 'node-v*-win-x64' | Sort-Object Name -Descending | Select-Object -First 1
if (-not $portableNode) { throw 'Chua co Node portable trong .node-runtime.' }
$nodeExe = Join-Path $portableNode.FullName 'node.exe'
Set-Location -LiteralPath $projectDir
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
foreach ($dir in @('database','backups','.tracking-private')) {
    $target = Join-Path $projectDir $dir
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    & icacls.exe $target /inheritance:r /grant:r "${identity}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Khong dat duoc quyen thu muc du lieu.' }
}
try {
    $health = Invoke-RestMethod -Uri 'http://127.0.0.1:5001/api/auth/health' -TimeoutSec 2
    if ($health.ok -and $null -ne $health.setupRequired) { Write-Host 'BTNT dang chay. Mo http://127.0.0.1:5001/index.html'; exit 0 }
} catch {}
Write-Host 'Mo trinh duyet tai http://127.0.0.1:5001/index.html'
& $nodeExe (Join-Path $projectDir 'backend/erp_api.mjs')
exit $LASTEXITCODE
