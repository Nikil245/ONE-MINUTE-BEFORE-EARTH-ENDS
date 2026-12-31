# T−60 Final QA — Missed Comet Interaction Prompts: Root-Cause Analysis

**Date:** 31 December 2026  
**Branch:** `gemini-final-qa` (commit `1f9e459`)  
**Evidence Script:** [`tests/final-qa/repro-comet-prompts.mjs`](file:///home/nikil/Documents/Projetcs/T-60/tests/final-qa/repro-comet-prompts.mjs)  
**Hardware:** NVIDIA GeForce RTX 3050 4 GB Laptop GPU, Chrome 158.0.8127.36 (ANGLE OpenGL 4.5, 60 Hz frame clock)

---

## Executive Verdict

The missed prompts reported in [`docs/PHASE_6_PROGRESS.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/PHASE_6_PROGRESS.md) during `COMET=1 node tests/phase-5/production-route.mjs` were **independently reproduced 5 times** across both Production Preview and Development builds — **even with zero dropped frames (`59.99–60.00 FPS`, `p95 = 16.7–16.8 ms`, `max = 16.8 ms`)**.

Crucially, forensic telemetry separates the issue into **two distinct classes**:

1. **Primary Cause of `COMET=1` Automated Test Failures (NOT a human game-breaker, but a real engine fixed-step phase-desync defect):** Sub-millisecond phase beat between Chromium's `requestAnimationFrame` timestamps and `Vehicle`'s private, non-synchronized `this.elapsed` fixed-step accumulator ([`src/vehicle/Vehicle.ts:101-132`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L101-L132)) causes occasional `0-step` / `2-step` physics frames on variable or 60 Hz clocks. When that beat coincides with a steering-key transition (`KeyA`/`KeyD`) in an **open-loop** replay, heading drifts by **`0.016 rad` (`0.9°`)**, amplifying over the `196 m` westbound straightaway into **`3.00 m` of lateral drift**, leaving the car and subsequent blind walk outside the target interaction radius. Real human players steer visually in closed loop and do **not** hit this open-loop divergence (confirmed by 100% pass rate on our closed-loop real-time Comet endings in [`verify-endings-and-life.mjs`](file:///home/nikil/Documents/Projetcs/T-60/tests/final-qa/verify-endings-and-life.mjs)).
2. **Real Player-Facing Comet Prompt Edge Cases (Medium / Low UX Defects):** Three real conditional checks in [`src/vehicle/Vehicle.ts:38-42`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L38-L42) can silently hide `[E] Enter Vehicle` for a human player even when standing right beside the car with unobstructed line of sight (`local.z * side > 1` corner dead zones, permanent `side = -1` driver-door lockout after a forced passenger exit, and `Math.abs(local.y) < 0.3` curb/ledge cutoff).

---

## 1. Live Reproduction Matrix

### 1.1 Existing `COMET=1` Production Route (`tests/phase-5/production-route.mjs`)

| Run | FPS | p95 | First Missed Prompt | Final Result |
| --- | ---: | ---: | --- | --- |
| Existing `COMET=1 node tests/phase-5/production-route.mjs` | **59.99** | **16.8 ms** | Tick `1525` (`Scan Meridian ID` -> `No prompt`; all subsequent ticks `1648..2975` missed) | **FAIL** (`AssertionError`, `endings: ['humanity', 'scientist']`) |
| Existing `node tests/phase-5/production-route.mjs` (sprint control) | **60.00** | **16.8 ms** | None | **PASS** (`58.25 s`, `break-loop`) |

### 1.2 Forensic Replay (`tests/final-qa/repro-comet-prompts.mjs`)

Canonical 60 Hz recorded trace: `3,884` ticks, `434` input events, `KeyE` ticks `[305, 1247, 1525, 1648, 1705, 1757, 2000, 2720, 2984]`.

| Trial | Server | avgDt / p95 / max | Spikes >25 ms | First Divergence | Final Outcome |
| --- | --- | --- | ---: | --- | --- |
| **Prod Trial #1** | Preview (`4173`) | `16.67 / 16.7 / 50.0 ms` | 1 | Tick `1705` (`Take lift to B1` hidden -> triggered late at `2000`, then hit `Replay personal log` at `2984`) | **FAIL** — wrong ending (`The Scientist`) |
| **Prod Trial #2** | Preview (`4173`) | `16.67 / 16.7 / 16.8 ms` | **0** | Tick `1648` (`Open B1 shutter` hidden -> appeared `1.8 s` late at `1757`) | **FAIL** — timed out |
| **Dev Trial #1** | Dev (`5173`) | `16.67 / 16.7 / 16.8 ms` | **0** | None (`car=[-95.022, 0, -25.819]`, `yaw=0.0024`) | **PASS** (`Break the Loop`, `50.50 s`) |
| **Dev Trial #2** | Dev (`5173`) | `16.67 / 16.7 / 16.8 ms` | **0** | Tick `2720` (`car=[-94.998, 0, -22.822]`, `yaw=0.0182` — **`3.00 m` south!**) -> Tick `2984` (`feet=[-94.75, 0.02, -28.61]`, `4.61 m` from terminal > `2.9 m` radius -> `HIDDEN`) | **FAIL** (`Timeline lost`) |

---

## 2. Smoking-Gun Millimeter Telemetry (Dev Trial #1 vs Dev Trial #2)

Both Dev trials ran at **identical `16.67 ms` average, `16.7 ms` p95, `16.8 ms` max, zero frame spikes**:

| Event (`KeyE` Tick) | Dev Trial #1 (PASS) | Dev Trial #2 (FAIL) | Delta |
| --- | --- | --- | --- |
| `rec=2000` Board Comet at Meridian | `car=[101.114, 0, -25.957]`, `yaw=0.0075 rad`, `prompt="E Enter Vehicle"` | `car=[101.114, 0, -25.957]`, `yaw=0.0075 rad`, `prompt="E Enter Vehicle"` | **`0.000 m`, `0.0000 rad`** |
| `rec=2720` Stop & Exit at Coastal Defense | `car=[-95.022, 0, -25.819]`, `yaw=0.0024 rad`, `spd=0.271` | `car=[-94.998, 0, -22.822]`, `yaw=0.0182 rad`, `spd=0.271` | **`ΔZ = +2.997 m`, `Δyaw = +0.0158 rad` (`0.905°`)** |
| `rec=2984` Launch Terminal (`-95, -33.22`, `r=2.9 m`) | `feet=[-94.463, 0.022, -31.633]` (`d=1.68 m` -> `E Launch interceptor`) | `feet=[-94.749, 0.022, -28.614]` (`d=4.61 m` -> **`HIDDEN`**) | **`ΔZ = +3.019 m` -> missed terminal** |

### Deterministic Multi-Hz Sensitivity (`review.render(dt)` controlled experiment)

| Stepping Profile | Leg 1 Park (`rec=1247`) | Leg 2 Park (`rec=2720`) | Outcome |
| --- | --- | --- | --- |
| `60 Hz exact` (`1/60 s`) | `[101.111, 0, -25.957]`, `yaw=0.0075` | `[-95.417, 0, -25.804]`, `yaw=0.0025` | **PASS** (`0/9` missed) |
| `60 Hz + 1×40 ms spike @ tick 350` (mid-entry) | `[101.111, 0, -25.957]`, `yaw=0.0075` | `[-95.417, 0, -25.804]`, `yaw=0.0025` | **PASS** (`0/9` missed; overshoot absorbed before `this.elapsed = 0`) |
| `60 Hz + 1×40 ms spike @ tick 1050` (straightaway) | `[101.112, 0, -25.957]`, `yaw=0.0075` | `[-95.417, 0, -25.804]`, `yaw=0.0025` | **PASS** (`0/9` missed; `feet.z` shifted `-0.25 m` at `1648`) |
| **`50 Hz constant`** (`1/50 s`) | `[101.099, 0, -27.303]` (**`ΔZ = -1.35 m`**), `yaw=0.0124` | `[-95.405, 0, -24.425]` (**`ΔZ = +1.38 m`**), `yaw=0.0188` | **FAIL** (`Timeline lost`, `feet=[-94.68, 0.02, -30.13]`, `d=3.10 m > 2.9 m`) |
| **`144 Hz constant`** (`1/144 s`) | **`[38.890, 0, -21.651]`**, `yaw=0`, `spd=+5.131` (kerb crash!) | `[17.685, 0, -21.652]` | **FAIL** (`2/9` missed; crashed at `X=38.89`) |

---

## 3. Exact Code-Level Root Causes

### Cause A — Detached & Reset Vehicle Accumulator ([`src/vehicle/Vehicle.ts:101-132`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L101-L132), [`src/core/Explorer.ts:76`](file:///home/nikil/Documents/Projetcs/T-60/src/core/Explorer.ts#L76))
- `Vehicle.update()` maintains its own `private elapsed = 0` separately from `Explorer.accumulator` (`Explorer.ts:46`).
- On `entering -> driving` (`1.95 s`) and `exiting -> walk` (`1.65 s`), **`Vehicle.ts:132` executes `this.elapsed = 0`**, discarding up to a full frame of accumulated overshoot (`0–16.7 ms` at 60 Hz, `0–50 ms` on a spike).
- When `requestAnimationFrame` delivers `16.65 ms` (sub-millisecond jitter below `controls.step = 16.6667 ms`) or runs at non-integer multiples of 60 Hz (`50 Hz`, `144 Hz`, `225 Hz` uncapped), `while (this.elapsed + 1e-9 >= controls.step)` executes **0 steps on one frame and 2 steps on the next**.
- In [`src/vehicle/Drive.ts:74-78`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Drive.ts#L74-L78), steering inputs (`KeyA`/`KeyD`) are sampled per fixed step. A single `0-step`/`2-step` beat hitting a key-release edge changes steering hold time by `±1` physics tick (`16.7 ms`), shifting yaw by `~0.0158 rad`. Over `196 m` at `24 m/s`, `196 × sin(0.0158) = 3.09 m` of lateral error!

### Cause B — Frame-Rate-Dependent Exit Camera Yaw Coupling ([`src/vehicle/Chase.ts:60-85`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Chase.ts#L60-L85), [`src/core/Explorer.ts:281-283`](file:///home/nikil/Documents/Projetcs/T-60/src/core/Explorer.ts#L281-L283))
- On `exiting -> walk`, `Explorer.ts:281` copies `this.yaw = c.rotation.y; this.desired.set(this.yaw, this.pitch)` directly from the `Chase` camera's final `exiting` orientation.
- Because `Chase` interpolates from `car.root.rotation.y` (`doorYaw = yaw + 0.39`), any `±0.01–0.02 rad` car parking yaw drift rotates the walking camera frame AND the entire blind post-exit sprint trajectory.

### Cause C — Tight B1 Shutter-to-Lift Timing Margin (`0.94 s` wait vs `0.87 s` unlock) ([`src/loop/Secrets.ts:151`](file:///home/nikil/Documents/Projetcs/T-60/src/loop/Secrets.ts#L151), [`tests/phase-5/routes.mjs:141`](file:///home/nikil/Documents/Projetcs/T-60/tests/phase-5/routes.mjs#L141))
- `Secrets.ts:151` unlocks `Take lift to B1` only when `l.elapsed - this.shutter >= 0.87`.
- `routes.mjs:141` waits only `0.94 s` (`70 ms` margin). In `Prod Trial #1`, a single `50 ms` frame spike pushed `Take lift` past `rec=1705`, causing the remaining recorded `KeyE` presses to fire at the wrong locations and unlock `The Scientist` instead of `Break the Loop`.

### Cause D — Open-Loop Replay Frame-Order Offset ([`tests/phase-5/production-route.mjs:52-75`](file:///home/nikil/Documents/Projetcs/T-60/tests/phase-5/production-route.mjs#L52-L75))
- `production-route.mjs` schedules its `raf()` callback *after* `main.ts`'s `frame(now)` callback, and advances `tick = Math.round((now - start) * 0.06)` against wall clock with zero position/prompt synchronization. Even on a steady 60 Hz display, minor `rAF` phase drift causes `keydown`/`keyup` to cross `Vehicle.elapsed`'s step boundary unpredictably.

---

## 4. Real Human-Gameplay Comet Prompt Edge Cases (Part B Probes)

Independent spatial and state probing of [`src/vehicle/Vehicle.ts:38-42`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L38-L42) confirmed **three real player-facing prompt dead zones** that can occur during normal play (unrelated to open-loop replay):

1. **Driver-Side Front/Rear Corner Dead Zone (`local.z * side > 1` at `Vehicle.ts:41`):**
   - `Anchor_InteractDriver` is at local `(0.05, 0.78, 0.98)` with `radius = 2.6 m`.
   - Grounded on flat asphalt road (`verify-endings-and-life.mjs`, 24-tick settle): standing right beside the rear-left quarter panel at `local = (2.152, 0.022, 0.980)` (`grounded = true`, `dist = 2.102 m <= 2.6 m`, `clearPath = true`) returns `available(1) = false` and **`promptShown = false`** because `local.z = 0.980 <= 1.0`. The same `local.z <= 1.0` cutoff applies to the front-left corner `(-2.15, y, 0.95)` (`dist = 2.20 m`, `clearPath = true`, `avail = false`).
2. **Forced Passenger-Side Exit Lockout (`if (side !== this.side) return false` at `Vehicle.ts:39`):**
   - If the player parks with the driver door (`+Z`) blocked by a kerb/post/building, `Vehicle.exit()` cleanly falls back to passenger side (`this.side = -1`).
   - However, `this.side` remains latched at `-1` until re-boarding through the passenger door. If the player later approaches the driver door (`+Z`) (or if the driver door was barely clipped), `available(1)` returns **`false`** with **no prompt and no hint** telling the player to enter via the passenger side.
3. **Strict Elevation Cutoff (`Math.abs(local.y) < 0.3` at `Vehicle.ts:41`):**
   - Verified directly: `local.y = 0.02 / 0.17 / 0.29 m -> available: true`; `local.y = 0.31 / 0.45 m -> available: false`. Standing on a slightly raised step, planter edge, or fountain rim right beside the parked Comet suppresses `[E] Enter Vehicle`.
4. **Verified Working Safely:**
   - Moving exit prevention (`speed = 4.80 m/s > 0.65 m/s`): blocked safely with `#notice = "Stop to exit"`.
   - Normal pavement/kerb boarding (`local.z = 1.90 m, local.y = 0.17 m`): `[E] Enter Vehicle` shown consistently (`41/41` grounded pavement perimeter samples).

---

## 5. Recommended Minimal Fixes (Prioritized)

1. **Preserve overshoot across `entering`/`exiting` transitions (`Vehicle.ts:132`)** — Replace `this.elapsed = 0` with `this.elapsed = Math.max(0, this.elapsed - duration)` on `entering -> driving` (and pass residual `dt` back to `Explorer.accumulator` on `exiting -> walk`) so sub-frame phase is never discarded.
2. **Relax `Vehicle.available(side)` dead zones (`Vehicle.ts:38-42`):**
   - Allow boarding from **either** unobstructed side (`space(side, true)` or `local.z * side > 0.72` and `Math.abs(local.y) < 0.55`), preferring `this.side` only as tie-breaker rather than hard-locking out the driver door forever when `this.side === -1` (or show a `"Use opposite door"` hint if the player presses `E` on a blocked side).
3. **Use closed-loop or state-synchronized verification for live vehicle route testing (`tests/phase-5/production-route.mjs`):**
   - Document clearly that open-loop `COMET=1` wall-clock key replay is inherently sensitive to `±1` tick steering phase jitter at 24 m/s across 196 m, and validate live Comet routes with closed-loop steering (as demonstrated in [`tests/final-qa/verify-endings-and-life.mjs`](file:///home/nikil/Documents/Projetcs/T-60/tests/final-qa/verify-endings-and-life.mjs)).

