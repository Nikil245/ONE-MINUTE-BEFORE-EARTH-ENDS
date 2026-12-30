# T−60 Vehicle & Interaction Regression Test Plan

> Phase 3B passed all 56 checks, including the new EXT-09 return trip. See the [current results](../PHASE_3B_PROGRESS.md) and [test commands](../../tests/gemini-vehicle-qa/README.md). The original plan below records the pre-integration baseline.

**Suite Location:** `tests/gemini-vehicle-qa/`  
**Original Execution Summary (`node tests/gemini-vehicle-qa/run-all.mjs`):**
- **Executed Passed:** `8` (`ASSET-01`, `ASSET-06`, `SIM-01`, `SIM-02`, `PRE-01` – `PRE-04`)
- **Executed Failed:** `1` (`ASSET-08` — `5,616` NaN vertex floats in `comet.glb` from `scripts/vehicles.mjs:29`)
- **Pending (Unimplemented Phase 3/4 Features):** `46` (`ASSET-02..05, 07` + `41` runtime vehicle tests)

> **Policy:** Unimplemented Phase 3/4 features are strictly tracked as **`PENDING`**—never marked as `PASS` and never falsely counted as `FAIL`. No assertions are made against invented runtime APIs.

---

## 1. Executed Tests (Original Baseline)

| ID | Module | Status | Verified Scope |
| --- | --- | --- | --- |
| `ASSET-01` | `asset-audit.mjs` | **PASS** | `comet.glb` finite AABB (`4.733 × 1.282 × 2.242 m`), `5,586` triangles, 5 nodes. |
| `ASSET-08` | `asset-audit.mjs` | **FAIL** | Caught `5,616` NaN floats (`1,872` verts) in `comet.glb` (`paint` & `trim`) due to `d.length` vs `d.length()` in `scripts/vehicles.mjs:29`. |
| `ASSET-06` | `asset-audit.mjs` | **PASS** | `meridian.glb` 23-joint rig (`Hips`, `Spine`, isolated `Pack`, arms/legs) validated with `0` NaN vertices. |
| `SIM-01` | `physics-validation-sim.mjs` | **PASS** | Isolated Rapier 0.20.0 validation across curbs, stairs, elevated landings, slopes, walls, fountain, vehicles, waterfront, facility gates, camera `CollisionGroups`, and fall recovery. |
| `SIM-02` | `vehicle-physics-bench.mjs` | **PASS** | Isolated Rapier 0.20.0 3-way vehicle benchmark (`DynamicRayCastVehicleController` vs `Custom Arcade Dynamic` vs `Kinematic Sweep`) at 24–25 m/s and 30/60/144 Hz. |
| `PRE-01` | `live-vehicle-prechecks.mjs` | **PASS** | Live browser Rapier collider check: single Comet cuboid at `(0, 0.61, -21.62)` with `[2.3, 0.61, 1.0]` half-extents. |
| `PRE-02` | `live-vehicle-prechecks.mjs` | **PASS** | Live browser approach check: protagonist reaches Comet driver-door alignment zone grounded (`dist < 0.6 m`). |
| `PRE-03` | `live-vehicle-prechecks.mjs` | **PASS** | Live browser baseline: `F2` free camera `KeyE` ascend works cleanly prior to Phase 3 `KeyE` interaction binding. |
| `PRE-04` | `live-vehicle-prechecks.mjs` | **PASS** | Zero console errors, page errors, or failed HTTP requests during live prechecks. |

---

## 2. Pending Asset Readiness Checks (`tests/gemini-vehicle-qa/asset-audit.mjs`)

