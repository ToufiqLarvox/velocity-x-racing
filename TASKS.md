# Tasks Checklist — Velocity X: Ultimate Racing

## Phase 1: Project Initialization & Dev Server
- [x] Initialize `package.json` with compatible `three`, `@dimforge/rapier3d-compat`, `vite`, `typescript`, `vitest`, `vite-plugin-pwa`
- [x] Configure `tsconfig.json`, `vite.config.ts`, `index.html`, and Capacitor-compatible `capacitor.config.json`
- [x] Create core documentation (`GAME_DESIGN.md`, `DEVELOPMENT_PLAN.md`, `ASSET_LICENSES.md`, `TASKS.md`, `.gitignore`)
- [x] Verify `npm run dev` starts cleanly and serves the app

## Phase 2: Core 3D Scene, First Track & First Car
- [x] Implement `RenderManager` with WebGL fallback check, PBR lighting, and `RoomEnvironment` PMREM reflections
- [x] Build `ProceduralTextures` for asphalt, curbs, markings, finish line, banner signage, and lit buildings
- [x] Build `TrackMeshBuilder` with closed Catmull-Rom spline, upward-facing ribbons, barriers, curbs, sky dome, streetlights, and gantry
- [x] Build `CarMeshBuilder` with extruded bodies, steering/spinning/suspension wheels, brake discs/calipers, headlights, and brake lights

## Phase 3: Vehicle Physics & Camera System
- [x] Implement `PhysicsWorld` (Rapier3D WASM init + fixed `1/60s` step + track/barrier colliders)
- [x] Implement `VehiclePhysics` (acceleration, reverse, steering, handbrake drift + mini-boost, nitro, off-road slowdown, upright recovery, car reset)
- [x] Implement `InputManager` (WASD/Arrows, Space, Shift, C, R, Esc, scroll prevention, blur clear)
- [x] Implement `CameraController` (Chase, Close Chase, Hood, Cinematic Replay + dynamic FOV, horizontal pitch stabilization, & subtle shake)

## Phase 4: Circuit Race, Checkpoints & AI Opponents
- [x] Implement `RaceManager` (countdown 3-2-1-GO, sequential checkpoints, lap counting, position ranking, finish results)
- [x] Implement `AIDriver` (spline lookahead, curve-aware braking, two-sided overtaking clearance, collision recovery, Easy/Medium/Hard)
- [x] Verify complete playable Circuit Race with AI opponents

## Phase 5: UI/UX, Menus, HUD & Save System
- [x] Implement `SaveManager` (versioned LocalStorage schema, corruption resilience, records, leaderboard, settings)
- [x] Implement Loading screen, Main Menu, Mode/Track/Difficulty Select, Settings, Leaderboard, How to Play
- [x] Implement Racing HUD (radial tachometer + digital speedometer, RPM, gear, nitro, lap, position, timer, live mini-map, Wrong-Way alert)
- [x] Implement Pause menu and Race Results screen with coin rewards

## Phase 6: Mobile Touch Controls & Responsive Landscape
- [x] Implement `TouchControls` (multi-touch left/right steer, accel, brake, handbrake, nitro, camera, pause, reset)
- [x] Handle `pointercancel`, safe areas, `user-select: none`, and landscape orientation overlay

## Phase 7: Cars, Garage, Tracks & Game Modes Expansion
- [x] Expand to 5 original cars with distinct stats and sculpted meshes
- [x] Implement 3D Garage with rotating orbit preview, paint, wheels, engine/handling/nitro upgrades, and unlocking
- [x] Build Mountain Rush, Desert Storm, and Coastal Highway environments + Day/Night presets
- [x] Implement Time Trial mode with best lap + Ghost replay
- [x] Implement Endless Highway mode with procedural road segments, traffic vehicles, and distance scoring

## Phase 8: Audio & Visual Effects
- [x] Implement `AudioManager` (RPM engine synth, gear shift, brake/screech, nitro, collision, countdown, victory, drum-backed BGM, independent volumes, autoplay unlock)
- [x] Implement `EffectsManager` (pooled twin rear-wheel tire smoke, dust, skid marks, collision sparks, nitro exhaust flames, optional rain, optional bloom/speed-lines)

## Phase 9: Performance Optimization, PWA & Automated Testing
- [x] Implement `PerformanceManager` (Low/Medium/High/Auto presets, DPR scaling, shadow config, bloom gating, FPS monitor)
- [x] Merge wheel spoke geometries & instance track props (`checkpoints`, `tunnels`, `gantries`) to cut draw calls
- [x] Configure PWA manifest, icons, and offline service worker caching
- [x] Write & run Vitest unit tests (10/10 passing across 6 files)
- [x] Run automated cross-platform browser audit across `1920x1080`, `1366x768`, `1280x720`, `844x390`, and `390x844`

## Phase 10: Final Production Build & Documentation
- [x] Verify `tsc --noEmit`, `npm test`, `npm run build`, and `vite preview`
- [x] Finalize `README.md`, `TASKS.md`, `TEST_REPORT.md`, and `ASSET_LICENSES.md`

## Android Edition Milestones (`feature/android-app`)
- [x] Phase A: Inspect environment, install official Android SDK (`platform-tools 37.0.3`, `build-tools 37.0.0`, `platforms/android-37.0`), create `feature/android-app` branch
- [x] Phase B: Install Capacitor `9.2.0` + official plugins (`app`, `haptics`, `preferences`, `screen-orientation`, `splash-screen`, `status-bar`) and generate `android/`
- [x] Phase C: Configure `MainActivity` immersive fullscreen/cutout/keep-screen-on, least-privilege `AndroidManifest.xml`, adaptive icons (with monochrome), and splash screens
- [x] Phase D: Implement `NativeBridge`, `@capacitor/preferences` save hydration, Battery Saver & 30 FPS Cap, haptics, WebGL context-loss recovery, and native SW skip
- [x] Phase E: Run `tsc --noEmit`, `vitest run` (`10/10`), `vite build`, and `npx cap sync android`
- [x] Phase F: Build debug APK (`gradlew.bat assembleDebug`) and unsigned release AAB (`gradlew.bat bundleRelease`)
- [x] Phase G: Validate APK via `aapt2`, `apksigner`, `jar tf`, and SHA-256 (`release/android/Velocity-X-Racing-v1.0.0-debug.apk`) — *physical device/emulator runtime testing pending hardware*
- [x] Phase H: Finalize `ANDROID_BUILD.md`, `ANDROID_INSTALLATION.md`, `ANDROID_TEST_REPORT.md`, `PRIVACY_POLICY.md`, `.gitignore`, `README.md`, `TEST_REPORT.md`, and `CHANGELOG.md`
- [x] Release Prep (Local): Add secure keystore generator (`scripts/generate-release-keystore.ps1`), release packager (`scripts/package-android-release.ps1`), `android/keystore.properties.example`, Website Android Download screen (`[data-screen="android-download"]`), and Google Play Store Listing/Assets (`docs/google-play/`)
- [x] Release Signing & Artifacts: Fixed UTF-8 BOM in `android/keystore.properties`, updated `generate-release-keystore.ps1` & `android/app/build.gradle`, and built & verified signed `Velocity-X-Racing-v1.0.0-release.apk` (`3,360,876` bytes) and `Velocity-X-Racing-v1.0.0-release.aab` (`3,825,999` bytes) with `.sha256` checksums
- [ ] Release Gate (Pending Android Hardware/Emulator): Connect physical Android device or emulator for ADB runtime testing before publishing APK to GitHub Release & updating Netlify website
