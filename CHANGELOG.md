# Changelog — Velocity X: Ultimate Racing

All notable changes to this project are documented in this file.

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
