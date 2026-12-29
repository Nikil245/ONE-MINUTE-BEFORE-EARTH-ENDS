# T−60 Physics Bug-Fix Validation Report

**Date:** 2026-12-29  
**Branch:** `gemini-vehicle-qa` (`9557156`)  
**Tooling:** Isolated Node.js simulations against the installed `@dimforge/rapier3d-compat@0.20.0` (`tests/gemini-vehicle-qa/physics-validation-sim.mjs`), compared against live browser findings in `docs/gemini-qa/BUG_REPORT.md`.  
**Important Scope Note:** All numerical results in Section 2 come from **isolated Rapier 0.20.0 simulations** reproducing the exact constants from `src/config.ts` and `src/core/Physics.ts` (`gravity = -17.5 m/s²`, `step = 1/60`, `capsule(0.56, 0.32)`, `offset = 0.02`, `autostep(0.27, 0.18, false)`, `snapToGround(0.24)`, `maxSlopeClimb = 45°`, `minSlopeSlide = 60°`, `jump = 5.8 m/s`). Production source code was not modified.

---

## 1. Executive Finding — One Previous Hypothesis Required Correction

Testing our earlier Phase 2.5 bug-fix recommendations inside Rapier 0.20.0 revealed a **critical physics insight that invalidates one previous assumption**:

> **Finding Requiring Correction:** In `docs/gemini-qa/BUG_REPORT.md`, disabling Rapier `autostep` while airborne was recommended as a primary fix for vaulting over the waterfront railings (`BUG-001`), facility gates (`BUG-003`), fountain basin (`BUG-004`), and vehicles (`BUG-006`). **Isolated Rapier 0.20.0 simulations proved that disabling airborne `autostep` alone has zero effect on vaulting over any of those obstacles.**

### Physical Root Cause (Capsule Hemisphere Edge-Sliding)

The player collider is a capsule with hemispherical end radius **`r = 0.32 m`** (`src/core/Physics.ts:9`). When the player jumps from elevation `groundY`, the bottom tip of the capsule (`feet.y`) reaches `groundY + 0.913 m`, placing the **center of the lower hemisphere** at:

$$Y_{\text{hemiCenter}} = \text{groundY} + 0.913 + 0.320 = \text{groundY} + 1.233\text{ m}$$

- From road level (`feet.y = 0.020 m`): `Y_hemiCenter = 1.253 m`
- From sidewalk (`feet.y = 0.171 m`): `Y_hemiCenter = 1.404 m`
- From waterfront promenade (`feet.y = 0.176 m`): `Y_hemiCenter = 1.409 m`

When that rounded lower hemisphere contacts any sharp horizontal cuboid edge whose top sits **below `Y_hemiCenter`**, the contact normal points upward-and-backward, and Rapier's `slideEnabled = true` slides the capsule cleanly up and over the edge—**even with `cc.disableAutostep()` active!**

- Waterfront railing top (`1.345 m < 1.409 m`) → **Vaulted even without autostep!**
- Facility gate bar top (`1.247 m < 1.404 m`) → **Vaulted even without autostep!**
- Fountain basin top (`1.1355 m < 1.404 m`) → **Mounted even without autostep!**
- Comet coupe top (`1.24 m < 1.253 m`) → **Mounted even without autostep!**
- Raised sedan collider (`1.48 m > 1.404 m`) → **Completely blocked from both road and sidewalk!**

Furthermore, even if the railing were `1.45 m`, standing on a waterfront bench (`top = 1.029 m`) allows a second jump to `1.94 m`, clearing any low barrier. Therefore, **invisible `PLAYER_BARRIER` collider extensions filtered via Rapier `CollisionGroups` are mandatory**—and toggling `autostep` per frame is **unnecessary**.

---

## 2. Isolated Rapier 0.20.0 Simulation Measurements

