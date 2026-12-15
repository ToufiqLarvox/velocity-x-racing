# Velocity X — Ultimate Racing

![Velocity X — Ultimate Racing Preview](./public/preview.png)

- **Play Online (Netlify)**: https://velocity-x-racing.netlify.app
- **Source Repository (GitHub)**: https://github.com/ToufiqLarvox/velocity-x-racing
- **Latest Release (`v1.0.0`)**: https://github.com/ToufiqLarvox/velocity-x-racing/releases/tag/v1.0.0

A complete, playable 3D arcade car racing game built with **Three.js**, **Rapier3D** (`@dimforge/rapier3d-compat`), **TypeScript**, **Vite**, and **Web Audio API**. Engineered for Windows desktop browsers, Android mobile landscape browsers, installable Progressive Web Apps (PWA), and Capacitor Android APK packaging.

## Features

- **3 Game Modes**
  - **Circuit Racing**: 3-lap races against 3 AI opponents with sequential checkpoint validation, real-time ranking, and prize credits.
  - **Time Trial**: Solo pace challenge with personal best tracking and a translucent cyan Ghost Car replaying your best lap.
  - **Endless Highway**: Procedurally recycled 3-lane highway with escalating AI traffic, near-miss score bonuses, and high-score tracking.
- **5 Original Fictional Cars & Animated 3D Garage**
  - *VX-01 Apex*, *Kurogane GT*, *Spectre R9*, *Titan V12*, and *Hyperion X*
  - Sculpted extruded supercar bodies, glossy `RoomEnvironment` PBR clearcoat reflections, multi-part wheels with brake discs/calipers, drag-to-rotate 3D showroom preview, 8 paint finishes, 4 wheel rim styles, and 3-tier Engine, Handling, and Nitro upgrades.
- **4 Distinct Racing Environments**
  - *Neon City*, *Mountain Rush* (with illuminated rock tunnel), *Desert Storm*, and *Coastal Highway* (with ocean viaducts & sandbars) — each supporting Day & Night presets and gradient shader sky domes.
- **Physics, AI & Effects**
  - Fixed `1/60s` Rapier3D dynamic chassis + 4-wheel raycast suspension, visual suspension compression, arcade handbrake drifting with exit mini-turbo boost, nitro boost & recharge, off-road drag, barrier containment, upright stabilization, and checkpoint recovery (`R`).
  - Spline-based AI with curve-aware braking, two-sided lane-clearance overtaking, stuck recovery, and Easy / Medium / Hard difficulty presets.
  - Procedural Web Audio synthesizer (RPM engine note, gear shift, tire screech, nitro whoosh, collision impacts, countdown, victory fanfare, and drum-backed synthwave BGM) with independent Master / Music / SFX volume sliders.
  - Pooled twin rear-wheel tire smoke/dust, twin fading skid marks, collision sparks, nitro exhaust flames, optional rain, optional bloom, and `Auto` / `Low` / `Medium` / `High` graphics presets.
- **Desktop & Mobile Ready**
  - Keyboard controls (scroll prevention + focus-loss clear) + multi-touch landscape controls (`pointercancel` safe) + responsive portrait/landscape layout (`1920x1080`, `1366x768`, `1280x720`, `844x390`, `390x844`).
  - Versioned `localStorage` persistence (`velocity_x_save_v1`), PWA manifest & Workbox offline service worker, and `capacitor.config.json`.

## Controls

| Action | Keyboard | Mobile Touch |
| --- | --- | --- |
| Accelerate | `W` or `↑` | `GAS` |
| Brake / Reverse | `S` or `↓` | `BRAKE` |
| Steer Left / Right | `A` / `D` or `←` / `→` | `◀` / `▶` |
| Handbrake / Drift | `Space` | `DRIFT` |
| Nitro Boost | `Shift` | `NITRO` |
| Cycle Camera | `C` | `CAM` |
| Reset Car | `R` | `RST` |
| Pause / Resume | `Escape` | `❚❚` |

## Setup & Development

### Prerequisites
- Node.js 20+ and npm 10+

### Installation
```bash
npm install
```

### Run Locally
```bash
npm run dev
```

### Type Check & Automated Tests
```bash
npm run typecheck
npm test
```

### Production Build & Local Preview
```bash
npm run build
npm run preview
```

## Deployment
- **Production Build Location**: `dist/`
- **Netlify Static Hosting**: Preconfigured via [`netlify.toml`](./netlify.toml) (`command = "npm run build"`, `publish = "dist"`, PWA service worker cache headers, and security headers).
- See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for full Netlify, GitHub Pages, and Capacitor Android APK instructions.

## Android Edition (`v1.0.0`)
- **Application ID**: `com.toufiqlarvox.velocityxracing` (Minimum Android 8.0 / API 26, Target SDK 37)
- **Offline Native APK**: Bundled via Capacitor 9 with immersive landscape fullscreen, hardware back navigation, background pause/audio suspension, `@capacitor/preferences` save durability, optional haptics, Battery Saver, and 30 FPS Cap.
- **Debug APK Output**: `release/android/Velocity-X-Racing-v1.0.0-debug.apk` (also `android/app/build/outputs/apk/debug/app-debug.apk`)
- **Android Documentation**:
  - [`ANDROID_BUILD.md`](./ANDROID_BUILD.md) — Toolchain, Gradle commands, and Google Play release signing guide
  - [`ANDROID_INSTALLATION.md`](./ANDROID_INSTALLATION.md) — ADB & manual phone installation instructions
  - [`ANDROID_TEST_REPORT.md`](./ANDROID_TEST_REPORT.md) — APK verification, SHA-256 checksums, and device test status
  - [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md) — Offline-only zero-data-collection policy

## Licensing & Attribution
- All 3D car/environment models, textures, icons, and procedural Web Audio sound effects are original to this project (`v1.0.0`).
- Third-party open-source dependencies (`three`, `@dimforge/rapier3d-compat`, `vite`, `typescript`, `vite-plugin-pwa`, `vitest`, `jsdom`) and their licenses are documented in [`ASSET_LICENSES.md`](./ASSET_LICENSES.md).

## Project Structure

- `src/types/` — Shared TypeScript interfaces
- `src/data/` — 5 vehicle specifications and 4 spline track definitions
- `src/core/` — `GameEngine` fixed-timestep loop, race orchestration, and showroom controller
- `src/physics/` — `PhysicsWorld` and `VehiclePhysics` Rapier3D suspension/arcade controller
- `src/rendering/` — `RenderManager`, `TrackSpline`, `TrackMeshBuilder`, `CarMeshBuilder`, `CameraController`, `EffectsManager`, `ProceduralTextures`
- `src/ai/` — `AIDriver` spline navigation, braking, overtaking, and recovery
- `src/race/` — `RaceManager` (checkpoints, laps, rankings, ghost) and `EndlessHighway`
- `src/input/` — `InputManager` (keyboard, focus loss safety, scroll prevention)
- `src/audio/` — `AudioManager` procedural Web Audio SFX & BGM
- `src/save/` — `SaveManager` versioned LocalStorage persistence
- `src/perf/` — `PerformanceManager` presets & adaptive FPS tuner
- `src/ui/` — `UIManager`, `MinimapRenderer`, and `TouchControls`
- `tests/` — Vitest automated unit & integration tests
