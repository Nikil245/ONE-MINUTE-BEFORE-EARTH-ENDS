# T−60 Independent QA Report (Phase 2.5)

**Date:** 2026-12-29  
**Branch / Commit Audited:** `gemini-qa` @ `778d67e` (*T-60 Phase 2 complete - city and animated protagonist*)  
**Scope:** Independent non-destructive QA, automated regression testing (Groups A–E), performance profiling, and verification against existing Phase 1 & Phase 2 baselines. No production source files, assets, or dependencies were modified.

---

## 1. Test Environment & Render Path Classification

All automated tests executed locally against Vite dev (`http://127.0.0.1:5173/`) and Vite production preview (`http://127.0.0.1:4173/`) servers using Playwright Core and local Google Chrome.

| Property | Measured Value |
| --- | --- |
| Operating System | Linux x86-64 |
| Node / npm | `v20.20.2` / `10.8.2` |
| Browser | Google Chrome `158.0.0.0` (`HeadlessChrome/158.0.0.0`, `/usr/bin/google-chrome`) |
| Render Path | **Hardware-accelerated headless WebGL2** (`--enable-gpu --use-gl=angle --use-angle=gl --ignore-gpu-blocklist`) |
| WebGL Renderer (`UNMASKED_RENDERER_WEBGL`) | `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3050 4GB Laptop GPU/PCIe/SSE2, OpenGL 4.5.0)` |
| Host GPUs Present (`lspci` / `nvidia-smi`) | NVIDIA GeForce RTX 3050 4GB Laptop GPU (Driver `595.99.02`, 4096 MiB) + Intel Raptor Lake-P UHD Graphics |
| Viewport / DPR | `1440 × 900`, `devicePixelRatio = 1` |
| GPU Timer Extension | `EXT_disjoint_timer_query_webgl2` available (`disjoint: false`) |
| Installed Dependencies (`package-lock.json`) | `three@0.180.0`, `@dimforge/rapier3d-compat@0.20.0`, `gsap@3.15.1`, `vite@7.3.8`, `typescript@5.9.3`, `playwright-core@1.66.1`, `@fontsource-variable/manrope@5.3.2`, `@fontsource/barlow-condensed@5.3.1` |

> **Hardware vs. Headless Distinction:** Rendering in these tests used real NVIDIA RTX 3050 hardware acceleration via ANGLE/OpenGL (not SwiftShader software rendering). However, Chrome ran in **headless** mode with a 60 Hz compositor frame clock (except test `E7`, which ran uncapped). Headless metrics do **not** establish sustained physical 144 Hz display smoothness, real-time audio speaker mix quality, or integrated Intel UHD GPU performance.

---

## 2. Existing Baseline Verification Results

Before and alongside the independent suite, existing build and test commands were reproduced verbatim (without `STILLS=1` to preserve approved galleries):

| Command | Result | Key Observations |
| --- | --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 errors under strict TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`). |
| `npm run build` (`vite build`) | **PASS** | Built in `1.40 s`; 44 modules transformed; `dist/` cleanly generated without modifying tracked files. |
| `npm run test:browser` (dev) | **PASS** | Ready in `1301 ms`, 0 console warnings, 0 console/page errors, 60.0 FPS across Intro/High/Medium/Low/Downtown/Waterfront. |
| `PREVIEW=1 T60_URL=http://127.0.0.1:4173/ npm run test:browser` | **PASS** | Ready in `1247 ms`, `window.review === undefined`, F3 overlay displays FPS, 0 warnings/errors. |
| `npm run test:player` | **PASS** | 23 joints, 48,913 tris, all 10 animation states exercised, 68 ground steps, 0 airborne steps, 0 blocked steps, 3 takeoffs/3 landings, 43.2% screen occupancy, 30/60/144 Hz parity within 2 cm. |

---

## 3. Independent QA Regression Suite Results (`tests/gemini-qa/`)

Executed via:
```sh
WITH_PREVIEW=1 WITH_TIMELOOP=1 node tests/gemini-qa/run-all.mjs
```

