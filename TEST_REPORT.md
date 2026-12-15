# Test Report — Velocity X: Ultimate Racing

## 1. Automated Unit & Integration Tests (Vitest)
Executed via `npm test` (`vitest run`) across 6 test files (9 tests total):

| Test Suite | Scope Verified | Status |
| --- | --- | --- |
| `tests/physics.test.ts` | Rapier3D WASM init, 4-wheel suspension grounding, `-Z` forward acceleration, `-X` left steering, nitro drain, brake-to-reverse | Passed |
| `tests/tracks.test.ts` | All 4 tracks (`neon-city`, `mountain-rush`, `desert-storm`, `coastal-highway`) spline closure, non-self-intersection, checkpoint count, on-road vs off-road projection | Passed |
| `tests/race.test.ts` | Countdown transition, strict sequential checkpoint validation (blocks lap skipping), 2-lap finish & ranking, Time Trial ghost sample interpolation | Passed |
| `tests/ai.test.ts` | `AIDriver` countdown hold, spline steering/progress, `InputManager` keyboard + touch merging & blur input clearing | Passed |
| `tests/save.test.ts` | Versioned `localStorage` defaults, corrupted JSON recovery, car unlocks, upgrades, paint/wheel customization, settings & record persistence | Passed |
| `tests/touch.test.ts` | `TouchControls` simultaneous multi-touch steering + gas and `pointercancel` cleanup | Passed |

## 2. TypeScript & Production Build Verification
- `npx tsc --noEmit` (`npm run typecheck`): Passed with 0 errors.
- `npm run build`: Passed (`vite v8.4.4` + `vite-plugin-pwa v2.0.0`), generating `dist/index.html`, `dist/manifest.webmanifest`, `dist/sw.js`, and precaching 11 entries (~4.94 MiB).

## 3. Automated Browser Verification (Antigravity Browser Emulation)
Verified against live Vite dev server (`http://127.0.0.1:5173/`) on both Desktop (`1280x720`) and Mobile Landscape (`844x390`) viewports:

- **Desktop (`1280x720`)**:
  - Loading screen completed and Main Menu (`[data-screen="menu"]`) rendered with 3D showroom canvas and credits display.
  - Garage & Customization displayed all 5 cars; Velocity Red paint and Turbofan GT wheels updated the live 3D car preview.
  - Settings changes (`Medium` quality, `Rain: ON`) and car paint persisted across `page.reload()`.
  - Circuit Race (`Start Race`) started cleanly with countdown (`3..2..1..GO!`), keyboard throttle + nitro + steering accelerated to `214–227 km/h` through gear `6` with nitro drain, `C` cycled camera (`CAM: CLOSE`), `Escape` opened Pause menu, Resume and Restart Race worked cleanly.
  - Time Trial on **Mountain Rush** and **Endless Highway** (with traffic vehicles and distance/score HUD) both launched and ran cleanly.
- **Mobile Landscape Emulation (`844x390`)**:
  - Verified `.touch-controls` (`◀`, `▶`, `NITRO`, `DRIFT`, `BRAKE`, `GAS`, `CAM`, `RST`, `❚❚`) rendered without overlapping the centered `.cluster-panel` (`167–175px` horizontal clearance).
  - Pressing on-screen `GAS` accelerated the vehicle to `128–135 km/h` (gear `4`).
- **Console / Runtime Errors**: Zero console or page errors observed during browser verification.

## 4. Environment Distinction & Known Limitations
- **Browser Mobile Emulation vs Physical Android Device**: Mobile layout and touch pointer interactions were verified in automated desktop browser viewport emulation (`844x390`), **not** on a physical Android hardware device or Capacitor APK build. Real-device GPU thermal throttling, hardware touch latency, and Capacitor APK wrapping (`@capacitor/android`) remain unverified on physical Android hardware.
- **Full 3-Lap Interactive Race Completion**: Automated browser runs verified race start, driving, checkpoints/speed/gears, pause, and restart; multi-lap completion, AI rankings, and `SaveManager` record persistence were verified via Vitest (`tests/race.test.ts` and `tests/save.test.ts`).
