# T−60 Character Vehicle Entry & Exit Kinematics Analysis

**Protagonist Rig Audited:** `public/models/characters/meridian.glb` (23 joints, `1.776 m` height, `48,913` tris, bind pose `+Z` forward, `Y` up; preserve existing model!)  
**Vehicle Audited:** `public/models/vehicles/comet.glb` (`4.733 × 1.282 × 2.242 m`, `-X` forward, driver side `+Z`)

---

## 1. Exact Geometric Compatibility & Alignment Coordinates

### Driver-Door Alignment Frame (Comet Local Space → Spawn World Space)

In `comet.glb` (`scripts/vehicles.mjs:145-150`), the car faces `-X`, so the left-hand-drive **driver's door** is on `+Z` (facing south toward Central Park at initial placement `(0, 0, -21.62), yaw = 0.025 rad`):

| Reference Point | Comet Local `(X, Y, Z)` | Initial World `(X, Y, Z)` | Purpose |
| --- | --- | --- | --- |
| **Door Seam Span** | `X ∈ [-0.873, +0.608], Z ≈ +0.94` | `X ∈ [-0.85, +0.63], Z ≈ -20.68` | Opening width `1.48 m` (ample for `0.50 m` shoulder width) |
| **Door Handle** | `(+0.535, 0.639, +0.945)` | `(+0.558, 0.639, -20.689)` | Right-hand reach target (waist-to-thigh height!) |
| **Door Hinge Pivot** | `(-0.873, 0.500, +0.945)` | `(-0.849, 0.500, -20.653)` | Recommended Y-axis hinge (`0° → -60°` outward swing) |
| **Player Alignment Stand Point** | `(+0.10, 0.00, +1.48)` | `(+0.137, 0.00, -20.143)` | `0.48 m` outside car body (`> 0.32 m` capsule radius + clearance for door swing!) |
| **Player Alignment Heading** | Facing `-Z` (into driver door) | `heading = π + carYaw` (`3.167 rad`) | Protagonist faces directly toward the driver cabin |
| **Driver Seat Hip Point** | `(+0.18, 0.38, +0.42)` | `(+0.190, 0.38, -21.205)` | Low supercar bucket seat center (`0.38 m` above road) |
| **Steering Wheel Center** | `(-0.32, 0.72, +0.42)` | `(-0.310, 0.72, -21.192)` | Hand placement target when seated |

### Seated Fit & Backpack Clipping Analysis (Measured from `meridian.glb`)

