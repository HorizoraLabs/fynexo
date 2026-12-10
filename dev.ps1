<#
.SYNOPSIS
  Fynexo unified dev / build / test shortcut script.

.EXAMPLES
  .\dev.ps1                   # Smart UI build (only if ui/ changed) + cargo run
  .\dev.ps1 -ForceUi          # Force rebuild all UI pages + cargo run
  .\dev.ps1 -Build            # Smart UI build + cargo build
  .\dev.ps1 -Release          # Full UI build + cargo build --release
  .\dev.ps1 -Test             # UI typecheck + verify_frontend.js + cargo test
  .\dev.ps1 -Ui               # Start Vite hot-reload dev server (default: newtab)
  .\dev.ps1 -Ui -Page settings # Start Vite hot-reload for Settings page
#>
param(
    [switch]$Build,
    [switch]$Release,
    [switch]$Test,
    [switch]$Ui,
    [switch]$ForceUi,
    [string]$Page = "newtab"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RepoRoot

function Test-UiNeedsBuild {
    $pages = @("downloads", "bookmarks", "history", "newtab", "settings", "blocked", "hud")
    $oldestDist = $null
    foreach ($p in $pages) {
        $distFile = Join-Path $RepoRoot "ui\dist\$p.html"
        if (-not (Test-Path $distFile)) { return $true }
        $t = (Get-Item $distFile).LastWriteTimeUtc
        if ($null -eq $oldestDist -or $t -lt $oldestDist) { $oldestDist = $t }
    }
    $srcDirs = @("ui\src", "ui\entries")
    foreach ($d in $srcDirs) {
        $full = Join-Path $RepoRoot $d
        if (Test-Path $full) {
            $newer = Get-ChildItem -Path $full -Recurse -File | Where-Object { $_.LastWriteTimeUtc -gt $oldestDist } | Select-Object -First 1
            if ($null -ne $newer) { return $true }
        }
    }
    foreach ($f in @("ui\package.json", "ui\pnpm-lock.yaml", "ui\vite.config.ts", "ui\tsconfig.json", "ui\scripts\build-all.mjs")) {
        $fp = Join-Path $RepoRoot $f
        if ((Test-Path $fp) -and ((Get-Item $fp).LastWriteTimeUtc -gt $oldestDist)) { return $true }
    }
    return $false
}

function Invoke-Checked {
    param([string]$Label, [scriptblock]$Action)
    Write-Host "[fynexo] $Label" -ForegroundColor Cyan
    & $Action
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed with exit code $LASTEXITCODE ($Label)"
    }
}

if (-not (Test-Path (Join-Path $RepoRoot "ui\node_modules"))) {
    Invoke-Checked "Installing frontend dependencies (pnpm --dir ui install)" {
        pnpm --dir ui install
    }
}

if ($Ui) {
    $env:VITE_PAGE = $Page
    Write-Host "[fynexo] Starting Vite HMR dev server for page '$Page'..." -ForegroundColor Green
    pnpm --dir ui dev
    exit $LASTEXITCODE
}

if ($Test) {
    Invoke-Checked "Typechecking React UI" { pnpm --dir ui typecheck }
    if ($ForceUi -or (Test-UiNeedsBuild)) {
        Invoke-Checked "Building React UI bundles" { pnpm --dir ui build }
    }
    Invoke-Checked "Running frontend verification" { node scripts/verify_frontend.js }
    Invoke-Checked "Running Rust test suite" { cargo test -- --test-threads=1 }
    exit 0
}

if ($Release) {
    Invoke-Checked "Typechecking React UI" { pnpm --dir ui typecheck }
    Invoke-Checked "Building all React UI bundles" { pnpm --dir ui build }
    Invoke-Checked "Building Rust release binary" { cargo build --release }
    exit 0
}

if ($ForceUi -or (Test-UiNeedsBuild)) {
    Invoke-Checked "UI source changed - rebuilding React bundles" { pnpm --dir ui build }
} else {
    Write-Host "[fynexo] React UI bundles are up to date (skipping pnpm build)." -ForegroundColor DarkGray
}

if ($Build) {
    Invoke-Checked "Building Rust debug binary" { cargo build }
} else {
    Invoke-Checked "Launching Fynexo (cargo run)" { cargo run }
}
