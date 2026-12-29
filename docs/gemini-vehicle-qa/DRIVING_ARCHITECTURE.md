# T−60 Arcade Driving Technical Specification & Architecture

**Target Vehicle:** Red Comet Coupe (`public/models/vehicles/comet.glb`, wheelbase `2.98 m`, width `2.02–2.24 m`, length `4.73 m`, forward `-X`)  
**City Constraints:** `300 × 300 m` orthogonal grid, `12 m` carriageways (`~7.4 m` clear travel lane width between parked sedans at `±4.69 m`!), `52 m` block pitch, `0.15 m` curbs, `60 s` time loop.

---

## 1. Physics Architecture Comparison (Empirically Benchmarked in Rapier 0.20.0)

Benchmarked in `tests/gemini-vehicle-qa/vehicle-physics-bench.mjs` using `@dimforge/rapier3d-compat@0.20.0` against a thin `0.14 m` facility fence at `24–25 m/s` and `30/60/144 Hz` fixed-step loops:

| Criterion | 1. Rapier `DynamicRayCastVehicleController` | 2. Custom Arcade Dynamic RigidBody **(RECOMMENDED)** | 3. Kinematic RigidBody + `castShape` Sweep |
| --- | --- | --- | --- |
| **Measured CPU / 60 Hz step** | `69.4 µs` (`0.069 ms`) | **`27.9 µs` (`0.028 ms`)** | `7.3 µs` (`0.007 ms`) |
| **Thin-wall (`0.14 m`) tunneling @ 24 m/s** | `0` (with CCD) | **`0` (with CCD)** | `0` (only if BVH updated & multi-pass) |
| **Rollover / Flip risk on curbs & hard turns** | **High** (`11°` roll on flat turn; can flip clipping `0.15 m` curbs at `24 m/s`!) | **Zero** (`enabledRotations(false, true, false)` locks pitch & roll physically; visual body roll is purely cosmetic spring!) | Zero |
| **Arcade drift & speed-sensitive feel** | Harder to tune (fighting Pacejka slip curves under `-17.5 m/s²` world gravity) | **Direct & crisp** (explicit longitudinal curve + lateral grip decay `kGrip`: `9.5/s` normal, `2.2/s` handbrake) | Easy straight-line, poor collision feel |
| **Wall / Parked-Car Collision Response** | Native dynamic rebound & glance | **Native dynamic rebound & glance** (scrapes cleanly along buildings & parked cars without wedging) | **Poor** (must hand-code angular deflection & rotation overlap resolution; easily wedges rotating a `4.6×2.0 m` box!) |
| **30 / 60 / 144 Hz Determinism** | Exact (with 60 Hz accumulator) | **Exact (`0.0000 m` endpoint diff across 30/60/144 Hz)** | Exact |
| **Rapier 0.20.0 Gotchas** | `vc.setIndexForwardAxis = 0` is a JS **setter** (not a function!), plus `-17.5 m/s²` gravity doubles suspension load unless `gravityScale = 0.56` | Must set `gravityScale = 9.81 / 17.5` (`≈ 0.56`) + `friction = 0` + `roundCuboid` lifted `0.18 m` with vertical ground probe for curbs | Easy to miss angular penetration on steering into walls |

### Recommendation: Custom Arcade Dynamic RigidBody (Option 2)

Option 2 delivers GTA/Burnout-style responsive city driving in ~250 lines of strict TypeScript with **zero rollover soft-locks**, **zero tunneling**, **native Rapier collision glancing**, and **< 0.03 ms/step CPU**:
- **Body:** `RigidBodyDesc.dynamic().setCcdEnabled(true).enabledRotations(false, true, false).setGravityScale(9.81 / 17.5).setLinearDamping(0.08).setAngularDamping(6.0)`.
- **Collider:** `ColliderDesc.roundCuboid(2.15, 0.42, 0.88, 0.10)` offset to local `y = 0.68` (bottom at `y = 0.16 m`, matching the Comet's visual clearance and chamfered so `0.15 m` sidewalks don't hard-snag the bumper!), `mass = 1350 kg`, `friction = 0.0`, `restitution = 0.08`.
- **Ground & Curb Tracking:** Cast 4 lightweight downward rays (or 1 center + 4 wheel-corner rays) against `WORLD` (`maxToi = 0.75 m`) to keep vertical ride height smooth over `0.0 ↔ 0.15 m` curbs and bridge seams (`-0.01 m`), and feed wheel compression deltas into **cosmetic chassis pitch/roll/heave springs**!

