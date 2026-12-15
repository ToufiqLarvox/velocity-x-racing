# Changelog — Velocity X: Ultimate Racing

All notable changes to this project are documented in this file.

## [1.0.0-android] - 2026-12-15 (`feature/android-app`)

### Added
- **Capacitor 9 Android Integration**: Added `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` (`9.2.0`), plus `@capacitor/app`, `@capacitor/haptics`, `@capacitor/preferences`, `@capacitor/screen-orientation`, `@capacitor/splash-screen`, and `@capacitor/status-bar`.
- **Native Android UX & Lifecycle**: Landscape-locked immersive fullscreen (`MainActivity.java`), display cutout short-edges support, keep-screen-on flag, hardware Back button navigation with exit confirmation, background pause + render/audio suspension, and `@capacitor/preferences` durable save mirroring.
- **Mobile Optimization & Safety**: Optional haptic feedback (`Haptics`), Battery Saver & 30 FPS Cap settings, touch steering sensitivity slider, WebGL context-loss recovery overlay, and native-aware SW skip so offline APK assets load directly from the local bundle.
- **Branding & Least-Privilege Security**: Custom adaptive launcher icons (including Android 13+ monochrome icon) and branded splash screens; `INTERNET` permission removed (`VIBRATE` only), cleartext traffic disabled, `allowBackup="false"`, and `PRIVACY_POLICY.md`.
- **Android Build & Docs**: Debug APK verified (`release/android/Velocity-X-Racing-v1.0.0-debug.apk`), unsigned release AAB configuration (`ProGuard` + `keystore.properties` hook), `ANDROID_BUILD.md`, `ANDROID_INSTALLATION.md`, and `ANDROID_TEST_REPORT.md`.

## [1.0.0] - 2026-12-15

### Added
- **3D Rendering & Visuals**: Three.js WebGL renderer with `RoomEnvironment` PMREM clearcoat reflections, procedural asphalt/curb/banner/skyscraper textures, gradient shader sky domes, Day/Night presets, directional shadows, optional bloom, rain, twin rear-wheel smoke, fading skid marks, and collision sparks.
- **Physics & Controls**: Rapier3D (`@dimforge/rapier3d-compat`) fixed `1/60s` chassis & 4-wheel raycast suspension, visual suspension travel, 6-speed gearbox + reverse, handbrake drifting with exit mini-turbo boost, nitro boost & recharge, off-road slowdown, upright stabilization, track containment, keyboard controls (with scroll prevention & blur clear), and multi-touch mobile controls (`pointercancel` safe).
- **Game Modes & AI**:
  - *Circuit Racing* (3 laps vs 3 AI opponents across Easy/Medium/Hard with curve-aware braking, two-sided overtaking, and stuck recovery).
  - *Time Trial* (best lap records + translucent cyan Ghost Car replay).
  - *Endless Highway* (procedural 3-lane highway, escalating traffic, near-miss `+75` bonuses, Bank Score).
- **Cars, Tracks & Progression**: 5 original supercars (*VX-01 Apex*, *Kurogane GT*, *Spectre R9*, *Titan V12*, *Hyperion X*), 4 tracks (*Neon City*, *Mountain Rush*, *Desert Storm*, *Coastal Highway*), 3D rotating Garage, paint/wheel/upgrade customization, and versioned `localStorage` persistence (`velocity_x_save_v1`).
- **UI, Audio & PWA**: 13 responsive screens, radial SVG tachometer + digital HUD + live mini-map + Wrong-Way indicator, Web Audio procedural SFX & synthwave BGM, `Low`/`Medium`/`High`/`Auto` quality presets, PWA manifest + Workbox offline service worker, and `netlify.toml` + `capacitor.config.json`.
- **Testing & Documentation**: 10 Vitest unit/integration tests across 6 suites, `README.md`, `GAME_DESIGN.md`, `DEVELOPMENT_PLAN.md`, `TASKS.md`, `TEST_REPORT.md`, `DEPLOYMENT.md`, `ASSET_LICENSES.md`.
