# Development Plan — Velocity X: Ultimate Racing

## Architecture Overview
The codebase is organized under `src/` into cleanly separated, strongly typed modules:

- `src/types/` — Shared interfaces (`CarSpec`, `TrackSpec`, `SaveData`, `RaceState`, `GameSettings`, `InputState`, `ModeId`).
- `src/data/` — Car definitions (`cars.ts`), track spline & environment definitions (`tracks.ts`), upgrade curves.
- `src/core/` — Fixed-timestep game loop (`GameEngine.ts`), state machine, WebGL capability detection, resource disposal.
- `src/physics/` — Rapier3D world wrapper (`PhysicsWorld.ts`), raycast/arcade vehicle controller (`VehiclePhysics.ts`), collision & surface detection.
- `src/rendering/` — Three.js renderer setup (`RenderManager.ts`), procedural PBR textures (`ProceduralTextures.ts`), procedural car mesh builder (`CarMeshBuilder.ts`), environment & spline track mesh builder (`TrackMeshBuilder.ts`), camera rig (`CameraController.ts`), pooled VFX (`EffectsManager.ts`).
- `src/input/` — Unified keyboard + multi-touch input manager (`InputManager.ts`), focus-loss clearing, scroll prevention.
- `src/ai/` — Spline-following AI driver (`AIDriver.ts`) and Endless Highway traffic manager (`TrafficManager.ts`).
- `src/race/` — Checkpoint validation, lap timing, ranking, ghost recorder/replayer, Circuit / Time Trial / Endless mode coordinators (`RaceManager.ts`).
- `src/audio/` — Web Audio procedural SFX & synthwave BGM engine (`AudioManager.ts`).
- `src/save/` — Versioned LocalStorage persistence with safe schema migration & corruption fallback (`SaveManager.ts`).
- `src/perf/` — FPS monitor, adaptive quality tuner, graphics preset manager (`PerformanceManager.ts`).
- `src/ui/` — Responsive HTML5/CSS3 UI screen controllers, Garage 3D preview controller, HUD & mini-map canvas (`UIManager.ts`, `MinimapRenderer.ts`, `TouchControls.ts`).
- `tests/` — Vitest unit/integration tests and Playwright browser E2E tests.

## Incremental Milestones
1. **Phase 1 — Foundation**: Initialize Vite + TypeScript + Three.js + Rapier3D + Vitest + PWA plugin; verify dev server and clean TypeScript compilation.
2. **Phase 2 — Core 3D Scene**: Render Neon City circuit loop, procedural VX-01 Apex car, lighting, sky, and chase camera.
3. **Phase 3 — Vehicle Physics & Camera**: Integrate Rapier3D fixed-step chassis & wheel suspension/arcade drift physics, nitro, reset recovery, and multi-mode chase/hood cameras.
4. **Phase 4 — Circuit Race & AI**: Sequential checkpoints, lap counter, 3 difficulty-scaled AI opponents, position ranking, countdown, and finish detection.
5. **Phase 5 — Menus & HUD**: Dark-charcoal/electric-cyan/racing-red UI across Loading, Main Menu, Mode/Track/Difficulty Select, HUD (speed/RPM/gear/nitro/lap/pos/timer/minimap), Pause, Results, Settings, How to Play, Leaderboard.
6. **Phase 6 — Mobile & Responsive Controls**: Multi-touch controls (steering, accel, brake, drift, nitro, camera, pause), safe-area layout, portrait-to-landscape orientation prompt, pointercancel handling.
7. **Phase 7 — Content Expansion**: Add 4 more original cars (5 total), 3 more environments (Mountain Rush, Desert Storm, Coastal Highway), 3D rotating Garage with paint/rims/upgrades/unlocks, Time Trial + Ghost, and Endless Highway + Traffic.
8. **Phase 8 — Audio & Visual Effects**: Web Audio engine/drift/nitro/collision/countdown/victory SFX + BGM, headlights/brake lights, nitro flames, pooled tire smoke/dust, skid marks, optional rain & bloom/speed lines.
9. **Phase 9 — Optimization, PWA & Testing**: Graphics presets (`Low`/`Medium`/`High`/`Auto`), instanced scenery, frustum culling, PWA manifest + offline SW, Vitest unit suite, Playwright desktop & mobile viewport E2E verification.
10. **Phase 10 — Final Build & Docs**: Production `npm run build`, `tsc --noEmit`, complete `README.md`, `TEST_REPORT.md`, `TASKS.md`, and final verification.
