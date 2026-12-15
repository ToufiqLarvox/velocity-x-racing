# Velocity X — Ultimate Racing

A polished, playable 3D arcade car racing game built with **Three.js**, **Rapier3D** (`@dimforge/rapier3d-compat`), **TypeScript**, **Vite**, and **Web Audio API**. Designed for Windows desktop browsers, Android mobile landscape browsers, installable Progressive Web Apps (PWA), and future Capacitor Android APK packaging.

## Features

- **3 Game Modes**
  - **Circuit Racing**: 3-lap races against 3 AI opponents with sequential checkpoint validation, real-time ranking, and prize credits.
  - **Time Trial**: Solo pace challenge with personal best tracking and a translucent cyan Ghost Car replaying your best lap.
  - **Endless Highway**: Procedurally recycled 3-lane highway with escalating AI traffic, near-miss score bonuses, and high-score tracking.
- **5 Original Fictional Cars & 3D Garage**
  - *VX-01 Apex*, *Kurogane GT*, *Spectre R9*, *Titan V12*, and *Hyperion X*
  - Interactive drag-to-rotate 3D showroom preview, 8 paint finishes, 4 wheel rim styles, and 3-tier Engine, Handling, and Nitro upgrades.
- **4 Distinct Racing Environments**
  - *Neon City*, *Mountain Rush* (with illuminated mountain tunnel), *Desert Storm*, and *Coastal Highway* (with ocean viaducts) — each supporting Day & Night presets.
- **Physics, AI & Effects**
  - Fixed `1/60s` Rapier3D dynamic chassis + 4-wheel raycast suspension, arcade handbrake drifting, nitro boost, off-road drag, and checkpoint recovery (`R`).
  - Waypoint/spline AI with curve-aware braking, obstacle avoidance, overtaking offsets, stuck recovery, and Easy / Medium / Hard difficulty levels.
  - Procedural Web Audio synthesizer (RPM engine note, gear shift, tire screech, nitro whoosh, collision impacts, countdown, victory fanfare, and synthwave BGM) with independent Master / Music / SFX volume sliders.
  - Pooled tire smoke/dust particles, fading skid marks, nitro exhaust flames, optional rain, optional bloom, and adaptive FPS quality scaling (`Auto`, `Low`, `Medium`, `High`).
- **Desktop & Mobile Ready**
  - Full keyboard controls + multi-touch landscape controls with `pointercancel` safety and orientation guidance.
  - Versioned `localStorage` persistence (`velocity_x_save_v1`), PWA manifest & offline Workbox service worker, and `capacitor.config.json`.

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

## Getting Started

### Prerequisites
- Node.js 20+ and npm 10+

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
```

### Type Check & Automated Tests
```bash
npm run typecheck
npm test
```

### Production Build (Static + PWA)
```bash
npm run build
npm run preview
```
The production bundle is output to `dist/` and is ready for static hosting (GitHub Pages, Netlify, Vercel, Cloudflare Pages) or Capacitor Android wrapping (`npx cap sync android` after adding `@capacitor/android`).

## Project Structure

- `src/types/` — Strongly typed interfaces for cars, tracks, telemetry, settings, and saves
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