### Summary by Test Group

| Group | Total | Passed | Failed | Skipped | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| **A — Application** | 8 | 8 | 0 | 0 | Startup, menu, intro, skips, presets, settings, zero errors, preview parity all pass. |
| **B — Character** | 9 | 9 | 0 | 0 | Spawn, idle grounding, Walk (Ctrl & C)/Jog/Sprint, diagonals, 30/60/144 Hz, jumps, reset, focus-loss halt all pass. |
| **C — Camera** | 7 | 7 | 0 | 0 | Orbit, pitch clamp, follow, tall walls/corners/fountain, jump & turn stability, F2 free cam, settings lock all pass. |
| **D — Collisions & Boundaries** | 9 | 3 | **6** | 0 | All 6 failures correspond to confirmed, reproducible collision/boundary defects (`BUG-001` through `BUG-007`). |
| **E — Performance & Stability** | 7 | 7 | 0 | 0 | 60 Hz locked across presets/sprint, 0 resource leaks across 30 resets & 30 preset switches, +8 draw calls / +0.17 ms GPU character overhead. |
| **TOTAL** | **40** | **34** | **6** | **0** | Zero console/page errors or failed asset requests across all 40 tests. |

---

### Detailed Results — Group A (Application)

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| `A1` | Cold load, asset loading, Main Menu | **PASS** | Ready in `1288 ms`; all `14` asset jobs loaded; `#loader` hidden, `#enter` visible, canvas `1440×900`, `mode === 'title'`. |
| `A2` | Settings open/close from title & persistence | **PASS** | Sound checkbox synced `#audio` button and `localStorage['t60.settings']`; sensitivity `1.3` persisted; `Done` & `Escape` closed dialog. |
| `A3` | Enter City & full 8 s cinematic intro | **PASS** | `#title` hidden, `#skip` visible, camera descended from `Y=50.08 m` to `Y=2.038 m`, protagonist visible during descent, settled in `walk` grounded at `[0, 0.17, 6.9]`. |
| `A4` | Graphics presets (`Low`, `Medium`, `High`) | **PASS** | Reconfigured shadow map (`1024`/`2048`/`4096`), bloom (`false`/`true`/`true`), contact AO uniform (`0`/`0`/`1`), and pixel ratio cap (`0.78`/`1`/`1`). |
| `A5` | Settings locks input/F3 & unlocks on close | **PASS** | `explorer.locked === true` while open; `F3` ignored during modal; `.close` unlocks cleanly on async `dialog` `close` event. (Note: `Tab` during `intro` also cleanly pauses and resumes `intro`.) |
| `A6` | Intro skip via `Space` and `Enter` | **PASS** | Both keys skipped cleanly from `intro` to grounded `walk` at `[0, 0.17, 6.9]`, eye `[0, 2.038, 10.609]`. Persisted sensitivity `1.3` verified across reload. |
| `A7` | Console/page errors & asset requests | **PASS** | `0` console errors, `0` console warnings, `0` page errors, `0` HTTP >= 400 responses, `0` failed requests, `0` third-party network requests. |
| `A8` | Production preview smoke test | **PASS** | `window.review === undefined`; `Enter City`, `Space` skip, and `F3` overlay (`59 FPS`, `235 draw calls`, `1,243,046 triangles`, `14 resources loaded`) verified with 0 errors. |

---

