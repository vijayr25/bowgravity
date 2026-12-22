# BowGravity — Ragdoll Mayhem: Stunt Archers

2D physics-based active-ragdoll archery duel built for **Web**, **Mobile browsers**, and **Android**.

- **Play on Web (GitHub Pages):** https://vijayr25.github.io/bowgravity/
- **Download Android APK:** https://github.com/vijayr25/bowgravity/releases/tag/latest *(auto-built by GitHub Actions — look for `bowgravity-debug.apk`)*

## Features
- **Stable 2D Active-Ragdoll Physics** — sub-stepped articulated limbs, PD balance forces, angle limits, knockback tumbles, recovery, and KO collapse.
- **Move Joystick + Multi-Touch Aiming** — move forward/back with the left thumb joystick (or `A`/`D` / arrow keys) while aiming with your right thumb.
- **Studio-Compressed Web Audio SFX** — arrow set/nock, dynamic bow stretching creaks, layered release whoosh, harmonic headshot ping, zombie groans, footsteps, and KO bass drop.
- **4 Distinct Maps** (`js/maps/`):
  - **Stunt Arena** (`CLASSIC`)
  - **Desert Pyramids** (`PYRAMIDS`)
  - **Zombie Land** (`SPOOKY`)
  - **Lunar Space** (`LOW-G 0.56×`)
- **5 Levels on Every Map:**
  1. `L1`: 1v1 Archer
  2. `L2`: 2 Archers (staggered arcs, no friendly fire)
  3. `L3`: 4 Unarmed Zombies (no bow — vault over center cover!)
  4. `L4`: Ambush Squad (2 Archers + 2 Zombies)
  5. `L5`: **Big Giant Boss** (`1.66×` scale, horned war-helm, `GiantArrow`, top Boss Health Bar)
- **Selectable Characters Folder** (`js/characters/`): `ACE`, `BLAZE`, `AEGIS`, and `PHANTOM` — add new heroes by dropping one file into `js/characters/`.
- **Professional 4-Tab Mobile Settings UI:** Maps & Levels, Characters, Settings (Difficulty, Drag Mode, Sensitivity, Trajectory Arc, Volume, Haptics, Fullscreen, Auto-Random Map), and Live Physics Inspector.

## Folder Structure

```text
bowgravity/
├── .github/workflows/
│   ├── build-apk.yml       # Auto-builds Android APK & publishes to Releases
│   └── pages.yml           # Deploys web game to GitHub Pages
├── index.html              # Web & mobile PWA entry point
├── manifest.json           # Landscape fullscreen PWA manifest
├── sw.js                   # Offline service worker cache
├── package.json            # Capacitor 6 Android config
├── capacitor.config.json   # Android appId (com.vijayr25.bowgravity)
├── assets/icon-512.png
├── css/styles.css
└── js/
    ├── main.js
    ├── config.js
    ├── audio.js
    ├── levels.js
    ├── maps/               # Add new map files here
    ├── characters/         # Add new character files here
    ├── engine/
    └── ui/SettingsModal.js
```

## Run Locally (Web)
```bash
python3 -m http.server 8080
```
Open `http://localhost:8080`.

## Build Android APK Locally (Optional)
GitHub Actions automatically builds `bowgravity-debug.apk` on every push to `main`. To build locally:
```bash
npm install
npm run prepare:www
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```
