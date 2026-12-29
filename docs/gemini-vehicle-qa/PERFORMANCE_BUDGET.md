# T−60 Vehicle Systems Performance Budget

**Target Platform:** NVIDIA GeForce RTX 3050 4GB Laptop GPU (`1440 × 900`, `High` preset, **60 FPS = `16.67 ms` frame budget**; secondary headroom check for future `144 Hz = 6.94 ms`).  
**Discipline:** All baseline numbers below are **measured** from our independent Phase 2.5 QA run (`docs/gemini-qa/QA_REPORT.md`, RTX 3050 headless ANGLE OpenGL 4.5, `EXT_disjoint_timer_query_webgl2`). All added vehicle costs are explicitly labeled as **ESTIMATED** (except isolated Rapier CPU micro-benchmarks, which are labeled **MEASURED (Isolated Node)**).

---

## 1. Verified Phase 2 Baseline (Measured)

| Metric (Central Park / Active Sprint, High) | Measured Baseline | Budget (60 FPS) | Current Headroom |
| --- | ---: | ---: | ---: |
| **GPU Frame Time Mean (Park, High)** | **`3.286 ms`** | `16.67 ms` | **`13.38 ms`** (`80%` free) |
| **CPU Submit + Logic Mean (Park, High)** | **`1.432 ms`** | `16.67 ms` | **`15.24 ms`** (`91%` free) |
| **Draw Calls (Park steady / Waterfront reflect / Sprint shadow-refresh)** | **`235`** / `205` / `267` | `≤ 320` target | `+53 to +85` calls |
| **Triangles (Park steady / Sprint shadow-refresh peak)** | **`1,243,046`** / `1,813,784` | `≤ 2,000,000` | `+186k to +757k` |
| **GPU Memory Counters (High)** | `134` geom · `42` tex · `40` prog | Flat (0 leak) | Strict 0 growth |

---

## 2. Added Vehicle Systems Budget (Measured Isolated vs. Estimated Runtime)

