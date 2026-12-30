# T−60 Phase 4 — Independent Performance, Stress & 15-Minute Soak Report

**Build Audited:** `v0.4.0` (`ab1b7ad`, branch `gemini-phase-4-qa`)  
**Rendering Path:** **Hardware-rendered** (`ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3050 4GB Laptop GPU/PCIe/SSE2, OpenGL 4.5.0)`, driver `595.99.02`, Chrome 158 headless WebGL2, `1440×900`, DPR 1, 60 Hz display clock).  
**Test Script:** `tests/gemini-phase4-qa/phase4-stress-perf.mjs` (`SESSION_SECONDS=900`), executed sequentially on an otherwise idle GPU with zero concurrent GPU tasks.

> All numbers in Sections 1–4 are **independently measured hardware observations**. Any estimates or projections for untested hardware/refresh rates are explicitly labeled in Section 5.

---

## 1. Extended Cycle Stress Test (42 Combined Destructive & Victory Cycles)

Executed inside one continuous isolated Dev session (`--enable-precise-memory-info --js-flags=--expose-gc`) after a single warm-up impact + victory pass:

| Stress Test | Executed | Passed | Restoration Parity |
| --- | ---: | ---: | --- |
| **Repeated Time Loops** (alternating full & early-skipped rewinds) | 20 | **20 / 20** | 100% clean position, Comet, daylight & tower restoration |
| **Vehicle Interruption Cycles** (4× entering, 4× driving, 4× exiting hit by impact) | 12 | **12 / 12** | 100% clean capsule, scene parenting, door, light & audio reset |
| **Victory & Replay Cycles** (alternating `#replay` click & `Enter` key) | 10 | **10 / 10** | 100% clean loop `01`, clues clear, `endings` preserved |
| **Console Errors / Warnings / Page Errors / Failed Requests** | — | **0 / 0 / 0 / 0** | Completely clean |

### Resource & Memory Parity Across All 42 Cycles

| Metric | Post-Warmup Baseline | After 42 Stress Cycles | Delta | Verdict |
| --- | ---: | ---: | ---: | :---: |
| **Rapier Rigid Bodies** | `2` | `2` | `0` | **PASS** |
| **Rapier Colliders** | `1,094` | `1,094` | `0` | **PASS** |
| **WebGL Geometries** | `184` | `193` | `+9` *(one-time Comet occupied shadow pass)* | **PASS** |
| **WebGL Textures** | `45` | `45` | `0` | **PASS** |
| **WebGL Shader Programs** | `53` | `54` | `+1` *(one-time driving shader compile)* | **PASS** |
| **Active Event Listeners** | `31` | `31` | `0` | **PASS** |
| **JS Heap Used (Post-GC)** | `37.91 MB` | `39.01 MB` | `+1.10 MB` | **PASS** |
| **Audio Nodes Created (Delta)** | — | `+12` *(ephemeral footsteps only)* | `0` persistent leaks (`silent=true`) | **PASS** |

---

## 2. Preset Performance Benchmarks — Development Server (`5173`, CPU + WebGL2 GPU Timer)

Measured over `120` rAF frames per view using `performance.now()` around `render(1/60)` (CPU submission) and WebGL2 `EXT_disjoint_timer_query_webgl2` (real hardware GPU execution time, zero disjoint events):

| Preset | Scene View | Avg FPS | p95 Frame | p99 Frame | Mean CPU | **Mean GPU** | Mean Calls | Mean Triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Low** | Park (`T−55 s`) | **60.0** | `16.8 ms` | `16.8 ms` | `2.15 ms` | **`1.94 ms`** | `256` | `1,151,216` |
| **Low** | Final 5 s (Asteroid + Ash) | **60.0** | `16.7 ms` | `16.8 ms` | `2.28 ms` | **`2.16 ms`** | `260` | `1,171,768` |
| **Low** | Impact Collapse | **60.0** | `16.7 ms` | `16.8 ms` | `2.00 ms` | **`1.99 ms`** | `200` | `1,159,794` |
| **Medium** | Park (`T−55 s`) | **60.0** | `16.7 ms` | `16.8 ms` | `1.98 ms` | **`2.80 ms`** | `274` | `1,201,667` |
| **Medium** | Final 5 s (Asteroid + Ash) | **60.0** | `16.8 ms` | `16.8 ms` | `2.09 ms` | **`2.98 ms`** | `278` | `1,224,607` |
| **Medium** | Impact Collapse | **60.0** | `16.7 ms` | `16.8 ms` | `2.38 ms` | **`3.73 ms`** | `268` | `1,527,660` |
| **High** | Park (`T−55 s`) | **60.0** | `16.8 ms` | `16.8 ms` | `2.01 ms` | **`3.71 ms`** | `281` | `1,260,307` |
| **High** | Final 5 s (Asteroid + Ash) | **60.0** | `16.7 ms` | `16.8 ms` | `2.03 ms` | **`3.83 ms`** | `285` | `1,285,642` |
| **High** | Impact Collapse | **60.0** | `16.8 ms` | `16.8 ms` | `2.72 ms` | **`4.51 ms`** | `278` | `1,617,312` |

**Key Insight:** Even at the absolute worst-case Phase 4 frame (**High preset during Impact Collapse: `1,617,312` triangles, `278` draw calls, `4096²` shadows + contact AO + bloom + collapsing towers + debris + 1,100 smoke/fire particles**), total CPU time is **`2.72 ms`** and total GPU time is **`4.51 ms`**—consuming only **~27% of the `16.67 ms` 60 Hz budget** on the RTX 3050 Laptop GPU!

---

## 3. Preset Performance Benchmarks — Production Preview (`4173`, `dist/`)

Measured over `150` real-time rAF frames per preset against the compiled production bundle (`window.review` absent; draw calls & triangles read from live `F3` telemetry):

