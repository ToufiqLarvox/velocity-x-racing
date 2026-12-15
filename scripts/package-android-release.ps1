# Builds and verifies signed release APK and AAB artifacts once android/keystore.properties exists.

$ErrorActionPreference = "Stop"

$root = "D:\Velocity-X-Racing"
$props = Join-Path $root "android\keystore.properties"
if (!(Test-Path $props)) {
  Write-Error "Missing android/keystore.properties. Run scripts/generate-release-keystore.ps1 first."
  exit 1
}

Set-Location $root
npm run typecheck
if ($LASTEXITCODE -ne 0) { exit 1 }

npm test
if ($LASTEXITCODE -ne 0) { exit 1 }

npm run build
if ($LASTEXITCODE -ne 0) { exit 1 }

npx cap sync android
if ($LASTEXITCODE -ne 0) { exit 1 }

$env:JAVA_HOME = "C:\Program Files\Java\jdk-24"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME

Set-Location (Join-Path $root "android")
.\gradlew.bat assembleRelease bundleRelease --no-daemon
if ($LASTEXITCODE -ne 0) { exit 1 }

$relDir = Join-Path $root "release\android"
New-Item -ItemType Directory -Force -Path $relDir | Out-Null

$srcApk = Join-Path $root "android\app\build\outputs\apk\release\app-release.apk"
$srcAab = Join-Path $root "android\app\build\outputs\bundle\release\app-release.aab"
$dstApk = Join-Path $relDir "Velocity-X-Racing-v1.0.0-release.apk"
$dstAab = Join-Path $relDir "Velocity-X-Racing-v1.0.0-release.aab"

Copy-Item $srcApk $dstApk -Force
Copy-Item $srcAab $dstAab -Force

$bt = Join-Path $env:ANDROID_HOME "build-tools\37.0.0"
& "$bt\apksigner.bat" verify --verbose --print-certs $dstApk
if ($LASTEXITCODE -ne 0) { exit 1 }

& "C:\Program Files\Java\jdk-24\bin\jarsigner.exe" -verify $dstAab
if ($LASTEXITCODE -ne 0) { exit 1 }

$apkHash = (Get-FileHash $dstApk -Algorithm SHA256).Hash
$aabHash = (Get-FileHash $dstAab -Algorithm SHA256).Hash
Set-Content -Path "$dstApk.sha256" -Value "$apkHash  Velocity-X-Racing-v1.0.0-release.apk" -Encoding ASCII
Set-Content -Path "$dstAab.sha256" -Value "$aabHash  Velocity-X-Racing-v1.0.0-release.aab" -Encoding ASCII

Write-Host "`n=== RELEASE ARTIFACTS READY ===" -ForegroundColor Green
Write-Host "APK: $dstApk ($((Get-Item $dstApk).Length) bytes)"
Write-Host "APK SHA-256: $apkHash"
Write-Host "AAB: $dstAab ($((Get-Item $dstAab).Length) bytes)"
Write-Host "AAB SHA-256: $aabHash"