### Detailed Results — Group B (Character)

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| `B1` | Spawn at fountain, rig & grounding | **PASS** | `feet=[0, 0.170, 6.9]`, `grounded=true`, `heading=π`, `48,913` tris, `23` joints, `IDLE` state/clip. |
| `B2` | Idle grounding & drift stability (3 s) | **PASS** | `0` ungrounded frames over 180 ticks; `maxSpeed=0`; `maxDrift=0.002 m`; stayed `IDLE`. |
| `B3` | Walk (`Ctrl` & `C`), Jog (`WASD`), Sprint (`Shift`) | **PASS** | `Ctrl+S=1.800 m/s (WALK)`, `C+S=1.800 m/s (WALK)`, `S=3.800 m/s (RUN)`, `ShiftLeft/Right+S=6.799 m/s (SPRINT)`, `Ctrl+Shift=1.800 m/s`, `W+S=0 m/s`. |
| `B4` | Diagonal normalization (`W+D/A`, `S+D/A`) | **PASS** | Measured in open downtown intersection `(0, -78)`: Walk `1.800 m/s`, Jog `3.800 m/s`, Sprint `6.800 m/s` on all diagonals. |
| `B5` | Frame-rate independence (30 / 60 / 144 Hz) | **PASS** | Identical steady-state speeds (`1.8 / 3.8 / 6.8 m/s`) and identical route endpoint `[0, 0.17, 18.4167]` across all three rates (`0.000 m` divergence). |
| `B6` | Jump, land, repeated jump, mid-air prevention | **PASS** | 3 consecutive jumps peaked at `0.913 / 0.911 / 0.911 m` (`133 ms` anticipation takeoff, `633 ms` airtime, `JUMP_START -> AIRBORNE -> LAND`). Mid-air `Space` spam matched single-jump peak (`0.913 m` vs `0.913 m`). |
| `B7` | Reset (`R`) from displaced & free-cam states | **PASS** | Returned from `(22, 22)` in `free` mode to grounded `walk` at `[0, 0.172, 6.9]`, `heading=π`, `IDLE`. |
| `B8` | Focus loss (`blur`) & Settings stop movement | **PASS** | Dispatching `blur` while sprinting immediately cleared `keys` (`size=0`), dropped speed to `0`, and halted Z drift (`<0.001 m`). Opening `Tab` while moving similarly halted motion immediately. |
| `B9` | Console/page error check | **PASS** | 0 errors, 0 warnings. |

---

### Detailed Results — Group C (Camera)

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| `C1` | Mouse orbit, pitch clamp, idle heading | **PASS** | Drag rotated yaw (`0 -> -1.46 rad`) and pitch (`-0.105 -> +0.340 rad`) without turning idle hero (`heading` stayed `π`). Clamped strictly to `[-1.14, +0.34]`. |
| `C2` | Follow tracking, FOV & drift check | **PASS** | `0.000 rad` yaw/pitch drift during straight sprint; FOV eased `56.0° -> 59.99° -> 56.0°`; eye tracked protagonist cleanly. |
| `C3` | Walls, tall inside corners, fountain bowls, low pitch | **PASS** | Retracted before downtown wall (`dist < 1.5 m`, `eyeX < 8.6`), smoothly extended back to `3.73 m`, hid near mesh below `0.51 m`, retracted cleanly inside Meridian Research 90° tall inside corner (`105.6, -45.5`), retracted before fountain spray (`1.32 m`), stayed above road (`Y > 0.15 m`) at max `+0.34` pitch. |
| `C4` | Stability during jump & 180° reversals | **PASS** | Max per-frame camera Y step during jump `0.069 m`, boom stayed `3.73 m`; rapid `W/S/A/D` sprint reversals had `0.000 rad` yaw drift and max `0.076 m` eye step. |
| `C5` | Free camera (`F2`) toggle on/off | **PASS** | Preserved hero position & visibility during flight (`Y > 5.8 m`); toggling `F2` off returned to `walk`, clamped pitch from `1.0` back to `0.34`, snapped focus to hero. |
| `C6` | Settings modal blocks camera movement | **PASS** | Dragging mouse and dispatching synthetic `mousemove` (`dx=250, dy=-120`) during open Settings produced `0.000` change in `yaw`, `pitch`, and `desired`. |
| `C7` | Console/page error check | **PASS** | 0 errors, 0 warnings. |

---

### Detailed Results — Group D (Collisions & Boundaries)