Three configurations were simulated identically via `node tests/gemini-vehicle-qa/physics-validation-sim.mjs`:
- **Baseline:** Exact current `src/core/Physics.ts` behavior (`sedanHeight = 1.22 m`).
- **Candidate A:** `cc.disableAutostep()` while `!grounded` ONLY (`sedanHeight = 1.48 m`).
- **Candidate B (Recommended):** Keep `autostep` static + add Rapier 16-bit `CollisionGroups` + invisible `PLAYER_BARRIER` extensions on waterfront railings (`top = 3.0 m`), facility gates (`top = 2.65 m`), and fountain basin (`top = 2.4 m`) + `sedanHeight = 1.48 m`.

| Scenario (Isolated Rapier Sim) | Baseline (Current) | Candidate A (Disable Air Autostep Only) | Candidate B (CollisionGroups + Barriers + Sedan 1.48m) | Verdict |
| --- | --- | --- | --- | --- |
| **Curb step-up (`0 → 0.15 m`) Walk / Jog / Sprint** | Clean (`Y=0.172`) | Clean (`Y=0.172`) | Clean (`Y=0.172`) | No regression |
| **Jump landing short of `0.15 m` curb** | Clean (`Y=0.172`) | Clean (`Y=0.172`) | Clean (`Y=0.172`) | No regression |
| **Curb step-down (`0.15 → 0 m`)** | `0` ungrounded ticks | `0` ungrounded ticks | `0` ungrounded ticks | Ground snap holds |
| **Small stairs (`5 × 18 cm` rise) Walk / Sprint / Down** | `0.922 / 0.922 / 0.022` | `0.922 / 0.922 / 0.022` | `0.922 / 0.922 / 0.022` | No regression |
| **Steeper stairs (`5 × 24 cm` rise) Jog / Sprint** | `1.222 / 1.222` | `1.222 / 1.222` | `1.222 / 1.222` | No regression |
| **Elevated landings (`0.60 / 0.85 / 0.95 / 1.15 / 1.35 m`)** | Land / Land / Land / Land / Block | Land / Land / Land / Land / Block | Land / Land / Land / Land / Block | Identical feel |
| **Jumping into / alongside tall building wall** | Clean slide (`Z=-3.66`) | Clean slide (`Z=-3.66`) | Clean slide (`Z=-3.66`) | No wall snag |
| **Slopes Up (`15° / 30° / 42°`) Sprint** | Climbed (`1.77 / 4.54 / 5.73 m`) | Climbed (`1.77 / 4.54 / 5.73 m`) | Climbed (`1.77 / 4.54 / 5.73 m`) | Smooth climb ≤45° |
| **Slopes Up (`52° / 65°`) Steep (>45°)** | Blocked (`0.14 / 0.10 m`) | Blocked (`0.14 / 0.10 m`) | Blocked (`0.14 / 0.10 m`) | Steep rejection intact |
| **Slopes Down (`15° / 30° / 42°`) Grounding** | `0 / 0 / 0` ungrounded ticks | `0 / 0 / 0` ungrounded ticks | `0 / 0 / 0` ungrounded ticks | Snap-to-ground holds |
| **Fountain basin jump (`top = 1.1355 m`)** | **MOUNTED** (`Y=1.108, Z=-3.53`) | **STILL MOUNTED** (`Y=1.108`) | **BLOCKED** (`Z=3.696`, outside rim) | Fixed ONLY by B |
| **Fountain camera boom across rim** | `3.730 m` | `3.730 m` | **`3.730 m`** (unobstructed!) | Camera unaffected |
| **Sedan jump from road / sidewalk** | **MOUNTED** (`1.22 m` roof clip) | **BLOCKED** (`1.48 m` height) | **BLOCKED** (`Y=0.022 m`) | Fixed by `h=1.48 m` |
| **Waterfront direct jump (`top = 1.345 m`)** | **ESCAPED** (`fellAt` tick 81) | **STILL ESCAPED** (`fellAt` tick 81) | **BLOCKED** (`Z=148.44, fellAt=-1`) | Fixed ONLY by B |
| **Waterfront bench-assisted jump** | **ESCAPED** (`fellAt` tick 77) | **STILL ESCAPED** (`fellAt` tick 77) | **BLOCKED** (`Z=148.44, fellAt=-1`) | Fixed ONLY by B |
| **Waterfront camera boom looking over rail** | `3.730 m` | `3.730 m` | **`3.730 m`** (unobstructed!) | Camera unaffected |
| **Facility gate direct jump (`top = 1.247 m`)** | **VAULTED** (`Z=-43.21`) | **STILL VAULTED** (`Z=-43.21`) | **BLOCKED** (`Z=-35.54`) | Fixed ONLY by B |
| **Facility gate jump from car roof (`1.24 m`)** | **VAULTED** (`Z=-43.59`) | **STILL VAULTED** (`Z=-43.59`) | **BLOCKED** (`Z=-35.54`) | Fixed ONLY by B |
| **Facility gate camera boom** | `3.730 m` | `3.730 m` | **`3.730 m`** (unobstructed!) | Camera unaffected |
| **Fall below `Y = -4 m` trigger** | Tick 38 (`0.63 s` freefall) | Tick 38 | Tick 38 (needs `Explorer.reset()`) | Validated |

