# Phase 2 verification

[Review the protagonist and controls](PHASE_2.md) · [Watch gameplay](recordings/phase-2-gameplay.mp4)

## Checks

- `npm run typecheck` and `npm run build` passed. Vite built the production package in 1.21 s after type checking. `dist/` occupied about 16 MiB. The GLB in the build matched the source file byte for byte.
- Khronos glTF Validator 2.0.0-dev.3.10 reported zero errors and zero warnings. The exported skin has 23 joints, four primitives and 48,913 triangles. The measured min-to-max height of skinned vertices during idle was 1.776 m.
- `npm run test:browser` passed on the Vite dev server and in production smoke mode with `PREVIEW=1 T60_URL=http://127.0.0.1:4173/`. Console warnings, page errors and failed resources were empty. Production omitted the review handle. The ready button appeared around 1.23 s in dev and 1.13 s in preview. Fourteen load jobs include eight texture maps, three GLBs, two font jobs and physics.
- Playwright tested Enter City, all eight seconds of the introduction, Space and Enter skips, movement in all four directions, sprint, jump, F2, mouse orbit, F3, reset, settings, sensitivity persistence, sound and all three graphics presets. A separate in-game sound check confirmed that toggling off suspended the AudioContext and toggling on resumed it.
- `npm run test:player` exercised all ten states, including both quick turns and L. The idle character kept its heading during an orbit. On the automated route there were 68 ground step events, zero airborne step events and zero extra events during the blocked and stationary interval at the basin. All three scripted jumps emitted takeoff and landing events.
- The following fixed-input trials use different render-update intervals with the same 60 Hz Rapier step. The multi-turn route endpoints agreed within 2 cm. The jump peaked about 0.91 m above its starting height and landed in every trial.

| Simulated updates/s | Walk m/s | Jog m/s | Sprint m/s | Diagonal walk m/s | Jump rise m |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 1.795 | 3.801 | 6.800 | 1.800 | 0.913 |
| 60 | 1.795 | 3.801 | 6.800 | 1.800 | 0.913 |
| 144 | 1.795 | 3.801 | 6.800 | 1.800 | 0.913 |

The basin stopped forward travel at Z 3.695 m. The character could move laterally around it, slide along the rotated bench, step from street to pavement, and stop against the coupe, a tree trunk and a building. The camera retracted from 3.73 m to 1.38 m at a facade and recovered to 3.24 m after 17 frames and 3.73 m after another 55. At the inner fountain test the boom contracted to 1.32 m before entering the spray. At spawn the camera settled at Y 2.038 m in world coordinates and projected a 1.78 m height to 43.2% of the screen.

## Performance

The local Chrome 158 headless WebGL2 path used ANGLE OpenGL on a GeForce RTX 3050 Laptop GPU, 1440 × 900, device scale 1. The standard animation frame clock ran at 60 Hz. Each park preset was sampled for 2.5 seconds. Counts are the final frame of each sample, including postprocessing. They can spike when reflections and static shadows refresh.

| View | FPS | 95th percentile frame interval | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: |
| Intro, High | 60.0 | 16.8 ms | 255 | 1,285,262 |
| Park, High | 60.0 | 16.7 ms | 235 | 1,243,046 |
| Park, Medium | 60.0 | 16.7 ms | 228 | 1,184,406 |
| Park, Low | 60.0 | 16.7 ms | 210 | 1,133,955 |
| Downtown, High | 60.0 | 16.7 ms | 159 | 983,936 |
| Waterfront, High | 60.0 | 16.7 ms | 111 | 790,529 |

`npm run profile:player` alternated the same park view with the character hidden and with the running rig and dynamic shadows enabled. The camera and city stayed fixed. After 60 warmup frames it sampled 120 frames per condition. CPU time covers JavaScript submission and animation. GPU time comes from WebGL2 disjoint timer queries, with no disjoint event reported. CPU and GPU can overlap.

| High, Central Park | CPU mean | GPU mean | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: |
| Character hidden | 0.948 ms | 3.160 ms | 227 | 1,145,220 |
| Animated character and shadow | 1.223 ms | 3.429 ms | 235 | 1,243,046 |
| Added | 0.275 ms | 0.270 ms | 8 | 97,826 |

The animation controller alone averaged 0.046 ms within the enabled sample. Two passes each draw the same four skinned primitives. The geometry in the player file is counted once in F3's character row. Full renderer counters include both passes.

An additional headless run with Chrome flags `--disable-frame-rate-limit --disable-gpu-vsync` averaged 208, 224 and 226 animation callbacks/s over three consecutive three-second samples at High, first stationary then orbiting twice. The 95th percentile intervals were 14.6, 14.2 and 13.5 ms. Three.js counters stayed at 134 geometries, 42 textures and 40 programs. This short uncapped throughput check cannot establish sustained 144 Hz display performance. Power, browser, monitor and driver settings matter.

