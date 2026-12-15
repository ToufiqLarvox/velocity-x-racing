# Tasks Checklist — Velocity X: Ultimate Racing

## Phase 1: Project Initialization & Dev Server
- [x] Initialize `package.json` with compatible `three`, `@dimforge/rapier3d-compat`, `vite`, `typescript`, `vitest`, `vite-plugin-pwa`
- [x] Configure `tsconfig.json`, `vite.config.ts`, `index.html`, and Capacitor-compatible `capacitor.config.json`
- [x] Create core documentation (`GAME_DESIGN.md`, `DEVELOPMENT_PLAN.md`, `ASSET_LICENSES.md`, `TASKS.md`, `.gitignore`)
- [x] Verify `npm run dev` starts cleanly and serves the app

## Phase 2: Core 3D Scene, First Track & First Car
- [x] Implement `RenderManager` with WebGL fallback check and PBR lighting
- [x] Build `ProceduralTextures` for asphalt, curbs, markings, and finish line
- [x] Build `TrackMeshBuilder` with closed Catmull-Rom spline, barriers, curbs, and start/finish gantry (Neon City)
- [x] Build `CarMeshBuilder` for VX-01 Apex with steering/spinning wheels, headlights, and brake lights

## Phase 3: Vehicle Physics & Camera System
- [x] Implement `PhysicsWorld` (Rapier3D WASM init + fixed `1/60s` step + track/barrier colliders)
- [x] Implement `VehiclePhysics` (acceleration, reverse, steering, handbrake drift, nitro, off-road slowdown, car reset)
- [x] Implement `InputManager` (WASD/Arrows, Space, Shift, C, R, Esc, scroll prevention, blur clear)
- [x] Implement `CameraController` (Chase, Close Chase, Hood, Cinematic Replay + dynamic FOV & subtle shake)

## Phase 4: Circuit Race, Checkpoints & AI Opponents
- [x] Implement `RaceManager` (countdown 3-2-1-GO, sequential checkpoints, lap counting, position ranking, finish results)
- [x] Implement `AIDriver` (spline lookahead, curve-aware braking, overtaking offset, collision recovery, Easy/Medium/Hard)
- [x] Verify complete playable 3-lap Circuit Race with AI opponents

## Phase 5: UI/UX, Menus, HUD & Save System
- [x] Implement `SaveManager` (versioned LocalStorage schema, corruption resilience, records, leaderboard, settings)
- [x] Implement Loading screen, Main Menu, Mode/Track/Difficulty Select, Settings, Leaderboard, How to Play
- [x] Implement Racing HUD (speedometer, RPM, gear, nitro, lap, position, timer, live mini-map)
- [x] Implement Pause menu and Race Results screen with coin rewards

## Phase 6: Mobile Touch Controls & Responsive Landscape
- [x] Implement `TouchControls` (multi-touch left/right steer, accel, brake, handbrake, nitro, camera, pause)
- [x] Handle `pointercancel`, safe areas, `user-select: none`, and landscape orientation overlay

## Phase 7: Cars, Garage, Tracks & Game Modes Expansion
- [x] Expand to 5 original cars with distinct stats and meshes
- [x] Implement 3D Garage with rotating orbit preview, paint, wheels, engine/handling/nitro upgrades, and unlocking
- [x] Build Mountain Rush, Desert Storm, and Coastal Highway environments + Day/Night presets
- [x] Implement Time Trial mode with best lap + Ghost replay
- [x] Implement Endless Highway mode with procedural road segments, traffic vehicles, and distance scoring

## Phase 8: Audio & Visual Effects
- [x] Implement `AudioManager` (RPM engine synth, gear shift, brake/screech, nitro, collision, countdown, victory, BGM, independent volumes, autoplay unlock)
- [x] Implement `EffectsManager` (pooled tire smoke, dust, skid marks, nitro exhaust flames, optional rain, optional bloom/speed-lines)

## Phase 9: Performance Optimization, PWA & Automated Testing
- [x] Implement `PerformanceManager` (Low/Medium/High/Auto presets, DPR scaling, shadow config, FPS monitor, disposal)
- [x] Configure PWA manifest, icons, and offline service worker caching
- [x] Write & run Vitest unit tests (physics, race checkpoints, save schema, track spline, AI, touch controls)
- [x] Run automated browser tests on desktop and mobile viewports

## Phase 10: Final Production Build & Documentation
- [x] Verify `tsc --noEmit`, `npm test`, and `npm run build`
- [x] Finalize `TEST_REPORT.md` after follow-up browser verification
- [x] Upgrade car 3D meshes + PMREM reflections, sky dome, streetlights, drift boost, smart AI overtaking, radial HUD tachometer, Wrong-Way warning, and drum-backed synthwave BGM
