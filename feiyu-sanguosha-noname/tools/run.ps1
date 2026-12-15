param(
    [ValidateSet('Play', 'Setup', 'Build', 'Sync', 'Verify')][string]$Mode = 'Play',
    [string]$Pnpm = $env:FEIYU_PNPM,
    [string]$Python = 'python'
)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$engine = Join-Path $project '_upstream\engine'
$interface = Join-Path $project '_upstream\interface'
$exportRoot = Join-Path $project 'export\FeiyuSanguosha'
$executable = Join-Path $exportRoot 'FeiyuSanguosha.exe'
$artifacts = Join-Path $project 'artifacts'
New-Item -ItemType Directory -Force -Path $artifacts | Out-Null
if ($Mode -eq 'Play') {
    if (-not (Test-Path -LiteralPath $executable)) { throw 'Build first: tools/run.ps1 -Mode Setup, then -Mode Build.' }
    # This is the interactive game window, not a background helper.
    Start-Process -FilePath $executable -WorkingDirectory $exportRoot | Out-Null
    exit 0
}
if ($Mode -eq 'Verify') {
    $env:FEIYU_VERIFY_OUTPUT = Join-Path $artifacts 'native-play'
    $runner = Start-Process -FilePath $executable -ArgumentList '--feiyu-verify' -WorkingDirectory $exportRoot -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput (Join-Path $artifacts 'native-play.out.log') -RedirectStandardError (Join-Path $artifacts 'native-play.err.log')
    Get-Content -LiteralPath (Join-Path $artifacts 'native-play.out.log')
    Get-Content -LiteralPath (Join-Path $artifacts 'native-play.err.log')
    exit $runner.ExitCode
}
if ($Mode -in @('Setup', 'Build')) {
    $localTools = Join-Path $project '.cache\toolchain.json'
    if (-not $Pnpm -and (Test-Path -LiteralPath $localTools)) { $Pnpm = (Get-Content -LiteralPath $localTools -Raw | ConvertFrom-Json).pnpm }
    if (-not $Pnpm) { $Pnpm = (Get-Command pnpm.cmd -ErrorAction Stop).Source }
    if (-not (Test-Path -LiteralPath $Pnpm)) { throw 'Supply -Pnpm <pnpm.cmd> or set FEIYU_PNPM.' }
}
$originalPath = $env:PATH
try {
    if ($Pnpm) { $env:PATH = (Split-Path -Parent $Pnpm) + ';' + $env:PATH }
    if ($Mode -eq 'Setup') {
        & $Python (Join-Path $PSScriptRoot 'bootstrap.py')
        if ($LASTEXITCODE -ne 0) { throw 'Pinned source restore failed.' }
        foreach ($directory in @($engine, $interface)) {
            Push-Location $directory
            try { & $Pnpm install --frozen-lockfile --ignore-scripts --store-dir (Join-Path $project '.cache\pnpm-store') }
            finally { Pop-Location }
            if ($LASTEXITCODE -ne 0) { throw 'Dependency install failed.' }
        }
        & $Python (Join-Path $PSScriptRoot 'install_electron.py')
        if ($LASTEXITCODE -ne 0) { throw 'Electron checksum/install failed.' }
        exit 0
    }
    if ($Mode -eq 'Build') {
        $env:NONAME_BUILD_COMMIT = 'c73270948d72949aa80009536b9fd5400767d091'
        $env:NONAME_BUILD_CHANNEL = 'test'
        Push-Location $engine
        try { & $Pnpm -F noname... build }
        finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'Engine build failed.' }
        Push-Location $interface
        try { & $Pnpm build }
        finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'Interface build failed.' }
    }
    $arguments = @((Join-Path $PSScriptRoot 'assemble.mjs'))
    if ($Mode -eq 'Sync') { $arguments += '--sync-only' }
    & node @arguments
    if ($LASTEXITCODE -ne 0) { throw 'Independent package assembly failed.' }
}
finally { $env:PATH = $originalPath }
