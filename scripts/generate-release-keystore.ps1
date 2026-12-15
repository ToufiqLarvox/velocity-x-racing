# Interactive local release keystore generator for Velocity X Racing
# Passwords are entered privately via Read-Host -AsSecureString and never logged.

$ErrorActionPreference = "Stop"

$keystoreDir = Join-Path $env:USERPROFILE ".android"
New-Item -ItemType Directory -Force -Path $keystoreDir | Out-Null
$keystorePath = Join-Path $keystoreDir "velocityx-release-upload.jks"
$propsPath = "D:\Velocity-X-Racing\android\keystore.properties"

if (Test-Path $keystorePath) {
  Write-Host "Keystore already exists at: $keystorePath" -ForegroundColor Yellow
  exit 1
}

$keytool = "C:\Program Files\Java\jdk-24\bin\keytool.exe"
if (!(Test-Path $keytool)) {
  $keytool = "keytool"
}

$secStorePass = Read-Host "Enter NEW Keystore Password (min 6 chars, hidden)" -AsSecureString
$secStoreConfirm = Read-Host "Confirm Keystore Password (hidden)" -AsSecureString

$bstr1 = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secStorePass)
$bstr2 = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secStoreConfirm)
$storePass = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr1)
$storePassConfirm = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr2)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr1)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr2)

if ($storePass -ne $storePassConfirm -or $storePass.Length -lt 6) {
  Write-Error "Passwords did not match or were shorter than 6 characters."
  exit 1
}

$dname = Read-Host "Enter certificate CN/Organization (or press Enter for 'CN=Toufiq Ahmed, O=Velocity X Racing, C=BD')"
if ([string]::IsNullOrWhiteSpace($dname)) {
  $dname = "CN=Toufiq Ahmed, O=Velocity X Racing, C=BD"
}

$alias = "velocityx-upload"

# Invoke keytool without printing passwords
& $keytool -genkeypair -v `
  -keystore $keystorePath `
  -alias $alias `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000 `
  -storepass $storePass `
  -keypass $storePass `
  -dname $dname

if ($LASTEXITCODE -ne 0) {
  Write-Error "keytool failed to generate keystore."
  exit 1
}

$escapedPath = $keystorePath.Replace("\", "/")
$propsContent = @"
storeFile=$escapedPath
storePassword=$storePass
keyAlias=$alias
keyPassword=$storePass
"@
[System.IO.File]::WriteAllText($propsPath, $propsContent, (New-Object System.Text.UTF8Encoding($false)))

# Clear plaintext variable from memory
$storePass = $null
$storePassConfirm = $null

Write-Host "`nCreated keystore: $keystorePath" -ForegroundColor Green
Write-Host "Created gitignored config: $propsPath" -ForegroundColor Green
Write-Host "IMPORTANT: Back up $keystorePath securely outside Git!" -ForegroundColor Cyan