| ID | Check | Status | Findings / Evidence |
| --- | --- | --- | --- |
| `D1` | Fountain basin all-sides & jump probe | **FAIL** | Walk/sprint blocked cleanly on N/S/E/W (`|coord| > 3.5 m`), **but** sprinting & jumping lands character on top of the octagonal basin collider at `Y = 1.155 m, Z = 2.522 m` (floating `29 cm` above the `0.868 m` water surface). See **`BUG-004`**. |
| `D2` | Benches, trees, pines, palms, lamps, traffic poles, bins | **PASS** | Perpendicular sprint cleanly blocked by rotated park bench (`0.66 m` clearance), park tree, pine, park lantern, Bridge Ave streetlamp, traffic pole, park bin, and waterfront palm. |
| `D3` | Downtown buildings, residential houses, porches & fences | **FAIL** | Main downtown buildings, house walls, and residential fences block walk/sprint, **but** player walks straight through residential front porch columns (`Z = 65.734`) with zero collision until hitting the house wall (`Z = 65.14`). See **`BUG-007`**. (Also noted: low residential picket fences `Y = 1.154 m` can be jumped over.) |
| `D4` | Red Comet coupe & parked sedans (sprint & jump) | **FAIL** | Horizontal collision on all 4 sides of Comet and parked sedans works and player never gets stuck, **but** jumping from flat road (`Y = 0`) vaults onto both the Comet (`Y = 1.24 m`) and parked sedans (`Y = 1.24 m`), where the shared `1.22 m` collider sits `26 cm` below the sedan's visual `1.482 m` roof. See **`BUG-006`**. |
| `D5` | Park walls, hedges, corners, curbs & exits | **FAIL** | Park walls, perimeter hedges (walk), diagonal corner walkways, and curb autostep/snap-down (`0 <-> 0.15 m`) work cleanly, **but** a randomly placed parked sedan at `(2.095, 21.31)` blocks the centerline of Central Park's South pedestrian exit (`Z = 19.97`). See **`BUG-005`**. (Also noted: park grass visual `Y = 0.195 m` sits above `0.15 m` floor collider, sinking shoes `~3.4 cm`; see **`BUG-007`**.) |
| `D6` | Secured facilities (`Meridian Research` & `Coastal Defense`) | **FAIL** | Perimeter fences (`2.74 m`) hold under sprint, **but** sprinting & jumping vaults straight over the `1.247 m` gate boom barrier into **both** Meridian Research (`Z = -42.98`) and Coastal Defense (`Z = -42.98`). See **`BUG-003`**. |
| `D7` | Waterfront railings, bridge rails, road closure, void respawn | **FAIL** | Walking/sprinting is blocked by all railings, bridge rails, and `ROAD CLOSED` barrier, and falling past `Y = -4` triggers respawn (no infinite fall). **CRITICAL:** Sprinting & jumping directly at ANY waterfront railing (North, South, East, or West) vaults over the `1.345 m` railing off the map into the ocean (`minY = -3.85 m`) -> **`BUG-001`**. Furthermore, `Physics.reset()` does not reset `Explorer`, leaving `6.8 m/s` sprint momentum and whipping the camera across the city -> **`BUG-002`**. |
| `D8` | Tight geometry trap probes | **PASS** | No trapping observed wedged between parked cars & curbs or between park benches & fountain. |
| `D9` | Console/page error check | **PASS** | 0 errors, 0 warnings. |

---

### Detailed Results — Group E (Performance & Resource Stability)

#### Scene & Preset Baselines (60 Hz Headless Hardware-Accelerated RTX 3050, `1440×900`, DPR 1)

Two consecutive full runs (Run 1 initial, Run 2 final) were recorded; both are reported honestly below:

