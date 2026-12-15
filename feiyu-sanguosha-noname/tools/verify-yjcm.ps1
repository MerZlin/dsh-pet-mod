param(
    [ValidateSet('longnight','longnight-ui','longnight-scenarios','longnight-retreat','longnight-run','skins','ai-brawl','baizhan-expansion','baizhan-hidden-boss','baizhan','baizhan-run','baizhan-ui','baizhan-scenarios','fuqin-hex-ui','fuqin-hex-scenarios','fuqin-endgame','fuqin-ui','workshop','audit','scenarios','fish','fuqin-skills','fuqin-adapters','fuqin','fuqin-flow','chibi-flow','chibi-portrait','chibi-compat','gallery','chibi-a','chibi-b','chibi-audit','match','all')][string]$Case = 'all',
    [string[]]$Generals = @(),
    [string]$Output
)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $project 'export/FeiyuSanguosha/FeiyuSanguosha.exe'
if (-not $Output) { $Output = Join-Path $project ('artifacts/yjcm/run-' + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
$Output = [System.IO.Path]::GetFullPath($Output)
New-Item -ItemType Directory -Force -Path $Output | Out-Null
if (-not $Generals.Count) {
    $roster = Get-Content (Join-Path $project 'extension/target-roster.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    $Generals = @($roster.entries | Where-Object { $_.requested -or $_.implementation -ne 'reuse' } | ForEach-Object engine_id)
}
$original = @{}
foreach ($key in @('FEIYU_VERIFY_CASE','FEIYU_VERIFY_GENERAL','FEIYU_VERIFY_OUTPUT')) { $original[$key] = [Environment]::GetEnvironmentVariable($key) }
$results = @()
try {
    $cases = if ($Case -eq 'all') { @('longnight-ui','longnight-scenarios','longnight-retreat','skins','baizhan-expansion','baizhan','baizhan-ui','baizhan-scenarios','fuqin-hex-ui','fuqin-hex-scenarios','fuqin-endgame','fuqin-ui','workshop','audit','scenarios','fish','fuqin-skills','fuqin-adapters','fuqin','fuqin-flow','chibi-flow','chibi-portrait','chibi-compat','gallery','chibi-a','chibi-b','chibi-audit','match') } else { @($Case) }
    foreach ($kind in $cases) {
        $targets = if ($kind -eq 'match') { $Generals } elseif ($kind -eq 'workshop') { @('feiyu_chibi_qun_fish','feiyu_blue_fish') } elseif ($kind -in @('fish','baizhan','baizhan-run')) { @('feiyu_blue_fish') } elseif ($kind -eq 'chibi-portrait') { @('feiyu_chibi_qun_doro') } else { @('feiyu_yjcm_weicaozhang') }
        foreach ($id in $targets) {
            $label = if ($kind -in @('match','workshop')) { $kind + '-' + $id } else { $kind }
            $env:FEIYU_VERIFY_CASE = $kind
            $env:FEIYU_VERIFY_GENERAL = $id
            $env:FEIYU_VERIFY_OUTPUT = Join-Path $Output $label
            $stdout = Join-Path $Output ($label + '.out.log')
            $stderr = Join-Path $Output ($label + '.err.log')
            $process = Start-Process -FilePath $exe -ArgumentList '--feiyu-verify' -WindowStyle Hidden -PassThru -Wait -RedirectStandardOutput $stdout -RedirectStandardError $stderr
            $results += @{ case=$kind; general=$id; exitCode=$process.ExitCode; output=$env:FEIYU_VERIFY_OUTPUT }
            $results | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $Output 'results.json') -Encoding utf8
            Get-Content -LiteralPath $stdout
            if ($process.ExitCode -ne 0) { Get-Content -LiteralPath $stderr }
        }
    }
}
finally {
    foreach ($key in $original.Keys) { [Environment]::SetEnvironmentVariable($key, $original[$key]) }
}
if (@($results | Where-Object exitCode -ne 0).Count) { exit 1 }
