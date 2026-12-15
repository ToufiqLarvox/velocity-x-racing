# Google Play Screenshots Guide — Velocity X Racing

Google Play requires at least **2** (recommended **4–8**) high-resolution screenshots (`16:9` landscape, e.g., `1920×1080` or `1280×720`, PNG or JPEG) captured from actual Android gameplay once tested on a physical device or Android emulator:

1. **01-main-menu-showroom.png** — Main Menu showing the 3D rotating *VX-01 Apex* showroom and navigation.
2. **02-neon-city-circuit.png** — Circuit Racing on *Neon City* with AI opponents, nitro boost active, and touch controls visible.
3. **03-mountain-rush-tunnel.png** — Driving through the illuminated *Mountain Rush* rock tunnel with radial HUD tachometer.
4. **04-garage-customization.png** — 3D Garage showcasing unlocked supercars, stat bars, paint swatches, and upgrades.
5. **05-coastal-highway.png** — *Coastal Highway* oceanfront viaduct racing view.
6. **06-endless-highway.png** — *Endless Highway* traffic weaving with score & near-miss HUD.

Capture directly via ADB when a device/emulator is connected:
```powershell
adb exec-out screencap -p > docs/google-play/01-main-menu-showroom.png
```