---

## 3. Validation Status of All 7 Previous Bug Recommendations

| Bug ID | Previous Recommendation | Validation Result | Refined Minimal Correction |
| --- | --- | --- | --- |
| **`BUG-001`** (Waterfront escape) | Raise railing collider + disable airborne autostep | **Partially revised** — disabling airborne autostep does NOT stop vaulting; invisible `PLAYER_BARRIER` extension IS required and also stops bench-assisted escapes. | Add a `PLAYER_BARRIER`-only upper cuboid (`y = 2.15, h = 1.7`, covering `1.30–3.00 m`) above the existing `1.35 m` `WORLD` rail in `src/world/Horizon.ts:253`. Keep camera `castShape` filtering out `PLAYER_BARRIER`. |
| **`BUG-002`** (Fall respawn desync) | Return `fell: boolean` from `Physics.step()` → `Explorer.reset()` | **Validated** — cleanly resets `velocity`, `focus`, `airTime`, `jumpTime`, `turning`, `heading`, `camera`, and `hero.motion.reset()` (`IDLE` clip, zero false `LAND` audio cue). | Change `Physics.step()` return type from `void` to `boolean` (return `true` when `this.feet.y < -4` without calling private reset); in `Explorer.step()`, `if (p.step(this.velocity, launch)) { this.reset(); return }`. |
| **`BUG-003`** (Facility gate vaulting) | Raise closed gate collider to `2.6 m` (+ airborne autostep) | **Partially revised** — raising gate collider IS required (also defeats jumping from a driven Comet roof right next to the gate!); airborne autostep toggle unnecessary. | Keep visual boom (`h = 1.21 m`, `WORLD`) and add an upper `PLAYER_BARRIER` (`y = 1.92, h = 1.45 m`, top `2.65 m`) in `src/world/Facilities.ts:29`; store both collider handles for future Phase 3/4 gate unlocking. |
| **`BUG-004`** (Fountain mounting) | Disable airborne autostep OR raise basin collider for player group | **Revised** — airborne autostep toggle does NOT stop fountain mounting! Must use `PLAYER_BARRIER` extension. | Add four rotated `PLAYER_BARRIER` upper cuboids (`y = 1.75, h = 1.3`, top `2.40 m`) matching the octagon in `src/world/Fountain.ts:77`. Camera `castShape` ignores `PLAYER_BARRIER`, preserving the approved spawn/orbit framing (`boom = 3.73 m`). |
| **`BUG-005`** (South Park exit car) | Exclude Central Park gateways (`\|spot\| < 4.5`) in `Roads.ts` | **Validated** — zero physics risk; clears `(2.095, 21.31)` sedan from the South Park exit centerline. | Extend `atEntrance` guard in `src/world/Roads.ts:121-127` to skip parked cars overlapping `\|coord\| < 4.5` on `\|x\| === 26, z === 0`. |
| **`BUG-006`** (Sedan height & car vaulting) | Parameterize sedan height `1.48 m` + disable airborne autostep | **Partially revised** — `1.48 m` blocks sedan vaulting completely even from a `0.15 m` curb (`1.48 > 1.404 m`). Note that the low `1.24 m` Comet coupe CAN still be jumped onto if approached from a curb (`1.24 < 1.404 m`), which is realistic/acceptable for a low-slung supercar hood (or add a small `0.25 m` `PLAYER_BARRIER` cap if roof standing is undesired). | In `src/world/Kit.ts:289`, set `const h = sport ? 1.24 : 1.48; this.obstacle(0, h / 2, 0, 4.6, h, 2)`. |
| **`BUG-007`** (Porch columns & park grass) | Add porch column colliders; lower park grass OR add `0.04 m` slab | **Refined** — prefer **lowering visual park grass** from `Y = 0.195` to `Y = 0.165` (`polygonOffset`) instead of adding 8 extra curb slabs (zero extra step-up jitter/camera bob). | Add `k.obstacle(1.328 * dx, 1.63, 4.864, 0.2, 2.75, 0.2)` in `src/world/Architecture.ts:436`; lower grass `y` in `src/world/Park.ts:79` to `0.165` and border trim to `0.172` (keeping `polygonOffset` to prevent z-fighting with `0.162` paving). |

