<#
.SYNOPSIS
    Build Fynexo Android APK (debug or signed release).

.DESCRIPTION
    Compiles the Rust native library for Android (aarch64 by default) and builds
    the APK via Gradle in gen/android.

    For a formally signed Release APK, set these environment variables first:
      $env:FYNEXO_KEYSTORE_PATH     = "C:\path\to\fynexo-release.keystore"
      $env:FYNEXO_KEYSTORE_PASSWORD = "..."
      $env:FYNEXO_KEY_ALIAS         = "fynexo"
      $env:FYNEXO_KEY_PASSWORD      = "..."

.EXAMPLE
    .\scripts\build_android.ps1
    .\scripts\build_android.ps1 -Release
#>
[CmdletBinding()]
param(
    [switch]$Release,
    [ValidateSet("arm64", "all")]
    [string]$Arch = "arm64"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$AndroidDir = Join-Path $RepoRoot "gen\android"
$Gradlew = Join-Path $AndroidDir "gradlew.bat"

if (-not (Test-Path $Gradlew)) {
    throw "Gradle wrapper not found at $Gradlew"
}

if (-not $env:ANDROID_HOME -and -not $env:ANDROID_SDK_ROOT) {
    $defaultSdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
    if (Test-Path $defaultSdk) {
        $env:ANDROID_HOME = $defaultSdk
        Write-Host "Using detected Android SDK: $defaultSdk" -ForegroundColor Cyan
    } else {
        throw "ANDROID_HOME / ANDROID_SDK_ROOT is not set and default SDK path was not found."
    }
}
if (-not $env:ANDROID_HOME -and $env:ANDROID_SDK_ROOT) {
    $env:ANDROID_HOME = $env:ANDROID_SDK_ROOT
}
if (-not $env:NDK_HOME) {
    $ndkRoot = Join-Path $env:ANDROID_HOME "ndk"
    if (Test-Path $ndkRoot) {
        $latestNdk = Get-ChildItem -Path $ndkRoot -Directory | Sort-Object Name -Descending | Select-Object -First 1
        if ($latestNdk) {
            $env:NDK_HOME = $latestNdk.FullName
            Write-Host "Using detected Android NDK: $($env:NDK_HOME)" -ForegroundColor Cyan
        }
    }
}
if (-not $env:JAVA_HOME) {
    $studioJbr = "C:\Program Files\Android\Android Studio\jbr"
    if (Test-Path $studioJbr) {
        $env:JAVA_HOME = $studioJbr
        Write-Host "Using detected Android Studio JBR: $studioJbr" -ForegroundColor Cyan
    }
}

Write-Host "[1/3] Building & verifying React UI..." -ForegroundColor Cyan
Push-Location $RepoRoot
try {
    if (-not (Test-Path (Join-Path $RepoRoot "ui\node_modules"))) {
        pnpm --dir ui install --frozen-lockfile
        if ($LASTEXITCODE -ne 0) { throw "pnpm install failed." }
    }
    pnpm --dir ui typecheck
    if ($LASTEXITCODE -ne 0) { throw "React UI typecheck failed." }
    pnpm --dir ui build
    if ($LASTEXITCODE -ne 0) { throw "React UI build failed." }
    node scripts/verify_frontend.js
    if ($LASTEXITCODE -ne 0) { throw "Frontend verification failed." }
} finally {
    Pop-Location
}

$buildType = if ($Release) { "Release" } else { "Debug" }
if ($Release -and [string]::IsNullOrWhiteSpace($env:FYNEXO_KEYSTORE_PATH)) {
    Write-Warning "FYNEXO_KEYSTORE_PATH is not set; release APK will be signed with the debug keystore."
}

$abiList = if ($Arch -eq "all") { @("arm64-v8a", "armeabi-v7a") } else { @("arm64-v8a") }
$cargoNdk = Get-Command "cargo-ndk" -ErrorAction SilentlyContinue

Write-Host "[2/3] Building Rust JNI library ($buildType, $($abiList -join ', '))..." -ForegroundColor Cyan
Push-Location $RepoRoot
try {
    if ($cargoNdk) {
        $jniOut = Join-Path $AndroidDir "app\src\main\jniLibs"
        $ndkArgs = @("ndk", "-o", $jniOut)
        foreach ($abi in $abiList) { $ndkArgs += @("-t", $abi) }
        $ndkArgs += @("build")
        if ($Release) { $ndkArgs += "--release" }
        & cargo @ndkArgs
        if ($LASTEXITCODE -ne 0) { throw "cargo ndk build failed." }
    } else {
        Write-Host "cargo-ndk not found; delegating Rust build to Gradle rust plugin..." -ForegroundColor Yellow
    }
} finally {
    Pop-Location
}

$flavor = if ($Arch -eq "all") { "Universal" } else { "Arm64" }
Write-Host "[3/3] Assembling Android $flavor $buildType APK..." -ForegroundColor Cyan
Push-Location $AndroidDir
try {
    $task = "assemble$flavor$buildType"
    & $Gradlew $task
    if ($LASTEXITCODE -ne 0) { throw "Gradle $task failed." }
} finally {
    Pop-Location
}

$apkDir = Join-Path $AndroidDir ("app\build\outputs\apk\" + $flavor.ToLowerInvariant() + "\" + $buildType.ToLowerInvariant())
$apks = Get-ChildItem -Path $apkDir -Filter "*.apk" -ErrorAction SilentlyContinue
if ($apks) {
    Write-Host "`nBuild succeeded! APK output:" -ForegroundColor Green
    $apks | ForEach-Object { Write-Host "  $($_.FullName)" -ForegroundColor Green }
} else {
    Write-Host "`nGradle succeeded. Check $apkDir for output APK." -ForegroundColor Green
}