| Scene / Condition | Measured FPS (Run 1 / Run 2) | p50 / p95 / Max Frame Interval | Hitches >20 ms | Draw Calls (Range) | Triangles (Last / Max) | Geom / Tex / Prog | Previous `TESTING.md` Baseline |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| Park, High | `60.0` / `53.2`* | `16.7 / 16.7 / 16.8 ms` (`300 ms` once in Run 2*) | `0` / `1`* | `235` (`235–235`) | `1,243,046` | `134 / 42 / 40` | `60.0 FPS`, `16.7 ms p95`, `235` calls, `1,243,046` tris |
| Park, Medium | `60.0` / `60.0` | `16.7 / 16.8 / 16.8 ms` | `0` | `228` (`228–228`) | `1,184,406` | `134 / 42 / 40` | `60.0 FPS`, `16.7 ms p95`, `228` calls, `1,184,406` tris |
| Park, Low | `60.0` / `60.0` | `16.7 / 16.7 / 16.8 ms` | `0` | `210` (`210–210`) | `1,133,955` | `134 / 31 / 40` | `60.0 FPS`, `16.7 ms p95`, `210` calls, `1,133,955` tris |
| Downtown, High | `60.0` / `60.0` | `16.7 / 16.8 / 16.8 ms` | `0` | `159` (`159–159`) | `983,936` | `134 / 42 / 40` | `60.0 FPS`, `16.7 ms p95`, `159` calls, `983,936` tris |
| Waterfront, High | `60.0` / `60.0` | `16.7 / 16.8 / 16.8 ms` | `0` | `111–205`† | `790,529` / `1,581,040`† | `134 / 42 / 40` | `60.0 FPS`, `16.7 ms p95`, `111` calls, `790,529` tris |
| **Active Sprint (Bridge Ave, High, 4.5 s)** | `60.0` / `60.0` | `16.7 / 16.8 / 16.8 ms` | `0` | `157–267`‡ | `982,572` / `1,813,784`‡ | `134 / 42 / 40` | *(Not previously measured)* |

- `*` In Run 2 only, `park_High` experienced a single `300 ms` startup-adjacent frame stall right after initial modal transition (`p50=16.7 ms`, `p95=16.7 ms`, `p99=16.8 ms`), reducing the 2.5 s average from `60.0` to `53.2 FPS`. Run 1 recorded `60.0 FPS` with `0` hitches and `maxMs=16.8 ms`.
- `†` Near the coast (`|x| > 103` or `|z| > 103`), `Horizon.ts` refreshes the planar ocean reflection every 2nd frame on High, doubling calls/triangles from `111 / 790k` to `205 / 1.58M` on refresh frames without dropping below 60 Hz on the RTX 3050.
- `‡` During active sprint movement across 17 m city shadow-map anchor boundaries (`Renderer.ts:127`), shadow-map re-render frames spiked to `267` draw calls and `1,813,784` triangles while maintaining `60.0 FPS` (`maxMs = 16.8 ms`, `0` hitches > 20 ms).

#### Resource Stability & Leak Checks (`E3`, `E4`)

| Stress Test | Geometries (Before → After) | Textures (Before → After) | Shader Programs (Before → After) | JS Heap (`performance.memory`) | Verdict |
| --- | --- | --- | --- | --- | --- |
| `E3`: 30 consecutive resets (`R`) | `134 → 134` | `42 → 42` | `40 → 40` | `41.47 → 49.43 MB` (normal V8 allocation before GC) | **PASS** (0 GPU resource growth) |
| `E4`: 10 full preset cycles (`Low→Med→High`, 30 switches) | `134 → 134` | `42 → 42` | `40 → 40` | `52.68 → 46.06 MB` | **PASS** (`Renderer.configure()` cleanly disposes shadow maps; 0 GPU leaks) |

#### Character Rendering Overhead A/B (`E5`, WebGL2 Disjoint Timer Query)

| Metric (Central Park, High) | Hidden | Visible + Dynamic Shadow | Added Cost (Measured) | Previous `TESTING.md` |
| --- | ---: | ---: | ---: | ---: |
| Draw Calls | `227` | `235` | **`+8`** (2 passes × 4 skinned primitives) | `+8` |
| Triangles | `1,145,220` | `1,243,046` | **`+97,826`** (`2 × 48,913`) | `+97,826` |
| Animation Controller CPU | — | `0.052 ms` (`0.059 ms` Run 1) | `0.052 ms` | `0.046 ms` |
| Total CPU Submit Mean | `1.276 ms` | `1.432 ms` | **`+0.157 ms`** (`+0.349 ms` Run 1) | `+0.275 ms` |
| GPU Time Mean (`EXT_disjoint_timer_query_webgl2`) | `3.120 ms` | `3.286 ms` | **`+0.166 ms`** (`+0.166 ms` Run 1, `disjoint: false`) | `+0.270 ms` |

