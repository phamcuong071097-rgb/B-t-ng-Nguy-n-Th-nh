param([switch]$CheckOnly, [switch]$UseSavedAccount)
$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'
$env:PYTHONIOENCODING = 'utf-8'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
if ($CheckOnly) {
    Write-Host ('Tracking setup OK; process policy: ' + (Get-ExecutionPolicy))
    exit 0
}
if ((Get-TimeZone).BaseUtcOffset.TotalHours -ne 7) { throw 'Can dat mui gio Windows UTC+07:00 de chay dung 06:00 gio Viet Nam.' }
$projectDir = $PSScriptRoot
$privateDir = Join-Path $projectDir '.tracking-private'
$runtimeDir = Join-Path $projectDir '.tracking-runtime'
$pythonExe = Join-Path $runtimeDir 'Scripts/python.exe'
New-Item -ItemType Directory -Force -Path $privateDir | Out-Null
# Keep the encrypted account and diagnostic captures private to this Windows user.
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $privateDir /inheritance:r /grant:r "${identity}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Khong dat duoc quyen thu muc tai khoan.' }
if (-not (Test-Path -LiteralPath $pythonExe)) {
    & python -m venv $runtimeDir
    if ($LASTEXITCODE -ne 0) { throw 'Can cai Python tren Windows truoc khi thiet lap.' }
}
& $pythonExe -c "import importlib.util,importlib.metadata,sys; sys.exit(0 if importlib.util.find_spec('playwright') and importlib.metadata.version('playwright')=='1.65.2' else 1)"
if ($LASTEXITCODE -ne 0) {
    & $pythonExe -m pip install --disable-pip-version-check -r (Join-Path $projectDir 'backend/tracking_requirements.txt')
    if ($LASTEXITCODE -ne 0) { throw 'Chua cai duoc Playwright tu PyPI. Kiem tra Internet.' }
}
if ($UseSavedAccount) {
    if (-not (Test-Path -LiteralPath (Join-Path $privateDir 'credentials.xml'))) { throw 'Chua co tai khoan da luu. Mo Thiet-lap-Tracking.cmd.' }
} else {
    $username = Read-Host 'Tai khoan Tracking.vn'
    $password = Read-Host 'Mat khau Tracking.vn (khong hien thi)' -AsSecureString
    if ([string]::IsNullOrWhiteSpace($username) -or $password.Length -eq 0) { throw 'Tai khoan va mat khau khong duoc de trong.' }
    $credential = [System.Management.Automation.PSCredential]::new($username, $password)
    $credential | Export-Clixml -LiteralPath (Join-Path $privateDir 'credentials.xml')
    Remove-Variable password,credential
}
Write-Host 'Dang kiem tra dang nhap va lay bao cao ngay hom truoc...'
& $pythonExe (Join-Path $projectDir 'backend/tracking_worker.py')
if ($LASTEXITCODE -ne 0) { throw 'Chua tao lich. Kiem tra .tracking-private/status.json va thu lai.' }
$runner = Join-Path $projectDir 'run_tracking.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "' + $runner + '"') -WorkingDirectory $projectDir
$trigger = New-ScheduledTaskTrigger -Daily -At '06:00'
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 15)
$principal = New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
# Uses the signed-in Windows user's DPAPI key; no Windows password is retained.
Register-ScheduledTask -TaskName 'BTNT-Tracking-Daily' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Tracking.vn: lay Tong Km ca Km loi luc 06:00, khong can Codex.' -Force | Out-Null
Write-Host 'Da tao lich Windows BTNT-Tracking-Daily luc 06:00. Co the dong Codex va Chrome; Windows can dang dang nhap.'
