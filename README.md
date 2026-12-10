# ITIHASA

**ITIHASA** (*"thus indeed it happened"*) is an interactive 3D spatial monograph exploring five millennia of Indian architecture, science, and material memory. Built with **Vite**, **Vanilla TypeScript (strict mode)**, **Three.js**, **Lenis**, **GSAP ScrollTrigger**, and the native **Web Audio API**, the experience runs completely self-contained with zero external 3D models, video assets, or audio files required.

---

## Project Concept

Instead of a traditional scroll page, ITIHASA arranges five historical eras along a continuous longitudinal obsidian corridor (`z = 0` to `z = -104`). As the visitor scrolls, a `CatmullRomCurve3` spline camera glides through five architectural chambers—each anchored by a raycastable hero artifact, custom GLSL atmospheric shaders, a canvas-backed procedural visual reel, and a localized 3D Web Audio soundscape:

| Epoch | Era | Chamber & Architecture | Hero Artifact |
| :--- | :--- | :--- | :--- |
| **I** | `2600 BCE` | **Indus Valley** — Mohenjo-daro Great Bath stepwell terraces & caustic water basin | **Pashupati Seal** |
| **II** | `300 BCE–500 CE` | **Classical & Golden Age** — Ajanta fluted basalt colonnade & ribbed chaitya vaults | **Siddhantic Armillary Sphere** |
| **III** | `1200–1750` | **Sultanate & Mughal** — Pointed *mehrab* arches, wireframe *jaali* screens & caustic light shafts | **Pietra Dura Astrolabe** |
| **IV** | `1857–1947` | **Resistance & Swaraj** — Civic colonnade & wind-billowing *khadi* cloth banners | **Swaraj Charkha** (velocity-linked) |
| **V** | `1947–Present` | **Republic & Cosmos** — Chandigarh-inspired brutalist monoliths & blueprint transitions | **Aryabhata Satellite** |

---

## Architecture Overview

```text
src/
├── main.ts                     # Application bootstrap, event wiring & lifecycle teardown
├── vite-env.d.ts               # Vite client & *.glsl?raw module declarations
├── styles/
│   ├── tokens.css              # Design tokens (#070709, #C89656, #E6B86A, #EDE6D6, #4CC9F0)
│   └── main.css                # Layout, Preloader, TimelineHUD, ArtifactDrawer & reduced motion
├── data/
│   ├── epochs.ts               # Canonical EpochSpec[] definitions, palettes & artifact framing
│   └── index.ts
├── core/
│   ├── Engine.ts               # WebGLRenderer, DPR clamping, resize, FPS tracking & EffectComposer
│   ├── ScrollManager.ts        # Lenis smooth scroll + GSAP ScrollTrigger on a shared ticker
│   ├── SplineCamera.ts         # CatmullRomCurve3 camera rig, pointer parallax & inspection takeover
│   ├── Accessibility.ts        # prefers-reduced-motion observer & DOM/3D motion overrides
│   ├── DebugGUI.ts             # lil-gui live tuning panel enabled via ?debug=true
│   └── index.ts
├── shaders/
│   ├── surface.vert.glsl       # Shared surface vertex shader (UVs, world position, world normal)
│   ├── water.vert.glsl         # Stepwell ripple vertex displacement & analytic normal perturbation
│   ├── water.frag.glsl         # Dual-layer golden interference caustics & Fresnel shoreline glow
│   ├── dustMotes.vert.glsl     # Corridor-wide floating particle drift & velocity response
│   ├── dustMotes.frag.glsl     # Radial glow falloff with antique gold & blueprint sparks
│   ├── eraPortal.frag.glsl     # Proximity-reactive archway veil transitioning between eras
│   ├── reliefChisel.frag.glsl  # Procedural bas-relief heightfield & raking torchlight shading
│   ├── khadiCloth.vert.glsl    # GPU vertex cloth billowing anchored at top hem
│   ├── khadiCloth.frag.glsl    # Woven warp/weft slub shading & ochre border band
│   ├── blueprint.frag.glsl     # fwidth() anti-aliased wireframe-to-solid architectural transition
│   ├── vignette.ts             # Post-processing edge vignette ShaderPass definition
│   └── index.ts
├── world/
│   ├── Chambers.ts             # Procedural geometry, shader uniforms, raycasting & animation loop
│   ├── VisualReelTexture.ts    # Offscreen 2D CanvasTexture animated historical reels (24 fps)
│   └── index.ts
├── audio/
│   ├── SpatialAudioDirector.ts # Native Web Audio synthesis, HRTF panning & optional stems
│   └── index.ts
└── ui/
    ├── Preloader.ts            # "ENTER WITH SOUND" / "ENTER SILENT" audio-unlock entry gate
    ├── TimelineHUD.ts          # Roman numerals (I–V), live BCE/CE year, telemetry & keyboard nav
    ├── ArtifactDrawer.ts       # Slide-in provenance drawer with focus management
    ├── EditorialOverlay.ts     # Semantic HTML mirror & aria-live="polite" screen-reader status
    └── index.ts
```

