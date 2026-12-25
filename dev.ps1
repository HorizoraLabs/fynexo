<#
.SYNOPSIS
  Fynexo unified dev / build / test shortcut script.

.EXAMPLES
  .\dev.ps1                     # Incremental parallel UI build (only dirty pages) + cargo run
  .\dev.ps1 -Only hud           # Rebuild ONLY hud bundle (~4s) + cargo run
  .\dev.ps1 -Only hud,settings  # Rebuild ONLY hud & settings + cargo run
  .\dev.ps1 -ForceUi            # Force rebuild all 7 UI pages in parallel + cargo run
  .\dev.ps1 -Build              # Incremental UI build + cargo build
  .\dev.ps1 -Release            # Full UI build + cargo build --release
  .\dev.ps1 -Test               # UI typecheck + verify_frontend.js + cargo test
  .\dev.ps1 -Ui                 # Start Vite HMR live preview server (launcher + all pages)
  .\dev.ps1 -Ui -Page hud       # Start Vite HMR focused on HUD (hud/newtab/settings/bookmarks/history/downloads/notes/blocked)
#>
param(
    [switch]$Build,
    [switch]$Release,
    [switch]$Test,
    [switch]$Ui,
    [switch]$ForceUi,
    [string]$Page = "hud",
    [string[]]$Only = @()
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RepoRoot

$AllPages = @("downloads", "bookmarks", "history", "notes", "newtab", "settings", "blocked", "hud")

function Get-NewestMtimeUtc {
    param([string[]]$Paths)
    $newest = $null
    foreach ($rel in $Paths) {
        $full = Join-Path $RepoRoot $rel
        if (-not (Test-Path $full)) { continue }
        $item = Get-Item $full
        if ($item.PSIsContainer) {
            $f = Get-ChildItem -Path $full -Recurse -File | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
            if ($null -ne $f -and ($null -eq $newest -or $f.LastWriteTimeUtc -gt $newest)) {
                $newest = $f.LastWriteTimeUtc
            }
        } else {
            if ($null -eq $newest -or $item.LastWriteTimeUtc -gt $newest) {
                $newest = $item.LastWriteTimeUtc
            }
        }
    }
    return $newest
}

function Get-DirtyUiPages {
    if ($Only.Count -gt 0) {
        $flat = @()
        foreach ($entry in $Only) {
            foreach ($part in ($entry -split ",")) {
                $p = $part.Trim().ToLowerInvariant()
                if ($p) { $flat += $p }
            }
        }
        return ($flat | Select-Object -Unique)
    }

    $sharedNewest = Get-NewestMtimeUtc @(
        "ui\src\components",
        "ui\src\lib",
        "ui\src\locales",
        "ui\src\styles",
        "ui\package.json",
        "ui\pnpm-lock.yaml",
        "ui\vite.config.ts",
        "ui\tsconfig.json",
        "ui\scripts\build-all.mjs"
    )

    $dirty = @()
    foreach ($p in $AllPages) {
        $distFile = Join-Path $RepoRoot "ui\dist\$p.html"
        if (-not (Test-Path $distFile)) {
            $dirty += $p
            continue
        }
        $distTime = (Get-Item $distFile).LastWriteTimeUtc
        if ($null -ne $sharedNewest -and $sharedNewest -gt $distTime) {
            $dirty += $p
            continue
        }
        $pageNewest = Get-NewestMtimeUtc @(
            "ui\src\pages\$p",
            "ui\src\entries\$p.tsx",
            "ui\entries\$p.html"
        )
        if ($null -ne $pageNewest -and $pageNewest -gt $distTime) {
            $dirty += $p
        }
    }
    return $dirty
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
    Write-Host "[fynexo] Starting Vite HMR live preview server..." -ForegroundColor Green
    Write-Host "  Launcher : http://localhost:5173/" -ForegroundColor Cyan
    Write-Host "  Direct   : http://localhost:5173/entries/$Page.html" -ForegroundColor Cyan
    pnpm --dir ui dev
    exit $LASTEXITCODE
}

if ($Test) {
    Invoke-Checked "Typechecking React UI" { pnpm --dir ui typecheck }
    [string[]]$dirtyPages = if ($ForceUi) { $AllPages } else { @(Get-DirtyUiPages) }
    if ($dirtyPages.Count -gt 0) {
        $pagesArg = $dirtyPages -join ","
        Invoke-Checked "Building React UI bundles ($($dirtyPages -join ', '))" {
            node ui/scripts/build-all.mjs $pagesArg
        }
    }
    Invoke-Checked "Running frontend verification" { node scripts/verify_frontend.js }
    Invoke-Checked "Running Rust test suite" { cargo test -- --test-threads=1 }
    exit 0
}

if ($Release) {
    Invoke-Checked "Typechecking React UI" { pnpm --dir ui typecheck }
    Invoke-Checked "Building all React UI bundles (parallel)" { node ui/scripts/build-all.mjs }
    Invoke-Checked "Building Rust release binary" { cargo build --release }
    exit 0
}

[string[]]$dirtyPages = if ($ForceUi) { $AllPages } else { @(Get-DirtyUiPages) }
if ($dirtyPages.Count -gt 0) {
    $pagesArg = $dirtyPages -join ","
    Invoke-Checked "Rebuilding React bundles ($($dirtyPages -join ', '))" {
        node ui/scripts/build-all.mjs $pagesArg
    }
} else {
    Write-Host "[fynexo] React UI bundles are up to date (skipping build)." -ForegroundColor DarkGray
}

if ($Build) {
    Invoke-Checked "Building Rust debug binary" { cargo build }
} else {
    Invoke-Checked "Launching Fynexo (cargo run)" { cargo run }
}