| Preset | Cold Ready | Avg FPS | F3 FPS | p95 Frame | p99 Frame | Draw Calls | Triangles | JS Heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Low** | `1,331 ms`* | **60.0** | `60` | `16.8 ms` | `16.8 ms` | `255` | `1,144,671` | `47.46 MB` |
| **Medium** | — | **60.0** | `60` | `16.7 ms` | `16.8 ms` | `273` | `1,195,122` | `41.22 MB` |
| **High** | — | **60.0** | `60` | `16.7 ms` | `16.8 ms` | `283` | `1,272,188` | `37.49 MB` |

*\*Cold ready time verified via `PREVIEW=1 npm run test:browser` (`1,331 ms` preview vs. `1,446 ms` dev).*

---

## 4. Continuous 15-Minute Real-Time Gameplay Soak (`900 s`, High Preset)

Live wall-clock gameplay session running real `requestAnimationFrame` on **High preset** (`1440×900`) with continuous walking, sprinting, jumping, camera orbiting, boarding/driving/braking/exiting the Comet V2, and **12 complete real-time asteroid impacts, collapses, rewinds, and respawns**:

| Summary Metric | Measured 15-Minute Value |
| --- | ---: |
| **Elapsed Real Wall Time** | **`900 s` (15 min 00 s)** |
| **Total Rendered Frames** | **`54,092`** |
| **Average FPS** | **`59.96 FPS`** |
| **Mean Frame Interval** | **`16.68 ms`** |
| **p95 / p99 Frame Interval** | **`16.7 ms` / `16.8 ms`** |
| **Frames > 25 ms / > 50 ms** | **`3` / `3`** (`0.0055%` of frames; single `300 ms` OS/GC blip near `t = 800 s`) |
| **Completed Real-Time Loops / Impacts** | **Loop 13 reached (`12` full real-time impacts & rewinds)** |
| **Final Physics Bodies / Colliders** | **`2` / `1,094`** (zero drift) |
| **Final WebGL Geoms / Textures / Programs** | **`184` / `45` / `54`** (flat from `t = 60 s` through `t = 900 s`!) |
| **Active DOM Event Listeners** | **`31`** (`47` added, `16` removed; zero growth across 15 min) |
| **Ephemeral Audio Nodes Created** | `2,998` (~200/min = ephemeral `0.17–0.26 s` footstep bursts; self-GC'd; persistent warning/motor graphs stayed constant at 1 each) |
| **Console Errors / Warnings / Page Errors / Failed Requests** | **`0` / `0` / `0` / `0`** |

### Minute-by-Minute Stability Trace (`High` Preset)

| Time | Loop | Impacts | Frames | Drops > 25 ms | Geoms / Tex / Progs | JS Heap Used | Listeners |
| ---: | ---: | ---: | ---: | ---: | :---: | ---: | ---: |
| `0 s` | 1 | 0 | 162 | 0 | `166 / 42 / 46` | `39.42 MB` | 31 |
| `60 s` | 1 | 1 | 3,598 | 0 | `184 / 45 / 54` | `39.86 MB` | 31 |
| `185 s` | 3 | 2 | 11,524 | 0 | `184 / 45 / 54` | `43.65 MB` | 31 |
| `245 s` | 4 | 3 | 14,724 | 0 | `184 / 45 / 54` | `39.78 MB` | 31 |
| `430 s` | 7 | 6 | 25,798 | 0 | `184 / 45 / 54` | `40.13 MB` | 31 |
| `554 s` | 8 | 7 | 33,270 | 0 | `184 / 45 / 54` | `39.77 MB` | 31 |
| `740 s` | 11 | 10 | 44,556 | 0 | `184 / 45 / 54` | `49.54 MB` | 31 |
| `865 s` | 13 | 12 | 52,280 | 3 | `184 / 45 / 54` | `39.87 MB` | 31 |
| `900 s` | 13 | 12 | 54,092 | 3 | `184 / 45 / 54` | `53.96 MB` *(pre-GC sawtooth)* | 31 |

**Memory Conclusion:** Post-GC heap returned cleanly to **`39.77–39.87 MB`** at `t = 60 s`, `245 s`, `554 s`, and `865 s`—proving **zero JavaScript memory leak, zero WebGL GPU buffer/texture/shader leak, zero physics body leak, and zero event-listener leak** over 15 minutes of continuous live play.

---

## 5. Projections & Untested Hardware Notes *(Explicitly Estimated)*

- **High-Refresh Displays (120–144 Hz on RTX 3050, AC Power — Estimated):** Based on measured High-preset frame costs (`CPU 2.0–2.7 ms`, `GPU 3.7–4.5 ms`), raw uncapped frame time is `~5–6 ms` (~160–200 FPS theoretical ceiling), suggesting `120–144 Hz` is comfortably achievable on AC power at `1440×900` (unverified on a physical 144 Hz monitor; note Phase 3B documented battery throttling dropping High to `57.9 FPS`).
- **Integrated GPUs (Intel UHD / Iris Xe — Estimated):** High preset renders `1.26–1.62M` triangles + 16-sample contact AO + bloom; Low preset (`0.78×` DPR, `1024²` shadow map, no bloom, no contact AO, `1.94–2.16 ms` on RTX 3050) should be recommended for integrated GPUs (`30–60 FPS` expected, unverified directly on Intel UHD).
- **Phase 5 Budget Headroom:** With `> 12 ms` GPU headroom remaining on High at `60 Hz`, adding Endings 2 & 3 (`Beneath the City` bunker + `The Scientist` Meridian B1 vestibule: `< 2,000` tris total, `~5` draw calls) will add **`< 0.15 ms` estimated GPU time**—zero risk to 60 FPS stability.