#### Uncapped Headless Throughput Probe (`E7`, `--disable-frame-rate-limit --disable-gpu-vsync`)

- **Stationary (High, 3 s):** `216.9 FPS` average (`p50 = 1.0 ms`, `p95 = 12.5 ms`, `p99 = 70.1 ms`, `max = 70.5 ms`, `30` stalls > 33 ms).
- **Continuous Orbit (High, 3 s):** `215.0 FPS` average (`p50 = 0.9 ms`, `p95 = 15.4 ms`, `max = 86.5 ms`).
- **Engineering Interpretation:** The raw RTX 3050 GPU frame time (`~3.29 ms`, theoretical ceiling `~300 FPS`) provides ample raw headroom above 144 Hz (`6.94 ms` budget). The periodic `~70 ms` stalls occurring ~10×/second under uncapped headless Chrome are a known Chromium headless swapchain/GPU-fence backpressure artifact when `requestAnimationFrame` fires at `~1 ms` intervals faster than the GPU drains queued frames. This confirms **physical 144 Hz smoothness still requires live interactive verification on a 144 Hz display**.

---

## 4. Tests Not Executed Automatically & Manual Verification Procedures

The following checks cannot be reliably validated in headless Chrome and require manual execution:

1. **Audio Mix, Footstep Sync & Spatial Ambience (Speakers / Headphones)**
   - *Procedure:* Launch `npm run dev` in interactive Chrome -> click **Enter City** -> verify subtle fountain spray noise increases approaching `(0, 0)` and fades walking north -> walk (`C+W`), jog (`W`), sprint (`Shift+W`), jump (`Space`) -> confirm low-thump + scuff footstep cues align with visual heel strikes, takeoff/landing sounds trigger only on jump/land, no audio plays while blocked against the fountain, and toggling **Sound** in `Tab` Settings immediately mutes and unmutes audio without clicks/pops.
2. **Sustained Physical 144 Hz Display Smoothness & Frame Pacing**
   - *Procedure:* On a physical 144 Hz monitor (plugged into AC power, NVIDIA RTX 3050 active via `prime-run` or discrete GPU mode), open Chrome with `F3` overlay -> sprint continuously from Central Park (`0, 6.9`) to North Bridge (`0, -148`), east to Meridian Research (`104, -52`), and back -> observe whether 17 m shadow-anchor updates and waterfront planar reflections introduce visible micro-stutter at `6.94 ms` frame budgets.
3. **Integrated GPU (Intel Raptor Lake-P UHD) & Cross-Browser Matrix (Firefox / Edge)**
   - *Procedure:* Force integrated GPU (`DRI_PRIME=0`) and test Low/Medium/High presets at `1920×1080` and `1440×900` -> confirm Low preset meets ≥30 FPS target and check shader compilation (`contact.glsl`, `sky.glsl`, `cuffs()` `onBeforeCompile`) in Firefox WebGL2.
4. **Pointer Lock Feel & Drag-to-Look Edge Cases**
   - *Procedure:* Click canvas after intro -> test fast 360° mouse flicks -> press `Escape` to release pointer lock -> verify mouse move without holding LMB does not rotate camera -> click canvas to recapture -> test `Ctrl+W` browser tab-close prevention vs `C+W` fallback.
5. **Long-Session Memory & Thermal Stability (15+ min)**
   - *Procedure:* Open Chrome Task Manager / DevTools Performance Monitor during a 15-minute exploration session across all 6 districts with repeated `R` resets and `Tab` preset switches -> confirm flat GPU memory and JS heap sawtooth without upward drift.