### Render & Scroll Pipeline
1. **`Engine`** configures `THREE.WebGLRenderer` with ACES Filmic tone mapping, clamps device pixel ratio (`maxDpr = 2`), tracks FPS every `0.5s`, and renders through `EffectComposer` (`RenderPass` → `UnrealBloomPass` → `ShaderPass(VignetteShader)` → `OutputPass`).
2. **`ScrollManager`** runs `Lenis` on `gsap.ticker` with `lagSmoothing(0)` and triggers `ScrollTrigger.update()` on scroll events, keeping scroll progress, velocity, and viewport resizes synchronized.
3. **`SplineCamera`** evaluates dual `CatmullRomCurve3` paths (`positionCurve` and `lookAtCurve`) with frame-rate-independent exponential damping, camera-basis pointer parallax, and smooth blend takeover (`inspectArtifact` / `exitInspection`) when clicking a hero artifact.

---

## Custom GLSL Shaders

All `.glsl` shaders live in `src/shaders/` and are imported via Vite `?raw` strings (exported in `SHADERS` from `src/shaders/index.ts`):

- **`water.vert.glsl` & `water.frag.glsl`**: Applied to Chamber I's Great Bath basin (`48×48` subdivided plane). Combines concentric radial and diagonal wave displacement with dual-layer interference caustics (`#E6B86A`) and Fresnel shoreline highlights (`#4CC9F0`).
- **`dustMotes.vert.glsl` & `dustMotes.frag.glsl`**: Drives 550 additive particles spanning the entire corridor (`z = +10` to `-118`), reacting gently to `uScrollVelocity` and attenuating point size by camera distance.
- **`eraPortal.frag.glsl`**: Placed on translucent archway planes midway between adjacent chambers (`z = -13, -39, -65, -91`). Brightens via `uProximity` as the camera approaches a temporal boundary.
- **`reliefChisel.frag.glsl`**: Applied to Chamber I's Pashupati steatite tablet and Chamber II's Ajanta stone bases and vault arches. Computes finite-difference surface normal perturbation from a procedural chisel pattern for raking directional highlights.
- **`khadiCloth.vert.glsl` & `khadiCloth.frag.glsl`**: Applied to Chamber IV's four suspended *khadi* banners. Anchors the top edge (`uv.y == 1.0`), displaces cloth folds along `z` in proportion to `uScrollVelocity`, and renders a woven warp/weft texture.
- **`blueprint.frag.glsl`**: Applied to Chamber V's brutalist monoliths and overhead *brise-soleil* beam. Uses `fwidth()` screen-space derivatives to draw crisp architectural grid lines that sweep smoothly from `#4CC9F0` wireframe to solid concrete (`uTransition`) as the camera enters the modern chamber.
- **`vignette.ts`**: `VignetteShader` used by `Engine`'s post-processing `ShaderPass` to frame the viewport toward the `#070709` obsidian ground.

---

## Web Audio Spatial Engine

`SpatialAudioDirector` (`src/audio/SpatialAudioDirector.ts`) uses the native **Web Audio API**:

- **Entry & Unlock Flow**: Starts locked behind `Preloader` (`"ENTER WITH SOUND"` calls `unlock()`, `"ENTER SILENT"` mutes cleanly). Handles `AudioContext.resume()` and plays a 1-sample silent buffer for strict browser autoplay compliance.
- **3D HRTF Positioning**: Syncs `AudioListener` position/orientation with `engine.camera` every frame and routes each era through an individual `PannerNode` (`panningModel: 'HRTF'`, `distanceModel: 'inverse'`) centered at `epoch.chamberZ`.
- **Chamber Acoustics (`BiquadFilterNode`)**: Each chamber passes through an era-tuned `BiquadFilterNode` (stepwell lowpass cavity, basalt cave peaking resonance, dome shimmer, open colonnade, or wide orbital bandwidth) before reaching a velocity-responsive master filter and `DynamicsCompressorNode`.
- **Crossfading Procedural Soundscapes**:
  - **Indus Valley**: Filtered pink-noise water + vibrato pentatonic *bansuri* flute.
  - **Classical & Golden Age**: *Tanpura* (`G2-C3-C3-C2`) *jawari*-swept drone + temple bell harmonics.
  - **Sultanate & Mughal**: Bowed formant-filtered string sweeps.
  - **Resistance & Swaraj**: Scroll-velocity-modulated *charkha* wheel pulse + highpass fiber crackle.
  - **Republic & Cosmos**: Open-fifth orbital pad + telemetry beacon pings.
