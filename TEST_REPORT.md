# Test Report — Velocity X: Ultimate Racing

## 1. Automated Unit & Integration Tests (Vitest)
Executed via `npm test` (`vitest run`) across 6 test files (10 tests total):

| Test Suite | Scope Verified | Status |
| --- | --- | --- |
| `tests/physics.test.ts` | Rapier3D WASM init, 4-wheel suspension grounding, `-Z` forward acceleration, `-X` left steering, nitro drain, brake-to-reverse, and upright stability on high-speed angled wall impacts | Passed (2/2) |
| `tests/tracks.test.ts` | All 4 tracks (`neon-city`, `mountain-rush`, `desert-storm`, `coastal-highway`) spline closure, non-self-intersection, checkpoint count, on-road vs off-road projection | Passed (1/1) |
| `tests/race.test.ts` | Countdown transition, strict sequential checkpoint validation (blocks lap skipping), 2-lap finish & ranking, Time Trial ghost sample interpolation | Passed (2/2) |
| `tests/ai.test.ts` | `AIDriver` countdown hold, spline steering/progress, `InputManager` keyboard + touch merging & blur input clearing | Passed (2/2) |
| `tests/save.test.ts` | Versioned `localStorage` defaults, corrupted JSON recovery, car unlocks, upgrades, paint/wheel customization, settings & record persistence | Passed (2/2) |
| `tests/touch.test.ts` | `TouchControls` simultaneous multi-touch steering + gas and `pointercancel` cleanup | Passed (1/1) |

## 2. TypeScript & Production Build Verification
- `npx tsc --noEmit` (`npm run typecheck`): Passed with 0 errors.
- `npm run build`: Passed (`vite v8.4.4` + `vite-plugin-pwa v2.0.0`), generating `dist/index.html`, `dist/manifest.webmanifest`, `dist/sw.js`, and precaching 11 entries (~4.94 MiB).

## 3. Automated Browser Verification (Antigravity Browser Emulation)
Verified against the live Vite dev server (`http://localhost:5173/`) on both Desktop (`1280x720`) and Mobile Landscape (`844x390`) viewports:

- **Desktop (`1280x720`)**:
  - **Main Menu, Showroom & Garage**: Studio key/rim lighting cleanly illuminates all 5 cars (*VX-01 Apex*, *Kurogane GT*, *Spectre R9*, *Titan V12*, *Hyperion X*) without headlight bloom glare; Garage fits within `1280x720` (`height: 720`) with left sidebar clear of the 3D car preview; Engine Lv 1 upgrade purchase deducted 400 CR (`500 -> 100 CR`) and persisted.
  - **Environments & Road Contrast**: *Neon City*, *Mountain Rush*, *Desert Storm*, and *Coastal Highway* all render upward-facing dark asphalt with dashed yellow centerlines, edge lines, and red/white rumble curbs contrasting clearly against sand and ocean; Coastal palm sandbars sit cleanly outside guardrails.
  - **Controls, Physics & Camera**: Verified acceleration + Nitro (`Shift`), drift (`Space` + steer), brake/reverse (`S` -> Gear `R`), stationary `0 KM/H` readout, car reset (`R` -> `CAR RESET` toast), camera cycling (`C` through `close`, `hood`, `cinematic`, `chase`), and steady chase camera during reverse. High-speed sustained guardrail scraping (`176 -> 119 km/h`) on *Coastal Highway* stayed contained inside the track barrier and recovered upright without flipping.
  - **Endless Highway, Results & Leaderboard**: Endless Highway showed `SCORE`, `DISTANCE`, `INTEGRITY`, traffic, and **Bank Score** (`173 m`, `+50 CR`, `NEW PERSONAL RECORD`), updating credits (`100 -> 150 CR`) and Leaderboard `#1`.
- **Mobile Landscape Emulation (`844x390`)**:
  - Main Menu renders a compact 2x3 button grid well below the title/subtitle.
  - `.cluster-panel` centers at bottom (`344.5..499.5`) with `188.5–198.5px` horizontal clearance from `.touch-controls` (`◀`, `▶`, `NITRO`, `DRIFT`, `BRAKE`, `GAS`), zero duplicate utility buttons, and working touch `GAS`/`NITRO`/`◀` input.
- **Console / Runtime Errors**: Zero console or page errors observed across all verified steps.

## 4. Environment Distinction & Known Limitations
- **Browser Mobile Emulation vs Physical Android Device**: Mobile layout and touch pointer interactions were verified in automated desktop browser viewport emulation (`844x390`), **not** on a physical Android hardware device or Capacitor APK build.
- **Full 3-Lap Interactive Race Completion**: Automated browser runs verified countdown, driving, barriers, pause/resume/restart, and Endless Highway -> Results -> Leaderboard end-to-end; multi-lap circuit finish & ranking were verified via Vitest (`tests/race.test.ts`).