| ID | Status | Check | Activation Requirement |
| --- | --- | --- | --- |
| `ASSET-02` | **PENDING** | 4 independent wheel nodes (`wheel_fl/fr/rl/rr` + front steer pivots) | Split wheels out of merged `trim`/`details` in `scripts/vehicles.mjs` + run `npm run vehicles`. |
| `ASSET-03` | **PENDING** | Hinged driver/passenger door mesh(es) & front hinge pivot | Split door panels in `scripts/vehicles.mjs` (optional for Phase 4A MVP, required for Phase 4B). |
| `ASSET-04` | **PENDING** | Separate `headlights` and `taillights` meshes/materials | Split merged `lights` node in `scripts/vehicles.mjs`. |
| `ASSET-05` | **PENDING** | Cabin interior (seats, steering wheel) & translucent glazing | Add interior tub + set `windows` material `alphaMode: BLEND` in `scripts/vehicles.mjs`. |
| `ASSET-07` | **PENDING** | Entry / seated / exit character animation support | Procedural bone-pose rig in `Animation.ts` OR authored clips in `scripts/character/motion.py`. |

---

## 3. Pending Runtime Acceptance Matrix (`tests/gemini-vehicle-qa/live-vehicle-prechecks.mjs`)

All 41 checks below are registered as `PENDING` with explicit pass criteria and activation triggers once Codex exposes the real Phase 3/4 runtime hooks on dev-only `window.review`:

### A. Interaction (`INT-01` – `INT-07`)
- `INT-01` (`PENDING`): Move protagonist to `(0, -19.5)` facing Comet driver door → `#interact` visible displaying `[E] Enter Vehicle`.
- `INT-02` (`PENDING`): Back away beyond `2.85 m` exit hysteresis radius → `#interact` hides cleanly without flicker.
- `INT-03` (`PENDING`): Place player behind a solid building wall/fence within radius of an interactable → Rapier LOS raycast suppresses `#interact`.
- `INT-04` (`PENDING`): Enter `F2` free camera while beside Comet → `#interact` hides and holding `KeyE` ascends camera without entering vehicle.
- `INT-05` (`PENDING`): Hold `KeyE` continuously (`e.repeat`) or tap 5× within `200 ms` → triggers exactly once; cooldown blocks duplicates.
- `INT-06` (`PENDING`): Open `Tab` Settings while standing beside driver door → `#interact` hides and `KeyE` does nothing until Settings closes.
- `INT-07` (`PENDING`): Press `R` while an interaction/entry is in progress → `AbortController` cancels cleanly, unlocks input, resets to fountain spawn.

### B. Vehicle Entry (`ENT-01` – `ENT-06`)
- `ENT-01` (`PENDING`): Press `E` at driver door → protagonist smoothly aligns to driver stand point and faces door before seating.
- `ENT-02` (`PENDING`): During `entering` and `driving` modes → on-foot `WASD` / `Space` jump do not move player capsule.
- `ENT-03` (`PENDING`): Once seated → player capsule collider is excluded/suspended from chassis collision (no jitter or self-launch).
- `ENT-04` (`PENDING`): Press `E` rapidly during `entering` → ignored; cannot trigger nested/duplicate entry.
- `ENT-05` (`PENDING`): Camera smoothly transitions from walk boom (`3.73 m, 56°`) to vehicle chase boom (`~4.9 m, 60°`) without clipping or 1-frame pop.
- `ENT-06` (`PENDING`): Count skinned character roots in `scene` before/during/after entry → strictly `1` (never duplicated).

