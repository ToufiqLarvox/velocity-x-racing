# Android Build & Release Guide — Velocity X Racing

## 1. Toolchain & Compatible Versions
- **Capacitor**: `@capacitor/core` `9.2.0`, `@capacitor/cli` `9.2.0`, `@capacitor/android` `9.2.0`
- **Official Plugins**:
  - `@capacitor/app` `9.0.2`
  - `@capacitor/haptics` `9.0.0`
  - `@capacitor/preferences` `9.0.2`
  - `@capacitor/screen-orientation` `9.0.2`
  - `@capacitor/splash-screen` `9.0.2`
  - `@capacitor/status-bar` `9.0.2`
- **Gradle Wrapper**: `9.8.2`
- **Android Gradle Plugin (AGP)**: `9.4.1`
- **JDK**: Java `24.0.1` (`C:\Program Files\Java\jdk-24`, compiled with `JavaVersion.VERSION_21` compatibility)
- **Android SDK**:
  - `compileSdkVersion`: `37`
  - `targetSdkVersion`: `37`
  - `minSdkVersion`: `26` (Android 8.0 Oreo+)
  - `build-tools`: `37.0.0` / `36.0.0`
  - `platform-tools`: `37.0.3` (`adb`)

## 2. Offline & Native Architecture
- `capacitor.config.json` points `webDir` to `dist` with `server.androidScheme: "https"` and **no remote `server.url`**.
- All JS, CSS, HTML, Three.js, Rapier3D WASM, textures, icons, and procedural Web Audio logic are bundled locally inside `android/app/src/main/assets/public/`.
- Service worker registration (`./sw.js`) is disabled automatically when `Capacitor.isNativePlatform()` is `true`, preventing WebView cache conflicts while preserving PWA offline caching for web browsers.
- Save data (`velocity_x_save_v1`) mirrors synchronously to WebView `localStorage` and asynchronously to native `@capacitor/preferences` (`SaveManager.hydrateFromNative()`).

## 3. Build Commands (Windows)
1. **TypeScript & Unit Tests**:
   ```powershell
   npm run typecheck
   npm test
   ```
2. **Build Web Assets & Sync Capacitor Android**:
   ```powershell
   npm run android:sync
   ```
3. **Build Debug APK** (uses `android/local.properties` pointing to your Android SDK):
   ```powershell
   npm run android:debug
   ```
   Output: `android/app/build/outputs/apk/debug/app-debug.apk`
   Distribution copy: `release/android/Velocity-X-Racing-v1.0.0-debug.apk`

## 4. Release Signing & Google Play Preparation
To comply with current Google Play requirements:
- **Target API Level**: Target API 36+ is mandatory for new apps (this project targets **API 37**).
- **Format**: Upload an **Android App Bundle (`.aab`)**, not a raw `.apk`.
- **Play App Signing**: Enable Play App Signing in Google Play Console and sign the upload bundle with an upload keystore.
- **Privacy Policy & Data Safety**: Host `PRIVACY_POLICY.md` at a public URL and declare zero personal data collection and offline-only storage in Play Console's Data Safety form.

### Signing Setup (Do Not Commit Credentials)
1. Run the interactive local keystore generator (prompts privately via `Read-Host -AsSecureString`, never echoes passwords, saves outside Git at `%USERPROFILE%\.android\velocityx-release-upload.jks`, and writes gitignored `android/keystore.properties`):
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/generate-release-keystore.ps1
   ```
   *(Or see `android/keystore.properties.example` to configure an existing keystore manually.)*
2. Build & verify signed release APK + AAB + `.sha256` checksums into `release/android/`:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/package-android-release.ps1
   ```
   Outputs:
   - `release/android/Velocity-X-Racing-v1.0.0-release.apk` (+ `.sha256`)
   - `release/android/Velocity-X-Racing-v1.0.0-release.aab` (+ `.sha256`)