## Capture and scope

`STILLS=1 npm run test:player` saved 12 views at 1600 × 900. `npm run record:player` wrote a 26 s, 1280 × 720, 60 fps H.264 recording with mono 48 kHz AAC. The capture clock is deterministic. I inspected decoded frames across the full video and closer gait samples against the 4–18 s reference section. The revised path stayed clear of the fountain bowl. See [the comparison](VISUAL_REFERENCE.md#phase-2-comparison) and [remaining limits](PHASE_2.md#remaining-limits).

These results cover one machine and browser. The floor and curb tests do not exhaustively cover slopes, every facade or every prop. Speaker balance, integrated GPUs and long-session memory behavior remain open.

---

# Phase 1 verification

## Test system

The workspace originally contained just the supplied reference under `references/`. The enclosing Git repository is rooted above the project. No commit, publication or deployment was performed.

The machine reported Linux x86-64, Node 20.20.2, npm 10.8.2, Git 2.43.0, Python 3.12.3 and FFmpeg 6.1.1. Blender was unavailable. Both Intel Raptor Lake-P UHD and NVIDIA GeForce RTX 3050 Laptop 4 GB hardware were visible. Chrome 158.0.8127.36 reported ANGLE on the NVIDIA GPU using OpenGL 4.5 for these tests.

## Results

- Strict TypeScript checking and the Vite production build passed. The build directory was approximately 11 MiB and contained no reference media. The physics WASM is included in a dynamically imported compatibility module.
- Playwright exercised the live app at 1440 × 900. The dev test observed the ready button about 1.09 seconds after navigation. The production smoke test observed it at 1.15 seconds. These are local observations, with no network throttling. All eight JPEGs and both GLBs loaded. The F3 resource count also includes two font jobs and the WASM initialization.
- The full suite waited through the intro, recorded the camera around 50 m above ground near the start, 23 m during the approach and 1.96 m at the resting boom. It also started again to test each of Space and Enter as skips.
- All four movement keys, sprint, a jump and grounded landing, mouse rotation, F2, ascent and descent, F3, R, Tab, sound toggle, preset changes and persistence of the sensitivity setting passed. A 90-step 4.8 m/s test travelled 7.198 m against a 7.2 m target. The fountain stopped forward movement at Z ≈ 3.70 m and allowed lateral movement. The test sphere sweep shortened a 4.15 m boom to 1.44 m before the fountain.
- A separate preview test loaded the production files, entered the city, skipped the intro, displayed FPS and checked that the development handle was absent. The final dev and preview tests recorded no console warnings, page errors or failed assets.

## Measurements

The script measures requestAnimationFrame timestamps. This display path appears capped at 60 Hz. FPS values are rounded to one decimal. Counts show a single sample at the end of each interval and can vary on frames that refresh the shadow map or water reflection.

| Scene | Preset | Sample | FPS | 95th percentile interval | Draw calls | Triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Intro approach | High | 3.35 s | 60.0 | 16.7 ms | 248 | 1,187,532 |
| Park | High | 2.5 s | 60.0 | 16.8 ms | 226 | 1,145,004 |
| Park | Medium | 2.5 s | 60.0 | 16.8 ms | 219 | 1,086,364 |
| Park | Low | 2.5 s | 60.0 | 16.7 ms | 201 | 1,035,913 |
| Downtown | High | 2.1 s | 60.0 | 16.7 ms | 150 | 876,138 |
| Waterfront | High | 2.1 s | 60.0 | 16.7 ms | 106 | 741,610 |

The separate moving-camera traversal ran three 20-second orbits at High, varying camera altitude between 12 and 62 metres around a 171 m radius. The laps averaged 60.0 FPS each, with 95th percentile intervals of 16.8, 16.8 and 16.7 ms. Three.js reported 130 geometries, 35 textures and 36 shader programs at the end of each lap.

## Limits

- These measurements do not establish sustained performance on integrated graphics, battery power, other browsers, high-DPI monitors or displays above 60 Hz. The 30 FPS lower-end target is unverified. Renderer counters provide a short resource stability check. Heap and VRAM usage need separate profiling.
- Visual review sampled eleven poses and multiple preview iterations. Thin geometry can alias at distance. Detail batches can change visibly, shadows are cached within regions, and the ocean reflection can lag fast camera rotations. The sky uses layered procedural noise, with a separate art-directed sun disc.
- Collision testing covered the principal controller functions, fountain and a boom obstruction. Individual props and building edges have approximate or absent collision shapes. Flight intentionally bypasses collisions. Walkable interiors, remote shore, water traversal and interaction are out of scope.
- Audio activation and settings were exercised. Subjective listening quality, full-city manual walkthrough, cross-browser testing and long-session profiling remain open.
