$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$OutputEncoding = [Text.UTF8Encoding]::new($false)
$projectDir = $PSScriptRoot
$runtime = Get-ChildItem -LiteralPath (Join-Path $projectDir '.node-runtime') -Directory -Filter 'node-v*-win-x64' | Sort-Object Name -Descending | Select-Object -First 1
if (-not $runtime) { throw 'Chua co Node portable.' }
$privateDirs = @('database','backups','.tracking-private')
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
foreach ($dir in $privateDirs) {
    $target = Join-Path $projectDir $dir
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    & icacls.exe $target /inheritance:r /grant:r "${identity}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Khong dat duoc quyen thu muc du lieu.' }
}
$username = Read-Host 'Tai khoan Admin dau tien'
$displayName = Read-Host 'Ten hien thi'
$secret = Read-Host 'Mat khau (toi thieu 12 ky tu, khong hien thi)' -AsSecureString
$secretAgain = Read-Host 'Nhap lai mat khau' -AsSecureString
$first = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
$second = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secretAgain)
try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($first)
    if ($password -cne [Runtime.InteropServices.Marshal]::PtrToStringBSTR($second)) { throw 'Hai mat khau khong khop.' }
    @{username=$username;displayName=$displayName;password=$password} | ConvertTo-Json -Compress | & (Join-Path $runtime.FullName 'node.exe') (Join-Path $projectDir 'backend/seed_admin.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'Chua tao duoc tai khoan.' }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($first)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($second)
    Remove-Variable password,secret,secretAgain -ErrorAction SilentlyContinue
}