---

## 2. Speed, Road Geometry & 60-Second Loop Evaluation

Evaluating the proposed **`22–25 m/s` (`79–90 km/h`)** target directly against T−60's built city:

| Metric | Calculation Against Actual T−60 City | Assessment |
| --- | --- | --- |
| **Road Width vs. Car Width** | Carriageway is `12.0 m` wide; parked sedans occupy `±4.69 ± 1.0 m`, leaving **`7.38 m` clear width** (`~3.3×` Comet's `2.24 m` width). Intersections are `12 × 12 m`. | Comfortable for 2-lane weaving and drifting up to `22–24 m/s`. |
| **Block Pitch & Reaction Time** | Blocks repeat every `52 m`. At `24 m/s`, one block passes every **`2.17 s`**; full city width (`300 m`) takes `~13 s` unobstructed. | Feels exhilarating and supercar-fast without becoming uncontrollable. |
| **Stopping Distance** | With progressive braking deceleration `18 m/s²`: stopping from `24 m/s` takes **`1.33 s` (`16.0 m`)** — roughly `30%` of one city block. | Tight enough to brake cleanly for 90° turns into Meridian Research or Coastal Defense! |
| **Turning Radius on `12 m` Streets** | At `8 m/s` (city cornering): yaw rate `~1.7 rad/s` → turning radius **`~4.7 m`** (easily makes 90° turns inside a `12 m` intersection without clipping corners!). At `24 m/s`: speed-damped yaw rate `~0.95 rad/s` → gentle high-speed lane changes without spin-out. | Excellent match for orthogonal 52 m grid. |
| **60-Second Time-Loop Impact** | Spawn → Comet (`4.6 s`) + entry (`1.5 s`) + drive to Meridian Research (`118 m @ ~16 m/s avg ≈ 7.5 s`) = **`~13.6 s`** (vs `22.5 s` sprint). Driving Meridian → Coastal (`224 m @ ~18 m/s ≈ 12.5 s`) makes **both facilities reachable in `~28 s`**, leaving `32 s` for gameplay! | **24 m/s (`86.4 km/h`) recommended cap** (`22 m/s` comfortable cruise, `24 m/s` top speed, `8 m/s` reverse cap). |

---

## 3. Control & Dynamics Tuning Specification

### Controls (Active ONLY in `driving` mode, disabled when `modal.open` or `free` camera)

| Key | Behavior |
| --- | --- |
| `E` | Exit vehicle (when `speed <= 3.0 m/s` and safe exit found; non-repeat) |
| `W` | Accelerate forward (smooth curve: strong low-end torque `0→15 m/s` in `1.4 s`, `0→24 m/s` in `2.6 s`) |
| `S` | **Progressive Brake** while `forwardSpeed > 0.4 m/s` (`-18 m/s²`, illuminates brake lights); brief `0.22 s` zero-hold prevents accidental reverse; below `0.4 m/s` engages **Reverse** (max `-8.5 m/s`, `30.6 km/h`) |
| `A` / `D` | Steering with smooth steer-angle slew (`7.5 rad/s` in, `10 rad/s` return) and speed-dependent sensitivity (`maxYawRate(v) = 2.15 / (1 + 0.052 * \|v\|)`), inverted automatically when reversing |
| `Space` | Handbrake: adds moderate braking (`-11 m/s²`), drops lateral grip constant `kGrip` from `9.5/s` → `2.2/s`, adds slight yaw-assist (`+18%`) for controlled, recoverable mild drifts |
| `Mouse` | Orbit driving chase camera freely; auto-realigns gently behind car after `1.6 s` of no mouse input while moving (`> 2 m/s`) |
| `H` | Horn (dual-tone Web Audio triangle/sawtooth synth `415 Hz + 523 Hz`, gated by `prefs.sound`) |
| `F` | Toggle headlights (`emissive` on `headlights` mesh + optional low-cost forward ground light pool/spot light) |
| `R` | Full loop/spawn reset (cancels driving, resets Comet to `(0, 0, -21.62, yaw = 0.025)`, returns player to Central Park fountain) |

### Visual Polish Hooks (Zero Physics Side Effects)
- **Wheel Rotation:** Track `wheelSpin += (forwardSpeed / 0.351) * dt` (note: around local `Z` because Comet forward is `-X`! Sign: `+wheelSpin` around `+Z` rolls top of wheel toward `-X` — verify visually!).
- **Front Wheel Steering:** `steer_fl.rotation.y = steer_fr.rotation.y = steerAngle` (clamped `±0.52 rad` / `±30°`).
- **Cosmetic Suspension:** Damped spring on inner chassis mesh group:
  - Acceleration squat (`pitch` backward proportional to `+longitudinalAccel`, max `±2.2°`)
  - Braking dive (`pitch` forward proportional to `-longitudinalAccel`, max `±2.8°`)
  - Cornering body roll (`roll` outward proportional to `forwardSpeed * yawRate`, max `±3.5°`)
  - Vertical heave on curb impact (`±0.04 m`, frequency `~2.5 Hz`, damping ratio `0.65`).
- **Brake Lights:** Boost `taillights` material `emissive` from `0.6` (running lights) to `3.5` (bloom-catching brake glow!) whenever braking (`S` while moving forward) or handbraking (`Space`).
- **Engine Audio (`Ambience.ts` extension):** Persistent Web Audio graph (created once on gesture, muted via `GainNode = 0` when not driving or `prefs.sound === false` — **zero per-frame node creation!**): two detuned oscillators (`sawtooth` + `triangle`, base `52 Hz` idle → `210 Hz` at `24 m/s`, with subtle gear-shift RPM dips at `8 / 15 / 20 m/s`) routed through a velocity-modulated lowpass filter (`260 Hz → 1600 Hz`) + subtle tire-screech bandpass noise scaled by lateral slip `|latVel| > 3.5 m/s`!
- **Speedometer HUD:** Minimal bottom-right numeric readout (`Math.round(Math.abs(forwardSpeed) * 3.6) + ' KM/H'`, Barlow Condensed `800`, matching `#hint`/`#skip` style; dirty-checked integer string so DOM only updates when integer km/h changes!).

---

## 4. Recommended Third-Person Driving Camera Configuration

Calibrated against the Gemini reference driving shots (`references/frames/t18s.jpg` – `t22s.jpg`, `00:17–00:19`):

| Parameter | Walk Camera (Existing — Preserve) | Recommended Driving Camera | Rationale |
| --- | ---: | ---: | --- |
| **Boom Distance** | `3.73 m` | **`4.9 m`** (eases out to **`5.4 m`** at `24 m/s`) | Frames the Comet's paired taillights, exhausts, and diffuser low-center while keeping full street & skyline sightlines ahead (`t18s`). |
| **Look-At Target Height** | `feet.y + 1.476 m` | **`chassis.y + 1.18 m`** | Sits just above the `1.255 m` roof so the bridge and intersection stay centered above the hood. |
| **Resting Pitch** | `-0.105 rad` (`-6°`) | **`-0.14 rad` (`-8°`)** (clamped `[-0.85, +0.25]`) | Shows road lane markings, crosswalks, and parked obstacles clearly ahead. |
| **Vertical FOV** | `56° → 60°` | **`60° → 68°`** (smoothly scaled by speed `0 → 24 m/s`) | Conveys crisp speed sensation at `80–90 km/h` without excessive peripheral distortion. |
| **Horizontal Follow Lag** | Damping `26/s` | Yaw auto-align damping **`4.5/s`** (after `1.6 s` idle mouse), position damping **`18/s`** | Gives subtle natural drift swing-out during handbrake turns while letting mouse orbit inspect surroundings freely. |
| **Collision Sweep** | `Ball(0.17)`, excludes player capsule | `Ball(0.22)`, excludes **both** player capsule and Comet collider (`WORLD | CAMERA_ONLY`) | Prevents camera clipping into downtown facades during tight drifts. |

---

## 5. Task 7 — Vehicle Reset & Time-Loop Compatibility Contract

To guarantee deterministic `R` resets and Phase 6 60-second time-loop restorations, `Vehicle.reset()` MUST atomically restore **all 15 state vectors**:

| # | State Item | Required Deterministic Reset Action |
| ---: | --- | --- |
| **1** | **Position** | Teleport dynamic RigidBody to `(0, 0.68, -21.62)` (`setTranslation(..., true)`) and sync `mesh.position.set(0, 0, -21.62)` + `previousPos` interpolation buffer! |
| **2** | **Rotation** | Reset RigidBody quaternion to `Y`-yaw `0.025 rad` (`setRotation({x:0, y:sin(0.0125), z:0, w:cos(0.0125)}, true)`), reset `yaw = 0.025`, sync `previousQuat`! |
| **3** | **Linear Velocity** | `body.setLinvel({ x: 0, y: 0, z: 0 }, true)` + clear `forwardSpeed = 0`, `lateralSpeed = 0`. |
| **4** | **Angular Velocity** | `body.setAngvel({ x: 0, y: 0, z: 0 }, true)` + clear `yawRate = 0`. |
| **5** | **Wheel Rotation** | Reset `wheelSpin = 0`, set all 4 wheel mesh `rotation.z = 0`. |
| **6** | **Steering** | Reset `steerAngle = 0`, `steerInput = 0`, set `steer_fl.rotation.y = steer_fr.rotation.y = 0`. |
| **7** | **Suspension** | Reset chassis visual spring states (`pitch = roll = heave = 0` and all spring velocities `= 0`), reset child body local transform to identity. |
| **8** | **Engine Audio** | Smoothly ramp engine + tire-slip gain nodes to `0` (`setTargetAtTime(0, t, 0.03)`), stop horn immediately, reset RPM pitch to idle (`52 Hz`). Never create or orphan audio nodes. |
| **9** | **Headlights** | Reset `headlightsOn = false`, restore `headlights` emissive to off (`0`), turn off optional headlight spotlight. |
| **10** | **Brake Lights** | Reset `braking = false`, restore `taillights` emissive to parked/off (`0.15`). |
| **11** | **Door Animation** | Cancel active door tween/timer, snap `door_l.rotation.y = 0` (closed). |
| **12** | **Player Attachment** | Detach protagonist from vehicle seat anchor back into `hero.actor` root (`scene`), restore `hero.root.visible = true` and `Pack` scale `(1, 1, 1)`, clear `occupant = null`. |
| **13** | **Character Collision** | Re-enable player capsule collision groups (`WORLD | PLAYER_BARRIER | VEHICLE`) and reset capsule translation to Central Park spawn `(0, 0.171 + 0.88, 6.9)`. |
| **14** | **Camera State** | Cancel camera blend tween, return `Explorer` to `mode = 'walk'`, restore `boom = 3.73 m`, `fov = 56°`, `pitch = -0.105`, `yaw = 0`, focus at spawn. |
| **15** | **Input State** | Abort active entry/exit `AbortController`, clear all held keys (`W/A/S/D/Space/H/F/E`), clear brake-to-reverse timer, hide `#speedometer`, reset `InteractionSystem.reset()`. |

