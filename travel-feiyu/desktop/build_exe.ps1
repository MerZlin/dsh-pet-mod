<#
.SYNOPSIS
打包旅行肥鱼 Windows 独立版 TravelFeiyu.exe（零 petcore 依赖，解压即玩）。
#>
param(
    [string]$PyInstaller = "pyinstaller",
    [string]$Version = "2.1.0"
)

$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
Push-Location $here
try {
    & $PyInstaller --noconfirm --clean "travel_feiyu.spec"
    if ($LASTEXITCODE -ne 0) { throw "PyInstaller failed with exit code $LASTEXITCODE" }

    $distDir = Join-Path $here "dist\TravelFeiyu"
    $zipPath = Join-Path $here "dist\TravelFeiyu-windows-x64-v$Version.zip"
    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
    Compress-Archive -Path $distDir -DestinationPath $zipPath -CompressionLevel Optimal
    Write-Host "Built standalone package: $zipPath" -ForegroundColor Green
} finally {
    Pop-Location
}
