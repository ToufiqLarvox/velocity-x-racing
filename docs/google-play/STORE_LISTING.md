# Google Play Store Listing & Checklist — Velocity X Racing

## 1. App Details
- **App Name**: `Velocity X Racing`
- **Package ID**: `com.toufiqlarvox.velocityxracing`
- **Default Language**: `English (United States) – en-US`
- **App or Game**: `Game`
- **Category**: `Racing`
- **Free or Paid**: `Free` (Zero ads, zero in-app purchases)

## 2. Short Description (78 / 80 characters)
```
Offline 3D arcade racing with 5 supercars, 4 tracks, drifting, nitro & AI!
```

## 3. Full Description
```
Hit the asphalt in Velocity X Racing — a fast, responsive 3D arcade car racing game built for smooth landscape gameplay with full offline support.

THREE RACING MODES
• Circuit Racing: Battle 3 AI rivals across 3-lap championships with curve-aware overtaking, Easy/Medium/Hard difficulty levels, and podium credit rewards.
• Time Trial: Chase personal lap records and race against your translucent holographic Ghost Car.
• Endless Highway: Weave through escalating 3-lane highway traffic, score near-miss bonuses, and bank your high score before your chassis integrity runs out.

FIVE CUSTOMIZABLE SUPERCARS
Unlock and drive 5 original machines — VX-01 Apex, Kurogane GT, Spectre R9, Titan V12, and Hyperion X. Customize paint finishes, wheel rim styles, and upgrade Engine, Handling, and Nitro systems inside the interactive 3D Garage.

FOUR DISTINCT ENVIRONMENTS
• Neon City — futuristic night metropolis circuit with glowing skyscrapers and light gantries
• Mountain Rush — alpine switchbacks, pine ridges, and an illuminated rock tunnel
• Desert Storm — red-rock mesas and canyon curves
• Coastal Highway — ocean viaducts, sandy shores, and suspension bridges
Switch between Day and Night lighting presets and toggle weather effects.

DESIGNED FOR MOBILE PERFORMANCE & OFFLINE PLAY
• 100% offline gameplay — no internet connection, account, or subscription required
• Multi-touch landscape controls (steering, gas, brake/reverse, handbrake drift, nitro, camera, reset) with adjustable steering sensitivity
• Optional haptic vibration feedback
• Low, Medium, High, and Auto graphics quality presets plus Battery Saver and 30 FPS Cap options

Zero ads. Zero trackers. Pure arcade racing.
```

## 4. Release Notes (`v1.0.0`, en-US)
```
Velocity X Racing v1.0.0 Launch:
• 3 racing modes: Circuit Racing, Time Trial (with Ghost Car), and Endless Highway
• 5 unlockable and customizable supercars with Engine, Handling, and Nitro upgrades
• 4 circuits with Day/Night presets and procedural Web Audio soundtrack
• Offline-capable native Android build with Battery Saver, 30 FPS Cap, and optional haptics
```

## 5. Privacy Policy & Data Safety Declarations
- **Privacy Policy**: `PRIVACY_POLICY.md` (must be hosted at a public HTTPS URL before submission, e.g., GitHub Pages or Netlify `/privacy`).
- **Data Safety Summary**:
  - Does your app collect or share any of the required user data types? **No.**
  - Is all user data collected by your app encrypted in transit? **N/A (No data collected or transmitted).**
  - Do you provide a way for users to request that their data is deleted? **N/A (Local on-device save only; users can reset via Settings → Reset All Progress or uninstalling).**
  - Permissions declared: `android.permission.VIBRATE` only (no `INTERNET`, camera, location, contacts, or storage permissions).

## 6. Google Play 2026 Publishing Checklist
- [x] **Target API Level**: Targets **API 37** (exceeds Google Play's API 36+ requirement for 2026 new apps).
- [x] **App Bundle Format**: Configured for `.aab` (`npm run android:release` → `app-release.aab` with R8 minification).
- [x] **App Icon (512×512 PNG)**: Prepared at `docs/google-play/icon-512.png`.
- [x] **Feature Graphic (1024×500 PNG)**: Prepared at `docs/google-play/feature-graphic-1024x500.png`.
- [x] **Short & Full Descriptions + Release Notes**: Prepared in this document.
- [x] **Privacy Policy & Data Safety**: Prepared in `PRIVACY_POLICY.md` and above.
- [ ] **Production Upload Keystore**: Generate privately via `scripts/generate-release-keystore.ps1` and build signed `.aab` via `scripts/package-android-release.ps1`.
- [ ] **Physical Android Device / Emulator Runtime QA**: Test signed APK/AAB on real Android 8.0+ hardware and capture 16:9 landscape screenshots (see `SCREENSHOTS_GUIDE.md`).
- [ ] **Play App Signing & Closed Testing (Personal Accounts)**: Enroll in Play App Signing and complete Google Play Console's required closed-testing / review steps if using a new personal developer account.
