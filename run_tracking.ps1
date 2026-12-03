param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$pythonExe = Join-Path $PSScriptRoot '.tracking-runtime/Scripts/python.exe'
if (-not (Test-Path -LiteralPath $pythonExe)) { exit 2 }
if ($CheckOnly) { & $pythonExe (Join-Path $PSScriptRoot 'backend/tracking_worker.py') --check-env }
else { & $pythonExe (Join-Path $PSScriptRoot 'backend/tracking_worker.py') }
exit $LASTEXITCODE