- **Bronze Bell Hover Resonance**: Hovering over a raycastable hero artifact invokes `triggerArtifactBell(worldPosition, epochIndex)`, synthesizing a 5-partial inharmonic bronze bell strike localized at the artifact's 3D coordinates.
- **Optional Audio Stems (`public/audio/`)**: On unlock, `SpatialAudioDirector` checks for `/audio/indus.mp3`, `/audio/classical.mp3`, `/audio/mughal.mp3`, `/audio/swaraj.mp3`, and `/audio/cosmos.mp3` (filtering out SPA HTML fallbacks). If present and decodable, stems crossfade in seamlessly over the procedural beds.

---

## `?debug=true` Mode

Append `?debug=true` to the URL (e.g., `http://localhost:5173/?debug=true`) to enable `DebugGUI` (`src/core/DebugGUI.ts`), powered by `lil-gui`. It exposes:

- **Telemetry** (read-only): live `fps`, clamped `dpr`, and `cameraZ`.
- **Post-Processing & Fog**: `exposure`, `bloomStrength`, `bloomRadius`, `bloomThreshold`, `vignetteOffset`, `vignetteDarkness`, and `fogDensity`.
- **Spline Camera**: live `scrollProgress` scrub slider, `parallaxX` / `parallaxY`, and `Jump to Epoch` dropdown.
- **System**: manual `reducedMotion` override and `audioMuted` toggle.

---

## Keyboard Shortcuts & Controls

| Input | Action |
| :--- | :--- |
| **Scroll / Wheel / Touch** | Traverse the 5 historical chambers along the spline corridor |
| `ArrowDown` | Jump smoothly to the next historical epoch |
| `ArrowUp` | Jump smoothly to the previous historical epoch |
| `Escape` | Exit active artifact inspection and return to the corridor |
| **Click Artifact / `INSPECT:` button** | Smooth camera takeover + open `ArtifactDrawer` |
| **Click Roman Numeral (`I`–`V`)** | Jump directly to the selected epoch |
| **Click `AUDIO // ...`** | Unlock, mute, or unmute the spatial audio engine |

*Note: Respects `prefers-reduced-motion: reduce` via `Accessibility` (`src/core/Accessibility.ts`), disabling CSS transitions, camera damping lag, Lenis smoothing inertia, and pointer parallax.*

---

## Local Setup

### Prerequisites
- **Node.js** `>= 20` (tested on `v26.12.1`) and **npm** `>= 10`

### Commands

```bash
# 1. Install dependencies
npm install

# 2. Start Vite dev server (http://localhost:5173)
npm run dev

# 3. Run strict TypeScript typecheck
npm run typecheck

# 4. Typecheck and build production bundle to dist/
npm run build

# 5. Preview the production build locally
npm run preview
```

To launch with live debug controls:

```text
http://localhost:5173/?debug=true
```

---

## Contributing: Adding New Historical Eras or Artifacts

1. **Register Era Metadata (`src/data/epochs.ts`)**:
   - Extend `EpochId` with your new union slug.
   - Add an `EpochSpec` entry to `EPOCHS` with a unique `numeral`, `era`, `chamberZ` (continuing `-CHAMBER_SPACING * index`), `scrollRange`, `palette`, and `artifact` (`localPosition`, `inspectOffset`, `inspectLookOffset`).
   - Update `EPOCH_YEAR_ANCHORS` in `src/ui/TimelineHUD.ts` if you want the interpolated `YEAR` HUD readout to span additional anchor dates.
2. **Build Chamber & Raycastable Artifact (`src/world/Chambers.ts`)**:
   - Add a builder method (e.g., `buildMyEraChamber(group, epoch)`) and register it inside `builderMap` in `buildEpochChamber`.
   - Wrap the hero artifact meshes in a `THREE.Group` and call `this.registerArtifact(group, epoch, artifactGroup, hitRadius)` so raycasting, hover halos, and camera inspection framing work automatically.
   - Dispose all newly allocated geometries, materials, and textures via `this.track(...)`.
3. **Add Visual Reel Graphics (`src/world/VisualReelTexture.ts`)**:
   - Add a `case` for the new `epoch.id` inside `drawEpochMotif()` to render bespoke procedural 2D canvas telemetry on the chamber's framing screen.
4. **Add Chamber Acoustics & Soundscape (`src/audio/SpatialAudioDirector.ts`)**:
   - Add an optional stem URL to `DEFAULT_STEM_URLS`, an acoustic filter profile in `createChamberAcousticsFilter()`, and a procedural Web Audio generator in `populateProceduralEra()`.
5. **Verify**:
   - Run `npm run build` (`tsc --noEmit && vite build`) to ensure strict TypeScript checks and shader imports pass cleanly.