Direct vertex measurement of `meridian.glb`:
- **Total standing height:** `1.776 m` (`Hips` joint at `Y = 0.998 m`, `Head` crown at `Y = 1.790 m` → hips-to-crown = **`0.792 m`**).
- **Comet cabin vertical envelope:** Floor pan `Y ≈ 0.20 m`, cabin roof inner surface `Y ≈ 1.20 m` (outer roof peak `1.240 m`) → **interior vertical height ≈ `1.00 m`**.
- **Headroom Math:** Placing `Hips` at `Y = 0.38 m` with an upright torso puts head crown at `0.38 + 0.792 = 1.172 m` (only `3 cm` below roof!). Applying a realistic sports-car **`20°` torso recline** (`cos(20°) = 0.94`) lowers crown height to **`1.12 m`**, leaving **`8–12 cm` of clean headroom** inside the `1.24 m` roof!
- **CRITICAL — Backpack Clipping (`Pack` Bone):**
  - Measured `Pack` vertex bounds (`3,318` vertices weighted to bone #4 `Pack`, child of `Spine`): width `0.365 m`, height `0.388 m`, protruding **`Z ∈ [-0.334, -0.140]` (`33.4 cm` behind spine centerline!)**.
  - Inside a mid-engine supercar cabin (where the rear engine bulkhead sits just behind the seatback around local `X ≈ +0.75 m`), a `33.4 cm`-deep backpack **WILL clip directly through the seatback and rear cabin firewall**!
  - **Cleanest Zero-Asset Fix:** Because `Pack` is ALREADY an isolated single bone (`hero.root.getObjectByName('Pack')`) in `meridian.glb`, scale `pack.scale.setScalar(0.0001)` (or smoothly tuck it during the seat-slide frame) while seated in the vehicle, and restore `pack.scale.set(1, 1, 1)` on exit! *(Zero mesh edits, zero visible clipping through the seat/firewall!)*

---

## 2. Skeleton & Animation Compatibility Assessment

Inspecting `scripts/character/motion.py` and `src/player/Animation.ts`:
- **Skeleton (`23` joints):** Has every bone required for vehicle entry, reach, seated driving, and steering: `Hips`, `Spine02`, `Spine01`, `Spine`, `Pack`, `neck`, `Head`, paired `Shoulder / Arm / ForeArm / Hand`, and paired `UpLeg / Leg / Foot / ToeBase`.
- **Hand/Reach Geometry:** At the stand point `(+0.10, 0, +1.48)`, the door handle `(+0.535, 0.639, +0.945)` is `0.53 m` forward and `0.43 m` right of the character, at height `0.64 m` (mid-thigh). Because `RightArm` (`Y = 1.395`) → `RightHand` (`arm + forearm ≈ 0.50 m` total length) requires a slight `~18°` forward torso bend + right-arm downward reach (`0.64 m` height) to touch the low supercar handle naturally!
- **Two Viable Animation Implementation Tiers (Preserve Existing `meridian.glb`):**
  - **Tier 1 (Phase 4A MVP — Zero GLB Rebuild, Fastest & Lowest Risk):**
    - Keep `comet.glb` windows dark-tinted (`opacity: 0.65–0.85` or opaque initially) OR apply a **runtime procedural seated pose** on the 23 bones inside `Animation.ts` (blending `Hips` drop, `UpLeg` `-78°` flex, `Leg` `+75°` knee bend, `Spine` `-18°` recline, `Arm/ForeArm` forward steering grip, and `Pack` tucked) after `mixer.update(0)`!
    - Entry sequence (`~1.05 s` total — snappy for a 60-second time loop!):
      1. `0.00–0.30 s`: Smoothly walk/align protagonist to stand point `(+0.10, 0, +1.48)` facing `-Z` using `WALK` clip.
      2. `0.30–0.55 s`: Procedural torso bend + right-arm reach toward handle + latch click audio + door swings `0° → -58°` (if `door_l` split).
      3. `0.55–0.90 s`: Character slides/crouches smoothly onto seat hip anchor `(+0.18, 0.38, +0.42)`, rotates to face `-X` (`yaw = carYaw - π/2`), tucks `Pack`, blends into seated pose (or hides cleanly if opaque glass MVP).
      4. `0.90–1.05 s`: Door swings `-58° → 0°` with heavy door-thud audio; engine ignites; camera blends to driving chase boom; driving controls activate!
  - **Tier 2 (Phase 4B Polish — Optional Authored Clips):**
    - Author `ENTER_CAR` (`~1.1 s`), `SEATED_DRIVE` (idle + subtle steering wheel turn blend), and `EXIT_CAR` (`~0.9 s`) clips in `scripts/character/motion.py` and re-export `meridian.glb` once `door_l` and translucent interior exist.

> **60-Second Time-Loop Warning:** Keep total enter duration **`≤ 1.1 s`** and total exit duration **`≤ 0.85 s`**! A slow 3-second realistic cinematic entry animation would burn 5% of the entire 60-second loop every time the player gets in the car.

---

## 3. Safe Vehicle Exit Algorithm (Preventing Wall, Car, and Ocean Traps)

Exiting must **never** teleport the protagonist inside a building, inside another parked car, or over the waterfront railing into the ocean.

### Step 1: Speed Safety Gate
- Allow exit only when `Math.hypot(linvel.x, linvel.z) <= 3.0 m/s` (`~10.8 km/h`).
- If the player presses `E` above `3.0 m/s`, reject cleanly with a brief HUD hint (`Slow down to exit`) rather than ejecting the character at `85 km/h` into buildings/walls.

### Step 2: Multi-Candidate Safe-Exit Clearance Sweep (Rapier)
Evaluate candidate exit stand points in vehicle local space in priority order:

| Priority | Candidate Slot | Comet Local `(X, Z)` | Fallback Scenario |
| ---: | --- | --- | --- |
| **1** | **Driver Side (Left)** | `(+0.10, +1.52)` | Normal exit (faces away from car) |
| **2** | **Passenger Side (Right)** | `(+0.10, -1.52)` | Driver door pinned against downtown building wall or parked sedan |
| **3** | **Driver Side Rearward** | `(+1.10, +1.55)` | Driver door partially blocked by streetlamp / hydrant / tree |
| **4** | **Rear Behind Bumper** | `(+3.05, 0.00)` | Car wedged tightly in an alley between two obstacles |
| **5** | **Front Ahead of Nose** | `(-3.05, 0.00)` | Rear also blocked |

For each candidate world point `(ex, ez)`:
1. **Playable Bounds Check:** Reject if `Math.abs(ex) > 148.0` or `(ez > 148.0)` or `(ez < -148.0 && Math.abs(ex) > 8.0)` (prevents ever placing player outside the waterfront railing or off the bridge!).
2. **Downward Ground-Support Raycast:** Cast ray from `(ex, chassis.y + 1.2, ez)` straight down `(0, -1, 0)` against `WORLD` (`maxToi = 2.5 m`). Reject if no ground hit OR hit `y < -0.2 m` (ocean void). Set candidate `ey = hitY + 0.021`.
3. **Capsule Overlap Test:** Call `world.intersectionWithShape({ x: ex, y: ey + 0.88, z: ez }, identityQuat, playerCapsuleShape, undefined, interactionGroups(PLAYER, WORLD | PLAYER_BARRIER | VEHICLE))`. Reject if ANY collider overlaps!
4. **Door-to-Candidate Line-of-Sight Raycast:** Verify no solid `WORLD` wall sits between the cabin center `(chassis.x, ey + 1.0, chassis.z)` and `(ex, ey + 1.0, ez)` (prevents exiting *through* a thin `0.14 m` facility fence!).
5. **Fallback if all 5 blocked:** Keep player seated safely inside the car and show brief notice `Exit blocked — move vehicle`.

---

## 4. Input Conflict Resolution, Camera Blend & Mid-Sequence Reset Safety

- **Strict Mode State Machine in `Explorer.ts`:**
  ```ts
  type ControlMode = 'title' | 'intro' | 'walk' | 'free' | 'entering' | 'driving' | 'exiting'
  ```
  - `entering` / `exiting`: All WASD/Jump/Drive/F2 inputs locked (`KeyE` ignored to prevent double-entry/double-exit!). Only `Tab` (pause) and `R` (abort & full reset) remain active.
  - `driving`: `W/S/A/D/Space/H/F/E` route exclusively to `VehicleController`; on-foot `Explorer` locomotion & `Physics` character step are suspended; `F2` may optionally detach free camera while freezing vehicle inputs (same pattern as `walk`).
  - `free`: `KeyE` remains free-cam Ascend; interaction prompts and vehicle controls stay completely dormant.
- **Zero Mesh Duplication Guarantee:** Never clone `hero.root` when entering a vehicle! Keep the single `Character` instance (`hero.root`), reparent or sync its world matrix to the seat anchor while driving (setting `hero.root.visible = false` in opaque-glass MVP or seated pose in translucent Tier 2), and reparent/restore it cleanly into `hero.actor` on exit or reset.
- **Camera Transition:** Smoothly interpolate `focus`, `boom` (`3.73 m ↔ 4.9 m`), `pitch` (`-0.105 ↔ -0.14`), and `fov` (`56° ↔ 60°`) over `0.45 s` using exponential damping (no harsh 1-frame snap!).
- **Reset Mid-Entry or Mid-Exit:** Every entry/exit sequence carries an `AbortController` cancelled synchronously inside `Explorer.reset()` / `Vehicle.reset()`, immediately snapping door closed, restoring `Pack` scale, re-enabling player capsule, returning Comet to `(0, 0, -21.62)`, and spawning protagonist at `(0, 0.171, 6.9)` in `IDLE`.

