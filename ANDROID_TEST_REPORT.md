# Android Test & Verification Report — Velocity X Racing

## 1. Application & Build Verification
- **Application Name**: `Velocity X Racing`
- **Application ID**: `com.toufiqlarvox.velocityxracing`
- **Version Name / Code**: `1.0.0` / `1`
- **Minimum / Target / Compile SDK**: `26` (Android 8.0 Oreo) / `37` / `37`
- **Toolchain**: Capacitor `9.2.0`, AGP `9.4.1`, Gradle `9.8.2`, JDK `24.0.1` (`JavaVersion.VERSION_21` target), Android Build-Tools `37.0.0` & `36.0.0`, Platform-Tools `37.0.3`.

### Build & Automated Test Results
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm test` (`vitest run`): **Passed 6/6 files (10/10 tests)** (`physics`, `tracks`, `race`, `ai`, `save`, `touch`).
- `npm run build` (`vite build`): **Passed** (`dist/` self-contained offline bundle).
- `npx cap sync android`: **Passed** (`0.254s`), syncing all assets and 6 plugins (`app`, `haptics`, `preferences`, `screen-orientation`, `splash-screen`, `status-bar`).
- `gradlew.bat assembleDebug`: **BUILD SUCCESSFUL** (`230` actionable tasks).
- `gradlew.bat bundleRelease`: **BUILD SUCCESSFUL** (`504` tasks including `lintVitalRelease`, `minifyReleaseWithR8`, `shrinkResources`).

## 2. APK & AAB Artifact Verification
- **Debug APK**: `D:\Velocity-X-Racing\release\android\Velocity-X-Racing-v1.0.0-debug.apk`
  - **Size**: `7,778,351` bytes (~7.42 MB)
  - **SHA-256**: `89A3F9BEED57ADC93591EB6E9BC31C3035C874C10AE907767F8B8234C591591A`
  - **`aapt2 dump badging`**: Confirmed `package: name='com.toufiqlarvox.velocityxracing' versionCode='1' versionName='1.0.0' minSdkVersion:'26' targetSdkVersion:'37'`, `launchable-activity: com.toufiqlarvox.velocityxracing.MainActivity`, `android.hardware.screen.landscape`, `uses-permission: android.permission.VIBRATE` (zero `INTERNET` or sensitive permissions).
  - **`apksigner verify`**: Verified using APK Signature Scheme v2 (`CN=Android Debug`, RSA 2048-bit). **Debug-signed only — not Google Play production-ready.**
  - **Bundled Offline Assets (`jar tf`)**: Verified `assets/public/index.html`, `assets/public/assets/index-kF3IWqp-.js` (Three.js + Rapier3D WASM), `assets/public/assets/index-DgQfiuNs.css`, plugin chunks, `icon-192.png`, `icon-512.png`, `icon.svg`, and `preview.png` inside the APK.
- **Signed Release APK**: `D:\Velocity-X-Racing\release\android\Velocity-X-Racing-v1.0.0-release.apk`
  - **Size**: `3,360,876` bytes (~3.21 MB, R8 minified & resource-shrunk)
  - **SHA-256**: `7CBE37386357C75E78A4DFF4D88D23268C5E156FA32C12D2D0E01AA365E06B02`
  - **`apksigner verify`**: Verified using APK Signature Scheme v2 (`CN=Toufiq Ahmed, O=Velocity X Racing, C=BD`, RSA 2048-bit, SHA-256 cert digest `98c52c3da0d51f463c9d9f1a62fd7f37d5d414e59f80843f3e1697544a688c81`).
- **Signed Release Bundle**: `D:\Velocity-X-Racing\release\android\Velocity-X-Racing-v1.0.0-release.aab`
  - **Size**: `3,825,999` bytes (~3.65 MB)
  - **SHA-256**: `52B2EDDFC447D30223563985E0C37B0865D42488B0F492F5F08049A3A41724C3`
  - **`jarsigner -verify`**: `jar verified.` (signed with `velocityx-upload` key from `%USERPROFILE%\.android\velocityx-release-upload.jks`).

## 3. Android Device & Emulator Runtime Status
- **`adb devices -l`**: Returned empty (`List of devices attached` = 0 devices, 0 emulators).
- **Runtime Verification Status**: **Pending physical Android device or emulator**.
  - Implemented and code/build verified: adaptive icons, monochrome icon, splash screens, `MainActivity` immersive fullscreen + cutout + keep-screen-on, `NativeBridge` back-button navigation + background pause/audio/render suspension, `@capacitor/preferences` persistence mirroring, haptics, Battery Saver & 30 FPS cap, WebGL context loss overlay, and conditional SW skip.
  - Not yet verified on physical Android hardware: actual WebView FPS, audio output, multi-finger hardware touch chords, haptics vibration feel, hardware Back button flow, background/foreground resume, Airplane Mode launch, and Logcat inspection.
