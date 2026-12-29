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