---

## 4. Recommended Rapier 0.20.0 Collision Group Bitmask Contract

Verified empirically in `physics-validation-sim.mjs` using Rapier's 32-bit `InteractionGroups` (`(membership << 16) | filter`):

```ts
export const CollisionGroup = {
  WORLD: 1 << 0,          // Static buildings, roads, curbs, parked cars, low visual rails
  PLAYER_BARRIER: 1 << 1, // Invisible tall boundary extensions (blocks player only; camera ignores)
  CAMERA_ONLY: 1 << 2,    // Optional camera-only volumes (e.g., fountain spray protection)
  PLAYER: 1 << 3,         // Player kinematic capsule
  VEHICLE: 1 << 4,        // Driveable Comet dynamic rigid body (Phase 4)
} as const

export const interactionGroups = (membership: number, filter: number) =>
  ((membership & 0xffff) << 16) | (filter & 0xffff)
```

- **Player `computeColliderMovement` filter:** `interactionGroups(PLAYER, WORLD | PLAYER_BARRIER | VEHICLE)`
- **Camera `castShape` filter:** `interactionGroups(0xffff, WORLD | CAMERA_ONLY | VEHICLE)` *(excludes `PLAYER` and `PLAYER_BARRIER`!)*
- **Vehicle dynamic rigid body:** `interactionGroups(VEHICLE, WORLD | PLAYER_BARRIER | PLAYER)` *(Note: when player is seated inside the vehicle, disable the player capsule OR switch its filter to `0` so it cannot collide with the moving vehicle chassis!)*
- **Interaction LOS `castRay` filter:** `interactionGroups(0xffff, WORLD | VEHICLE)` *(excludes `PLAYER` and `PLAYER_BARRIER`, plus `excludeCollider = target.ownCollider`!)*

---

## 5. Character Animation & Grounding State After Reset

Inspecting `src/core/Explorer.ts:127-147` and `src/player/Animation.ts:62-71` confirms that `Explorer.reset()` already performs a clean, deterministic reset of:
- `mode = 'walk'`, `keys.clear()`, `jump = false`, `velocity.setScalar(0)`, `accumulator = 0`, `jumpTime = airTime = turning = 0`
- `physics.reset()` followed by one `physics.step(velocity, false)` tick to establish `grounded = true`
- `hero.motion.reset()` — resets `state = active = 'IDLE'`, `phase = 0.84`, zeroed clip times/weights, `pack.rotation.set(0,0,0)`, `bounce = bounceVelocity = 0`, and evaluates `mixer.update(0)` immediately!

Thus, simply routing `BUG-002`'s out-of-bounds fall trigger through `Explorer.reset()` guarantees zero residual animation blend, zero false landing sounds, and exact `IDLE` grounding on frame 0 after respawn.

