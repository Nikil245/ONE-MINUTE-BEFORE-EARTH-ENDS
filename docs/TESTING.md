# Phase 14 performance and stability

Use the browser setup and local servers below. Run GPU workloads serially with a 60 Hz display or equivalent browser refresh rate. The development tests use temporary browser profiles. The production test takes keyboard input through Playwright and rejects missing assets, duplicate model requests and exposed development controls.

```sh
node tests/phase-14/geometry.mjs
node tests/phase-14/grid.mjs
node tests/phase-14/settings.mjs
node tests/phase-14/views.mjs after
node tests/phase-14/profile.mjs final
node tests/phase-14/production.mjs
```

The geometry test uses Git object `3b8c631` as its source. The grid test forces the original Rapier queries even when the grid reports free space. The settings test cycles the actual menu at DPR 2. The views script writes eleven PNGs in `.phase14/after`. To repeat the baseline, serve the checkpoint on the development port, then run the same views and profile commands with `before` as the argument. Return to the current game for the commands above. Give new trials distinct names to retain the supplied comparison. Run `node tests/phase-14/report.mjs final` to regenerate the [CSV](performance/phase-14.csv) from the two profile directories.

The profiler accepts `T60_URL` and an optional `ONLY` regular expression such as `firefox-High`. It uses Linux `ps` for RSS and optional `nvidia-smi` for device counters. The live build check accepts `PREVIEW_URL`. To compare production startup, serve the checkpoint build at `BASELINE_URL` (default port 4184) and the current build at `PREVIEW_URL` (default port 4173). Run `node tests/phase-14/loading.mjs` for four paired loads per browser with alternating order. Use [the test report](PHASE_14_PROGRESS.md#regression-results) for the campaign, timeline and replay suites.

For a separate gameplay capture, run `node tests/phase-14/record.mjs` with Vite on 5173. It writes `.phase14/game.webm` and `.phase14/recording.json`. The recording uses variable frame timestamps. The audio fades below are timed for the supplied take. Check the cut and the start of the repeated street conversation before reusing them on another take.

```sh
ffmpeg -i .phase14/game.webm -c:v libx264 -crf 17 -preset fast -pix_fmt yuv420p -fps_mode vfr -af "volume='clip(max((11.15-t)/0.35,(t-12.16)/0.34),0,1)':eval=frame,afade=t=out:st=25.75:d=0.49" -c:a aac -b:a 192k -movflags +faststart docs/recordings/phase-14-performance.mp4
```

# Phase 13 interception

Run the [interception checks](PHASE_13_PROGRESS.md#verification) with a fresh profile. Start Vite on 127.0.0.1 port 5173. Use `npm run build` and serve the result with `npm run preview -- --host 127.0.0.1` on port 4173. Run each GPU test separately. Playwright needs Chrome at `CHROME` or `/usr/bin/google-chrome` and its matching Firefox. If needed, set `PLAYWRIGHT_BROWSERS_PATH` and run `npx playwright-core install firefox`.

```sh
node tests/phase-13/verify.mjs
node tests/phase-13/production.mjs
```

The first script samples the live development renderer and checks the nose against every source triangle. It also checks both accessibility controls, mute, three debris budgets, the held ending, repeated playback, skip, restart and rewind. The production test uses real time, a disposable browser profile with two discovered endings, and the Journal UI. It logs frame intervals and audio offsets on Chrome and Firefox. Set `ENGINE=chromium` or `ENGINE=firefox` to isolate one run.

To regenerate the current footage, run `node tests/phase-13/stills.mjs` and `node tests/phase-13/record.mjs`. Both overwrite their corresponding current media. Keep the archived before frames. Capture requires FFmpeg with libx264 and AAC and uses the ignored `.phase13/frames/` directory for temporary JPEGs. The game and recorder use `public/interception.ogg` directly. The optional audio authoring script needs the original private Sound WAV.

# Phase 7 verification

[Results, media and remaining limits](PHASE_7_PROGRESS.md). Run `npm run build` and start the two Vite servers as described under Phase 5. Use an empty browser profile and run one GPU workload at a time. The final QA cross-browser script needs the Playwright Firefox executable to run both browsers. Check the browser list and the click results in its output.

```sh
node tests/phase-7/contacts.mjs
node tests/phase-7/obstructions.mjs
node tests/phase-7/voices.mjs
node tests/phase-7/gestures.mjs
node tests/phase-7/map.mjs
node tests/phase-7/brakes.mjs
node tests/phase-7/shadows.mjs
node tests/phase-7/geometry.mjs
node tests/phase-6/city-life.mjs
node tests/final-qa/verify-endings-and-life.mjs
node tests/final-qa/cross-browser-prod.mjs
node tests/phase-5/production-route.mjs
COMET=1 node tests/phase-5/production-route.mjs
```

The contacts test compares projected shadow positions with the rendered instance IDs during forced incursions. The old QA field `pedShadowOrphaned` simply compares shadow counts and also returns true when both body and shadow stay visible. Obstructions samples 1,800 ticks per scenario. Voices checks stereo PCM and silence, the Journal, reload and clearing. Map covers controls, hidden destinations and rapid panel changes. Brakes straddles the exact impact boundary. Shadows counts actual sun shadow updates at cell boundaries. Geometry checks the identity of meshes first registered during the interceptor shot and verifies stable counts over four replays. The production Comet driver in `hud-route.mjs` runs inside the preview page via the Phase 5 harness. It requires the default visible map.

To refresh the continuous gameplay and stills with Chrome and FFmpeg, run the commands below. Add `STILLS=1` to the first command for just the gameplay frames. Save the two UI shots separately to avoid replacing the movie frames with test fixtures.

```sh
PHASE7=1 node scripts/record-city.mjs
out=$(mktemp -d)
OUT="$out" node tests/phase-7/map.mjs
OUT="$out" node tests/phase-7/voices.mjs
cp "$out"/{settings,journal}.jpg docs/screenshots/phase-7/
```

# Phase 6 verification

See the [city life report](PHASE_6_PROGRESS.md). Keep the development and preview servers on ports 5173 and 4173 as described below. Run one browser suite at a time.

```sh
node tests/phase-6/city-life.mjs
STILLS=1 node scripts/record-city.mjs
node scripts/record-city.mjs
```

The new test uses a fresh browser, checks the three density settings and plays the full descent. It samples the minute at 30 Hz, checks vehicle footprints on both local axes, crossing clearances and light states, then compares actual route data halfway back through reversal. It checks the restoration of the instance matrices, wheel angles, visible bone palettes, physics counts and the paths of all agents for three loops. An isolated simulation checks lateral clearance for a slow Comet, replays the changed route in reverse and renders the street audio offline to check that it falls silent. The existing Phase 5 gameplay test below is the mission access check.

The last command refreshes both stills and video with Chrome and FFmpeg. The middle command is a faster stills-only pass. Both use gameplay controls and the live renderer. Neither command updates any earlier gallery.

# Phase 5 verification

See the [routes, screenshots, recordings and results](PHASE_5_PROGRESS.md). Run `npm run build`, then leave `npm run dev -- --port 5173 --strictPort` and `npm run preview -- --port 4173 --strictPort` running in separate terminals. The scripts create isolated browser contexts. Use one GPU test at a time.

```sh
node tests/phase-5/gameplay.mjs
node tests/phase-5/regression.mjs
node tests/phase-5/preview.mjs
node tests/phase-5/production-route.mjs
COMET=1 node tests/phase-5/production-route.mjs
node tests/phase-5/profile.mjs
```

- Gameplay walks and drives from spawn using keyboard and mouse events. Each tick advances the actual controllers by 1/60 s. It checks all four ending screens, two final routes, journal completion and reload.
- Regression uses targeted fixtures to test migration, frame stalls, audio, pause, failed attempts, door interruptions, sight lines, lab physics, repeated resets and cleanup.
- Preview checks live production controls and debug isolation. To repeat with Firefox, install the matching browser with `npx playwright-core install firefox` and set `FIREFOX=1` for the preview test.
- The production route records a successful input trace and the save earned before the final run on development. It copies that save into a fresh preview context and replays only input events against the real clock. It needs a steady 60 Hz display. The default route sprints. The Comet run now reads the live HUD to steer and brake. Use `OPEN_LOOP=1 COMET=1` to diagnose the original timing-sensitive input trace. The script reports the visible prompt at each interaction. Check the regular gameplay test for repeatable vehicle coverage.
- The scene profiler measures actual animation frame intervals while stepping one gameplay tick per frame. It skips travel between samples. The separate production route measures sustained play.

To refresh only Phase 5 media, run both gameplay and regression with `STILLS=1`, then `node scripts/record-endings.mjs` with FFmpeg installed. The recorder samples deterministic gameplay and renders the game's Web Audio graph offline.

## Regression matrix

Run the existing [city, player and vehicle checks](../README.md) and Phase 4 checks below. Keep `T60_STILLS` outside the approved gallery when running city captures. The independent [Gemini suite](../tests/gemini-phase4-qa/README.md) supports separate stress and continuous runs.

```sh
node tests/gemini-phase4-qa/phase4-gameplay-qa.mjs
node tests/gemini-phase4-qa/measure-routes.mjs
SKIP_SESSION=1 node tests/gemini-phase4-qa/phase4-stress-perf.mjs
SKIP_STRESS=1 SESSION_SECONDS=100 node tests/gemini-phase4-qa/phase4-stress-perf.mjs
```

Omitting both flags runs the full preset and stress suite with a default 900-second continuous session. The production checks now expect hidden F3 stats. RST-07 requires Settings to keep the car in place until the dialog closes. The gate fixture unlocks after actor reset because reset relocks the gate.

# Phase 4 verification

See the [loop report and evidence](PHASE_4_PROGRESS.md). Use the development and preview servers described below. The new checks require Chrome with WebGL2.

```sh
node tests/phase-4/gameplay.mjs
node scripts/profile-loop.mjs
node scripts/record-loop.mjs
```

The browser suite advances the live game and samples boundary frames without waiting for an entire minute between fixtures. The timing test supplies independent 30, 60 and 144 Hz updates to the same Timeline class. Scripted route tests steer via camera yaw and movement keys. They reach both terminals without teleporting. Separate impact tests place the player by the Comet, then use E to enter or exit. The suite also checks authorization, the ending, replay, pause sources, actual window instance transforms, ten interruption cycles and post-warm-up object counts.

The final run logged 78 passing Phase 4 assertions. It also tested the one-millisecond deadline, reload persistence, graphics scaling, reduced effects and muted audio. Independent city QA passed 40/40 and vehicle QA passed 56/56.

The profiler uses real animation frame timestamps at 1440 × 900, steps the simulation at 60 Hz per frame and skips intervening idle time. Run it without concurrent GPU tests. The recorder uses a fresh browser session, deterministic inputs, the game audio graph and FFmpeg. It replaces only the Phase 4 media. Reference and test files remain outside the production bundle.

# Phase 3B verification

See [gameplay, performance and open issues](PHASE_3B_PROGRESS.md). The vehicle suite now runs 56 checks. With Vite running, use `node tests/gemini-vehicle-qa/run-all.mjs` for the live matrix and `node scripts/profile-vehicle.mjs` for the matched rendering comparison and downtown route. The independent [candidate checks](comet-v2/BLENDER_BUILD.md) still validate the original export. The production asset audit checks byte equality.

# Phase 2.7 verification

[Repair report and ten screenshots](PHASE_2_7.md) · [18-second gameplay recording](recordings/phase-2-7.mp4)

## Results on 29 December 2026

| Check | Before | Repaired |
| --- | --- | --- |
| TypeScript, production build, browser and player suites | Passed | Passed |
| Independent city QA | 33 passed, 6 failed, preview skipped. A8 passed separately with preview enabled. | 40/40 with preview, including 9/9 collisions |
| Vehicle QA | 8 passed, ASSET-08 failed, 46 pending | 9 passed, 0 failed, 46 pending |
| Blender native GLB imports | Historical inspection required sanitized copies | Both production files imported directly |
| Additional live collision tests | Added this phase | Passed |

Development requires Vite on port 5173. Start the preview on 4173 after building. Use separate terminals for those two servers. Run the browser suites sequentially on an otherwise idle GPU.

```sh
npm run typecheck
npm run build
npm run dev -- --port 5173 --strictPort
npm run preview -- --port 4173 --strictPort
npm run test:browser
npm run test:player
WITH_PREVIEW=1 node tests/gemini-qa/run-all.mjs
node tests/gemini-vehicle-qa/run-all.mjs
PROFILE=1 node scripts/repairs.mjs
/snap/bin/blender -b --factory-startup --python-exit-code 1 -P scripts/validate-vehicles.py
```

The browser run reported no warnings, console errors, page errors or failed requests. Preview excluded the development review handle. All ten animation states passed. At 30, 60 and 144 simulated updates/s the 60 Hz controller maintained a 0.913 m jump and 1.795 / 3.801 / 6.800 m/s walking, jogging and sprinting speeds. The route produced 68 footfalls, none airborne or blocked, with three takeoffs and three landings. The boom retracted to 1.38 m, recovered to 3.24 m after 17 frames and returned to 3.73 m.

### Regression coverage and corrected assumptions

- D1, D3, D4, D5, D6 and D7 failed before repairs. D7 now also asserts the recovery position, zero Explorer velocity, heading and idle state.
- D4's original sedan assertion checked Y below 0.5 m at tick 45. Input at tick 10 and anticipation put takeoff at tick 18. At tick 45 a correctly blocked character was still descending at Y 0.793. At tick 60 it was at Y 0.020. D4 now runs through tick 70, asserts the peak range on both cars, checks the approach side, requires grounding below 0.2 m with no reset and retains the escape checks. The old Comet starting point at Z −19 is on the curb side of the road.
- PRE-01 expected the obsolete 0.61 m half-height. It now compares the collider against the loaded 1.255 m roof, including the 0.6275 m half-height, exact count, center, footprint and yaw. ASSET-08 covers both GLBs, all three float attributes, actual accessor extrema, unit normals, bounds, wheel contacts, material sets and triangle counts.
- `scripts/repairs.mjs` runs against the live development world. It checks Three.js bounds, six vehicle approaches at 30 jump timings each, roof drops and elevated running jumps, corners, seams, bridge joints, bench and car-height launches, camera filtering, unlocking and relocking both gates, and a held sprint fall on a two-step frame. Recovery must suppress false audio and clear the gait, input and camera history. Synthetic platforms and audio interception are confined to that browser session. Omit `PROFILE=1` for just the regressions.

## Phase 2.7 performance

Zorin OS 18.1, Chrome 158 headless WebGL2, ANGLE OpenGL 4.5 on the NVIDIA GeForce RTX 3050 4 GB Laptop GPU, 1440 × 900, DPR 1, 60 Hz animation clock. The first six rows compare the independent Group E baseline with the first complete repaired run. A second full pass on the final files also scored 40/40, with all six views at 60 FPS and 16.7–16.8 ms p95. The final five are additional High preset samples from `scripts/repairs.mjs`. Stationary and jog samples ran for 2.5 s each, sprint for 4.5 s. All measured views averaged 60.0 FPS. Dashes indicate no matching pre-repair sample.

| View | Before p95 ms | Repaired p95 ms | Repaired final calls | Repaired final triangles |
| --- | ---: | ---: | ---: | ---: |
| Central Park High | 16.8 | 16.7 | 235 | 1,239,954 |
| Central Park Medium | 16.7 | 16.7 | 228 | 1,181,314 |
| Central Park Low | 16.7 | 16.7 | 210 | 1,130,863 |
| Downtown | 16.7 | 16.8 | 159 | 980,844 |
| Waterfront | 16.8 | 16.7 | 205 | 1,574,856 |
| Sprint | 16.7 | 16.8 | 158 | 979,480 |
| Meridian Research | — | 16.8 | 154 | 903,670 |
| Coastal Defense | — | 16.7 | 151 | 876,100 |
| Jog | — | 16.8 | 163 | 995,328 |
| Camera against facade | — | 16.8 | 192 | 1,057,854 |
| Comet approach | — | 16.7 | 197 | 1,180,244 |

The original Phase 2 park, downtown and waterfront samples below also measured 60 FPS. The matched Group E p95 differences were at most 0.1 ms. The sprint had no frame intervals over 20 ms in either run. Waterfront calls ranged from 111 to 205 both times as reflections refreshed. A separate repaired browser test sampled the lighter waterfront frame at 111 calls and 787,437 triangles. Thirty resets kept the same 134 geometries, 42 textures and 40 shader programs. The ten preset cycles passed. These short, capped samples show no material frame-time regression. They do not establish sustained performance on a high-refresh display.

---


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