| Subsystem | Basis | Draw Calls | Triangles | CPU Cost / Frame | GPU Cost / Frame | Notes & Guardrails |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| **1. Dynamic Comet Rendering (detached from `Kit.seal()`)** | **Estimated** (from `comet.glb` 5,586 tris) | `+2` to `+4` net* | `~+250` (interior shell) | `< 0.03 ms` | `~0.04 ms` | `*` Removing Comet from `Kit.seal()` saves ~4–5 static single-instance batches, offsetting the detached chassis meshes (`paint`, `trim`, `windows`, `headlights`, `taillights`, `interior`, `contactShadow`). |
| **2. Vehicle Physics (Custom Arcade Dynamic RigidBody + 4 ground rays)** | **Measured (Isolated Node Rapier 0.20.0)** | `0` | `0` | **`0.028 ms`** (+`~0.02 ms` for 4 rays = `~0.05 ms`) | `0` | Fixed 60 Hz step (`CCD = true`); zero allocations per tick. |
| **3. Four Animated Wheels (`steer_fl/fr` + 4 spin nodes)** | **Estimated** | `+4` (or `+8` if trim/rim split per wheel) | `0` (moved from chassis) | `< 0.01 ms` | `~0.03 ms` | Merge tire + spoke geometry per wheel into **1 vertex-colored mesh per wheel** (`+4` calls total, NOT `+8`!). |
| **4. Vehicle Shadows (Moving Comet)** | **Estimated** | **`+1`** (child contact shadow decal) OR `+5` if cast in 512² dynamic pass | `~5,600` (if dynamic depth pass) | `< 0.02 ms` | **`~0.02 ms`** (decal) / `~0.12 ms` (dynamic depth pass) | **CRITICAL OPTIMIZATION:** Do **NOT** trigger `gl.shadowMap.needsUpdate = true` (4096² full-city shadow rebuild!) every frame while driving! Attach a crisp child contact-shadow decal to the Comet chassis AND either reuse the existing `512²` dynamic shadow target (expanding frustum slightly from `±1.5 m` to `±3.5 m` when driving) or let city shadows continue refreshing only on `17 m` cells! |
| **5. Vehicle Entry / Exit Animations & Door Pivot** | **Estimated** | `+1` (`door_l` if split) | `0` | `< 0.02 ms` | `< 0.01 ms` | Procedural bone pose + door rotation tween only active for `~1.0 s`. |
| **6. Dynamic Lights (Headlights `F` + Brake Lights `S`)** | **Estimated** | `0` (emissive materials) + `0–1` (`SpotLight` if used) | `0` | `< 0.01 ms` | `0.01 ms` (emissive + bloom) / **`~0.25 ms`** (non-shadow-casting `SpotLight`) | **Guardrail:** Use **emissive material + existing bloom** for taillights/headlight lenses; if adding an actual road-illuminating headlight beam for `F`, use **ONE non-shadow-casting `THREE.SpotLight`** (or a projected additive ground decal!) — **NEVER** a shadow-casting spotlight (saves `~1.2 ms` GPU!). |
| **7. Engine Audio & Horn (Web Audio)** | **Estimated** | `0` | `0` | `< 0.02 ms` (audio thread off main thread) | `0` | Persistent 2-oscillator + filter graph created once; adjust `.frequency` / `.gain` via `setTargetAtTime` (0 GC allocations). |
| **8. Speedometer HUD (DOM)** | **Estimated** | `0` | `0` | `< 0.005 ms` | `0` | Dirty-check `Math.round(kmh)` — only writes `textContent` when integer changes! |
| **9. Driving Camera (Boom + `castShape` Sweep)** | **Estimated** | `0` | `0` | `~0.02 ms` (replaces walk boom sweep!) | `0` | Net `0` extra `castShape` queries vs. walk mode. |
| **TOTAL ADDED VEHICLE BUDGET** | **Estimated + Isolated Measured** | **`+8` to `+15` calls** | **`~+250` to `+6,000` tris** | **`~0.17 ms` CPU** | **`~0.15 – 0.45 ms` GPU** | |

---

## 3. Projected Total Frame Cost & High-Speed Driving Stress Risks

| Scenario (RTX 3050, High, `1440 × 900`) | Projected Draw Calls | Projected CPU | Projected GPU | 60 FPS Margin (`16.67 ms`) |
| --- | ---: | ---: | ---: | ---: |
| **Driving Downtown / Park (Steady Frame)** | `~245 – 250` | `~1.60 ms` | `~3.55 – 3.75 ms` | **`~12.9 ms` spare** |
| **Driving @ `24 m/s` Across `17 m` Shadow Cell + Coastal Reflection Frame (Worst Case!)** | `~280 – 310` | `~2.40 ms` | **`~5.5 – 7.0 ms` (Est.)** | **`~9.7 ms` spare** |

### Key Performance Watch-Out at `24 m/s` Driving Speed!
- At `6.8 m/s` sprinting, the player crosses a `17 m` city shadow-map cell (`Renderer.ts:127`) once every **`2.5 seconds`** (`1` heavy `4096²` shadow rebuild every 150 frames).
- At **`24 m/s` driving**, the car crosses a `17 m` shadow cell once every **`0.71 seconds`** (`3.5×` more frequent 4096² shadow rebuilds, plus rapid `k.lod()` batch visibility flips!).
- **Recommended Safeguard (Zero Visual Loss):** When `mode === 'driving'` (or camera speed `> 12 m/s`), keep the existing `17 m` ground cell quantization (already fast on RTX 3050) and verify in `tests/gemini-vehicle-qa/` that `p95` and `p99` frame times during a `24 m/s` Bridge Ave → Waterfront run stay `< 16.7 ms` with `0` hitches `> 20 ms`. If integrated GPUs hitch on High, `Medium` (`2048²`) and `Low` (`1024²`) remain smooth automatically.

