# Android Installation Guide — Velocity X Racing

## System Requirements
- **Minimum Android Version**: Android 8.0 Oreo (API Level 26) or higher
- **Target Android SDK**: API Level 37
- **Graphics**: OpenGL ES 3.0 / WebGL-capable Android System WebView (Android System WebView updated via Play Store recommended on older devices)
- **Storage**: ~35 MB free space
- **Internet**: Not required after installation (100% offline single-player gameplay)

## APK Location
- **Gradle Debug Output**: `android/app/build/outputs/apk/debug/app-debug.apk`
- **Release Distribution Copy**: `release/android/Velocity-X-Racing-v1.0.0-debug.apk`

## Method 1: Install via ADB (USB Debugging)
1. Enable **Developer Options** and **USB Debugging** on your Android device.
2. Connect the device via USB and accept the RSA debugging prompt.
3. Verify the device is authorized:
   ```powershell
   adb devices
   ```
4. Install the APK:
   ```powershell
   adb install -r release/android/Velocity-X-Racing-v1.0.0-debug.apk
   ```

## Method 2: Manual APK Installation on Android Device
1. Copy `Velocity-X-Racing-v1.0.0-debug.apk` to your Android phone's **Downloads** folder.
2. Open the file using your device's **Files** app.
3. If prompted, allow **Install unknown apps** for your file manager.
4. Tap **Install**, then **Open** to launch **Velocity X Racing**.

## Notes on Save Data & Offline Play
- Android save data (`credits`, `unlockedCars`, upgrades, records, settings) is stored natively on-device and survives app restarts and updates.
- Browser saves (`https://velocity-x-racing.netlify.app`) and native Android saves are independent storage sandboxes.
- If the device feels warm or battery drops quickly on older hardware, enable **Settings → Battery Saver** or **30 FPS Cap**, or switch Graphics Quality to **Low**.
