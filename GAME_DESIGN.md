# Game Design Document — Velocity X: Ultimate Racing

## 1. Vision & Identity
**Velocity X — Ultimate Racing** is an original, high-speed, arcade-first 3D racing game built for desktop browsers, mobile landscape browsers, and installable PWA/Capacitor packaging. Its visual identity combines dark charcoal carbon surfaces (`#0B0E14`, `#141923`), electric cyan accents (`#00F0FF`), and racing red highlights (`#FF2A4B`) with sharp metallic typography.

## 2. Core Gameplay & Handling Feel
- **Arcade-Simulation Hybrid Physics**: Built on Rapier3D (`@dimforge/rapier3d-compat`) using a dynamic chassis rigid body (`Dynamic`) paired with a custom 4-wheel raycast suspension + pacejka-inspired lateral friction model and anti-roll stabilization running at a fixed 60 Hz (`1/60s`) physics step with accumulator clamping.
- **Responsive Controls**:
  - Smooth throttle curve, progressive steering that tightens slightly at high speed to prevent spin-outs, automatic 6-speed gearbox with RPM calculation, and accessible reverse gear.
  - **Arcade Drift (`Space` / Handbrake)**: Reduces rear lateral grip while maintaining forward momentum and boosting yaw responsiveness, generating tire smoke, skid marks, and slight drift-fill for Nitro.
  - **Nitro Boost (`Shift`)**: Instant forward thrust surge + FOV punch + cyan/orange exhaust flame + speed lines; recharges slowly over time and faster while drifting.
  - **Off-Road & Recovery**: Driving outside track curb bounds increases rolling resistance and caps top speed; pressing `R` or leaving bounds resets cleanly to the last validated checkpoint aligned with the track spline.

## 3. Game Modes
1. **Circuit Racing**: Closed-loop multi-lap races (default 3 laps) against 3 AI opponents. Real-time race position (1st–4th) computed via `(lap * trackLength + splineProgress)` with strict sequential checkpoint validation so laps cannot be cheated.
2. **Time Trial**: Solo run against the clock with live sector/lap split tracking, personal best persistence, and a translucent cyan ghost car replaying the player's best lap.
3. **Endless Highway**: Procedurally recycled 3-lane highway segments with forward-moving AI traffic cars, escalating speed/traffic density tiers, distance-based scoring (`m` + near-miss bonuses), and high-score persistence.

## 4. Cars & Garage
Five original fictional supercars constructed from modular procedural 3D meshes (body shell, cockpit canopy, front splitter, rear wing, headlights, brake lights, 4 rotating/steering wheels with customizable rim styles):
1. **VX-01 Apex** *(Starter — Unlocked)*: Balanced all-rounder coupe.
2. **Kurogane GT** *(1,200 CR)*: High-grip cornering specialist with aggressive aero.
3. **Spectre R9** *(2,500 CR)*: Lightweight acceleration & drift machine.
4. **Titan V12** *(4,000 CR)*: Heavy muscle interceptor with massive top speed and nitro tank.
5. **Hyperion X** *(6,500 CR)*: Flagship prototype hypercar with elite stats across the board.

Each car supports:
- 8 Paint finishes (Metallic/Matte presets)
- 4 Wheel rim styles (5-Spoke Aero, Twin-Star, Turbofan, Carbon Mesh)
- 3 Upgrade tiers each for **Engine** (top speed + acceleration), **Handling** (grip + steering), and **Nitro** (capacity + recharge).

## 5. Racing Environments
Four distinct spline-based circuits/highways with unique palettes, sky/fog, lighting presets (Day/Night), barriers, road markings, and instanced scenery:
1. **Neon City** *(Night default)*: Futuristic elevated metropolis circuit with glowing cyan/magenta skyscrapers, light-bridges, neon gantries, and wet-asphalt reflections.
2. **Mountain Rush** *(Day default)*: Alpine switchback canyon with rocky cliffs, pine trees, guardrails, and an illuminated mountain tunnel.
3. **Desert Storm** *(Day default)*: Sun-baked canyon loop with red-rock mesas, desert scrub, dusty atmosphere, and rumble curbs.
4. **Coastal Highway** *(Day/Sunset default)*: Sweeping oceanfront viaduct with sparkling water plane, palm trees, cliffs, and suspension bridge towers.

## 6. AI Opponent System
AI drivers follow the track Catmull-Rom spline using lookahead targeting, curvature-based target speed braking, lateral lane offsets for overtaking slower/blocking cars, obstacle avoidance ray/proximity checks, and automatic stuck-recovery. Three difficulty presets (**Easy**, **Medium**, **Hard**) scale target speed percentage, cornering aggressiveness, and reaction timing without cheating physics or teleporting.

## 7. Progression & Economy
Versioned `localStorage` save schema (`velocity_x_save_v1`) storing:
- Credits (`CR`), unlocked cars, installed upgrades (Engine/Handling/Nitro levels), paint & wheel customization per car
- Personal best lap/race times per track and Endless Highway high score
- Local Top-10 leaderboard entries per track/mode
- Audio, graphics, camera, and control preferences

## 8. Audio & Visual Effects
- Procedural Web Audio synthesizer: dual-oscillator/filtered engine note tracking RPM and throttle load, gear-shift pop, tire screech noise during drift/hard braking, nitro jet whoosh, collision thud, race countdown beeps, and toggleable synthwave background music loop.
- Visuals: PBR road & car materials, directional shadows, dynamic car headlights/brake lights, nitro flame cones, pooled tire smoke/dust particles, persistent fading skid marks, optional rain streaks, and optional bloom/speed-line post-effects scaled by graphics quality presets (`Low`, `Medium`, `High`, plus `Auto` FPS-adaptive).