### C. Driving (`DRV-01` – `DRV-12`)
- `DRV-01` (`PENDING`): Hold `W` on clear straight avenue (Bridge Ave) → smooth acceleration from `0` toward `22–25 m/s` (`79–90 km/h`).
- `DRV-02` (`PENDING`): Hold `S` while driving forward at `20 m/s` → decelerates smoothly to `0 m/s` within `~1.5 s` and activates brake-light emissive glow.
- `DRV-03` (`PENDING`): Hold `S` from rest → engages reverse after brief brake hold; reverse speed capped (`≤ 9 m/s`).
- `DRV-04` (`PENDING`): Hold `W+A` and `W+D` at `10 m/s` and `22 m/s` → car turns smoothly left/right with reduced yaw sensitivity at higher speed.
- `DRV-05` (`PENDING`): Hold `Space` (handbrake) during a turn at `18 m/s` → measurable lateral slip velocity increases briefly (controlled mild drift) without spinning out or flipping.
- `DRV-06` (`PENDING`): Hold `W` for `6 s` on Bridge Ave → steady-state speed stays strictly within `22–25 m/s` (`79–90 km/h`).
- `DRV-07` (`PENDING`): Drive forward and steer left/right → all 4 wheel meshes accumulate spin rotation proportional to distance/radius and front wheels steer `±0.52 rad`.
- `DRV-08` (`PENDING`): Drive at `24 m/s` directly into downtown building facade → car stops/glances cleanly with zero tunneling.
- `DRV-09` (`PENDING`): Drive at `20 m/s` into parked sedan → stops/deflects cleanly without interpenetration or permanent wedging.
- `DRV-10` (`PENDING`): Drive at `24 m/s` straight into South/East/West/North waterfront railing → blocked inside playable area (cannot enter ocean).
- `DRV-11` (`PENDING`): Drive at `24 m/s` into closed Meridian Research & Coastal Defense security barriers → blocked outside both restricted facilities.
- `DRV-12` (`PENDING`): Run fixed-input acceleration + steer test at simulated `30 Hz`, `60 Hz`, and `144 Hz` update intervals → final positions agree within `5 cm`.

### D. Vehicle Exit (`EXT-01` – `EXT-08`)
- `EXT-01` (`PENDING`): Stop in open street and press `E` → player exits cleanly beside driver door, grounded, zero overlap.
- `EXT-02` (`PENDING`): Park driver door flush (`< 0.5 m`) against downtown building wall and press `E` → player safely exits on passenger side (`-Z`), never inside building.
- `EXT-03` (`PENDING`): Park driver door flush against a parked sedan and press `E` → falls back to passenger side/rear, never inside sedan.
- `EXT-04` (`PENDING`): Park driver door flush against waterfront railing and press `E` → falls back inland, never placed over ocean void.
- `EXT-05` (`PENDING`): Press `E` while driving at `15 m/s` (`> 3 m/s`) → exit blocked cleanly; player stays seated driving.
- `EXT-06` (`PENDING`): After exit → `hero.motion.state === 'IDLE'`, grounded `true`, `Pack` bone scale restored `(1,1,1)`.
- `EXT-07` (`PENDING`): After exit → `WASD`, `Shift`, `C/Ctrl`, `Space` jump, and mouse orbit all respond identically to baseline walk mode.
- `EXT-08` (`PENDING`): After exit → camera transitions smoothly back to `3.73 m` boom and `56°` FOV.

### E. Reset & Resource Stability (`RST-01` – `RST-08`)
- `RST-01` (`PENDING`): Drive Comet to `(50, -80)` at `20 m/s`, press `R` → Comet returns to `(0, 0, -21.62, yaw 0.025)` with `0` linear/angular velocity, wheels/headlights/audio reset; player spawns at `(0, 0.171, 6.9)`.
- `RST-02` (`PENDING`): Press `R` `300 ms` into entry sequence → cancels cleanly and restores walk spawn with unlocked input.
- `RST-03` (`PENDING`): Press `R` `200 ms` into exit sequence → cancels cleanly and restores walk spawn with unlocked input.
- `RST-04` (`PENDING`): Execute 10 consecutive enter → drive 2 s → stop → exit cycles → zero errors, zero state drift.
- `RST-05` (`PENDING`): Inspect `physics.world.bodies.len()` and `colliders.len()` before/after 10 cycles + 10 `R` resets → exact `0` delta.
- `RST-06` (`PENDING`): Verify `keydown`/`mousemove` behavior after 10 cycles + resets → single response per press (no duplicate listener leaks).
- `RST-07` (`PENDING`): Inspect engine Web Audio graph / sound toggle across 10 cycles → zero accumulating oscillators/buffer nodes; muted cleanly when `Sound off`.
- `RST-08` (`PENDING`): Inspect `renderer.gl.info.memory` (`geometries`, `textures`, `programs.length`) before/after 10 cycles + 10 resets → `0` growth.

