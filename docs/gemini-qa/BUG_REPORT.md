# T−60 Bug Report (Independent Phase 2.5 QA)

**Audited Commit:** `778d67e` (`gemini-qa` branch)  
**Policy:** Every defect listed below was independently reproduced in the live WebGL2 + Rapier build using automated probes under `tests/gemini-qa/`. Unimplemented future-phase features (Phase 3–10) are excluded.

---

## Defect Summary

| Bug ID | Severity | Component | Summary | Automated Test |
| --- | --- | --- | --- | --- |
| `BUG-001` | **Critical** | World / Physics (`Horizon.ts`, `Physics.ts`) | Player can jump directly over any waterfront railing and escape into the ocean void | `D7` (FAIL) |
| `BUG-002` | **High** | Player / Physics (`Physics.ts`, `Explorer.ts`) | Out-of-bounds void respawn resets `Physics` silently without resetting `Explorer` velocity, camera focus, or air state | `D7` (FAIL) |
| `BUG-003` | **High** | Facilities / Physics (`Facilities.ts`, `Physics.ts`) | Player can vault straight over locked security gate barriers into both Meridian Research and Coastal Defense | `D6` (FAIL) |
| `BUG-004` | **Medium** | Fountain / Physics (`Fountain.ts`, `Physics.ts`) | Player can jump onto the Central Park fountain basin collider and walk floating 29 cm above the water | `D1` (FAIL) |
| `BUG-005` | **Medium** | Roads / Layout (`Roads.ts`) | Parked sedan straddles the centerline of Central Park's South pedestrian exit gate (`X ∈ [-0.21, 4.40]`, `Z = 21.31`) | `D5` (FAIL) |
| `BUG-006` | **Medium** | Vehicles / Physics (`Kit.ts`, `Physics.ts`) | Player can vault onto vehicle roofs from flat road, and sedans use the low `1.22 m` coupe collider (26 cm below visual `1.48 m` roof) | `D4` (FAIL) |
| `BUG-007` | **Low** | Architecture / Park (`Architecture.ts`, `Park.ts`) | Residential front porch columns lack colliders; Central Park grass beds sit visually 4.5 cm above floor collider, sinking shoes | `D3` (FAIL), `D5` |

---

## Detailed Defect Reports

### BUG-001 — Playable Area Boundary Escape Over Waterfront Railings (All 4 Sides)

- **Severity:** Critical
- **Affected Component:** `src/world/Horizon.ts` (`waterfront()`, line 253) and `src/core/Physics.ts` (`constructor()`, line 21)
- **Reproduction Steps:**
  1. Start the game (`npm run dev`), enter the city, and navigate to any waterfront promenade (North, South, East, or West, e.g., `(30, 146.5)` facing south).
  2. Hold `Shift + W` (sprint toward the stone/iron sea-wall railing) and press `Space` ~1.5 m before reaching the railing.
  3. *(Automated reproduction)* Run `node tests/gemini-qa/group-d-collisions.mjs` (test `D7`).
- **Expected Behaviour:** The waterfront sea-wall railing strictly confines the protagonist to the playable 300 × 300 m city promenade on all four edges; jumping toward the railing must not clear it.
- **Actual Behaviour:** The protagonist climbs/vaults cleanly over the railing (`maxY = 1.379 m`), drops off the seawall into the ocean void (`minY = -3.848 m`), and crosses the `Y = -4 m` respawn trigger. Verified identically on North, South, East, and West waterfront railings.
- **Probable Root Cause:**
  - `src/world/Horizon.ts:253` creates the railing collider at `k.obstacle(mid, 0.67, 149, len, 1.35, 0.443)`, placing its top surface at `Y = 0.67 + 1.35/2 = 1.345 m`.
  - Standing on the promenade slab (`top = 0.156 m`, capsule offset `+0.02 m` -> `feet.y = 0.176 m`), the protagonist's jump reaches `1.089 m`. Because Rapier's `character.enableAutostep(0.27, 0.18, false)` (`src/core/Physics.ts:21`) remains active while airborne, approaching the railing near apex allows Rapier to autostep the remaining `0.256 m` (`1.089 + 0.27 = 1.359 m > 1.345 m`) straight onto and over the railing.
- **Recommended Minimal Fix:**
  1. In `src/world/Horizon.ts:253`, extend the waterfront boundary collider height above the visual rail as an invisible barrier (matching the `6 m` tall bridge closure barrier at `Horizon.ts:207`), e.g. `k.obstacle(mid, 1.4, 149, len, 2.8, 0.443)` (and optionally assign it to a player-only collision group so the third-person camera boom can still look out cleanly over the low rail).
  2. Additionally, consider disabling Rapier autostep while `!this.grounded` in `src/core/Physics.ts` (which also eliminates unintentional mid-air ledge-mantling in `BUG-003`, `BUG-004`, and `BUG-006`).

---

### BUG-002 — Out-of-Bounds Void Respawn Desyncs `Explorer` and Camera from `Physics`

- **Severity:** High
- **Affected Component:** `src/core/Physics.ts` (`step()`, line 62) and `src/core/Explorer.ts` (`step()`, lines 259–266)
- **Reproduction Steps:**
  1. Trigger `BUG-001` by jumping over any waterfront railing while holding `Shift + W` (or place the player over ocean water beyond `|x| > 150` / `|z| > 150`).
  2. Observe protagonist motion, animation, and camera immediately after `feet.y` drops below `-4 m`.
  3. *(Automated reproduction)* Run `node tests/gemini-qa/group-d-collisions.mjs` (test `D7`).
- **Expected Behaviour:** Falling out of bounds cleanly triggers the same full state reset as pressing `R`: protagonist respawns stationary at Central Park `(0, 0.171, 6.9)` facing north (`heading = π`) in `IDLE` with the camera immediately settled behind them.
- **Actual Behaviour:** `Physics.ts:62` calls `this.reset()` internally without notifying `Explorer`. In `D7`, immediately after teleporting from `(30, -4, 154)` back to `(0, 0.171, 6.9)`:
  - `Explorer.velocity` retained full `6.8 m/s` sprint momentum, immediately hurling the player across Central Park to `Z = 13.13 m` (or `X = ±4.72 m` on East/West falls).
  - `Explorer.focus` remained at the ocean drop coordinates (`~155 m` away), causing the damped follow camera to whip-pan through buildings back across the entire city.
  - `Explorer.airTime` remained `> 0.075 s`, triggering a false `LAND` animation and landing sound effect upon respawn.
- **Probable Root Cause:** `Physics.step()` executes `if (this.feet.y < -4) this.reset()` privately (`src/core/Physics.ts:62`) with no return value or callback to `Explorer`.
- **Recommended Minimal Fix:** Have `Physics.step()` return a `boolean` (`fell`) when `this.feet.y < -4` instead of resetting silently, and in `Explorer.step()` call `if (p.step(this.velocity, launch)) { this.reset(); return }`.

---

### BUG-003 — Restricted Security Gates Easily Vaulted at Meridian Research & Coastal Defense

- **Severity:** High
- **Affected Component:** `src/world/Facilities.ts` (`gate()`, line 29) and `src/core/Physics.ts` (line 21)
- **Reproduction Steps:**
  1. Navigate to the main entrance gate of **Meridian Research** (`104, -33.5`, signed `RESTRICTED`) or **Coastal Defense** (`-104, -33.5`, signed `MILITARY ZONE`).
  2. Sprint north (`Shift + W`) toward the closed red-and-white security barrier arm (`Z = -36`) and press `Space` ~1.5 m before contact.
  3. *(Automated reproduction)* Run `node tests/gemini-qa/group-d-collisions.mjs` (test `D6`).
- **Expected Behaviour:** Closed security barriers prevent unauthorized entry into both secured facilities until unlocked by future gameplay systems (Phase 3+ keycard/terminal/gate interaction).
- **Actual Behaviour:** The protagonist effortlessly vaults over the barrier (`maxY = 1.32 m`) and lands inside the restricted compound (`Z = -42.98 m` at both Meridian Research and Coastal Defense), completely bypassing the `2.74 m` perimeter fences and guardhouses.
- **Probable Root Cause:** `Facilities.ts:29` sizes the gate obstacle to the visual bar height only (`k.obstacle(0, 0.642, 16, 9.02, 1.21, 0.24)` -> top `Y = 1.247 m`), which sits below the player's `~1.35 m` jump + autostep reach.
- **Recommended Minimal Fix:** Raise the closed gate collider in `Facilities.ts:29` to match the `2.6 m` perimeter fence height (`k.obstacle(0, 1.438, 16, 9.02, 2.6, 0.24)`) and tag/store its collider handle when Phase 3+ adds gate unlocking. Disabling mid-air autostep in `Physics.ts` also blocks vaulting over `1.25 m` barriers.

---

### BUG-004 — Player Can Jump Onto Central Park Fountain Basin and Walk Floating Above the Water

- **Severity:** Medium
- **Affected Component:** `src/world/Fountain.ts` (`fountain()`, line 77) and `src/core/Physics.ts` (line 21)
- **Reproduction Steps:**
  1. From Central Park spawn (`0, 6.9`), sprint north (`Shift + W`) toward the fountain and press `Space` ~1.5 m before the basin wall (`Z ≈ 5.4`).
  2. *(Automated reproduction)* Run `node tests/gemini-qa/group-d-collisions.mjs` (test `D1`).
- **Expected Behaviour:** The protagonist is prevented from climbing onto the fountain rim/pool and cannot stand floating above the water surface or intersecting the water jets.
- **Actual Behaviour:** The protagonist mounts the octagonal basin collider at `Y = 1.155 m, Z = 2.522 m`, standing grounded **29 cm in mid-air above the turquoise pool (`Y = 0.868 m`)** and **16 cm above the stone rim (`Y = 0.99 m`)**, clipping directly through the parabolic water jets and spray.
- **Probable Root Cause:** `Fountain.ts:77` forms the basin collision from four solid rotated boxes (`k.obstacle(0, 0.599, 0, 2.765, 1.073, 6.707, (i * tau) / 8)`) whose flat top spans the entire pool at `Y = 1.1355 m`, well within the `1.35 m` jump + autostep reach.
- **Recommended Minimal Fix:** Disable mid-air autostep in `Physics.ts` (which drops max jump reach to `~1.08 m < 1.1355 m`, preventing mounting without changing camera collision!) **or** raise the basin collider height slightly for the player capsule collision group while keeping camera sphere sweeps constrained to the existing rim & inner spray cylinders.

---

### BUG-005 — Parked Sedan Straddles Central Park's South Pedestrian Exit Centerline

- **Severity:** Medium
- **Affected Component:** `src/world/Roads.ts` (`roads()`, lines 118–128)
- **Reproduction Steps:**
  1. From Central Park spawn (`0, 6.9`), walk straight south (`S`) along the main south park path through the stone gateway (`X = 0, Z = 17.4 -> 22`).
  2. *(Automated reproduction)* Run `node tests/gemini-qa/group-d-collisions.mjs` (test `D5`).
- **Expected Behaviour:** All four cardinal pedestrian gateways of Central Park (North, South, East, West) exit cleanly onto the street crossing without a parked sedan obstructing the gateway centerline (`X ∈ [-1.96, +1.96]`).
- **Actual Behaviour:** Walking straight south down the center of the park walkway hits an immovable parked sedan at `Z = 19.97` (collider centered at `X = 2.095, Z = 21.31`, spanning `X ∈ [-0.205, +4.395]`), obstructing the eastern half and centerline of the South Park exit. (Pedestrians can still squeeze around its west bumper at `X ≈ -1.2`.)
- **Probable Root Cause:** In `src/world/Roads.ts:120–127`, the parking exclusion guard `if (!(x === 26 && angle && !z))` skips Park North (`Z = -26`) and `atEntrance` skips Meridian Research and Coastal Defense gates (`Math.abs(z) === 104`), but omits an exclusion zone for Central Park's South (`angle && x === -26 && !z`), East, and West pedestrian gateways (`|spot| < 4.5`).
- **Recommended Minimal Fix:** In `src/world/Roads.ts:121–127`, extend the entrance exclusion check so parked sedans on `|x| === 26` and `z === 0` skip placements whose X/Z span overlaps the 4 m Central Park gateway opening (`Math.abs(pos) < 4.5`).

---

### BUG-006 — Vehicle Roof Vaulting from Flat Road & 26 cm Sedan Collider Height Mismatch

- **Severity:** Medium
- **Affected Component:** `src/world/Kit.ts` (`car()`, line 289) and `src/core/Physics.ts` (line 21)
- **Reproduction Steps:**
  1. Stand on flat road (`Y = 0`) next to any parked sedan (e.g., Bridge Ave at `(2.0, -59)` facing east) or the red Comet coupe (`(0, -19.0)` facing north).
  2. Sprint toward the vehicle and press `Space`.
  3. *(Automated reproduction)* Run `node tests/gemini-qa/group-d-collisions.mjs` (test `D4`).
- **Expected Behaviour:** Vehicles have accurate collision heights matching their visual hulls (sedan roof `1.482 m` vs Comet roof `1.255 m`); jumping at a parked sedan from flat street level should not snap the character onto a roof surface buried inside the cabin mesh.
- **Actual Behaviour:**
  - The protagonist does **not** get stuck (can walk/drop cleanly back to road), **but** mid-air autostep snaps the protagonist onto the top of both the Comet coupe and parked sedans at `Y = 1.24 m` even from flat road (`Y = 0`).
  - Because `Kit.ts:289` hardcodes `this.obstacle(0, 0.61, 0, 4.6, 1.22, 2)` identically for both `comet.glb` (roof `1.255 m`) and `sedan.glb` (`scripts/vehicles.mjs:108`, roof `1.482 m`), standing on a sedan embeds the character's shoes and lower shins **26.2 cm inside the sedan's visual roof**.
- **Recommended Minimal Fix:** In `src/world/Kit.ts:289`, parameterize collider height by vehicle type (`const h = sport ? 1.24 : 1.48; this.obstacle(0, h / 2, 0, 4.6, h, 2)`) and disable mid-air autostep in `Physics.ts` so flat-road jumps cannot mantle onto tall sedan roofs.

---

### BUG-007 — Missing Colliders on Residential Porch Columns & Central Park Grass Bed Foot Sinking

- **Severity:** Low
- **Affected Component:** `src/world/Architecture.ts` (`house()`, line 436) and `src/world/Park.ts` (`park()`, lines 79–91)
- **Reproduction Steps:**
  1. Walk to any residential house in the SE/SW blocks (e.g., `(112.67, 67.5)`) and walk straight into either white front porch pillar (`X = 112.67 ± 1.328, Z = 65.734`).
  2. Walk onto any grass quadrant in Central Park (`(6.0, 10.0)`), orbit low, and inspect the protagonist's white sneakers against the grass surface and raised border curb.
  3. *(Automated reproduction)* Run `node tests/gemini-qa/group-d-collisions.mjs` (tests `D3` and `D5`).
- **Expected Behaviour:** Solid structural porch columns block player movement; the character's feet rest on top of Central Park's grass surface rather than clipping beneath it.
- **Actual Behaviour:**
  - The protagonist walks completely through residential front porch columns (`Z = 65.734`) until stopped by the main house facade (`Z = 65.14`).
  - In Central Park, the grass mesh lies at `Y = 0.195 m` and its stone border curb reaches `Y = 0.234 m`, but neither has a collider; the protagonist stays on the underlying `Y = 0.15 m` slab (`feet.y = 0.17 m`, rendered sole at `0.161 m`), sinking shoes `~3.4 cm` beneath the grass plane and passing straight through the low lawn curb.
- **Probable Root Cause:** Porch columns (`Architecture.ts:436`) only call `k.post(...)` without `k.obstacle(...)`; Park grass shapes (`Park.ts:79`) are visual-only overlays above the shared `0.15 m` block collider (`Roads.ts:153`).
- **Recommended Minimal Fix:** Add compact box/cylinder colliders (`0.2 × 2.75 × 0.2`) at `(±1.328, 1.63, 4.864)` in `Architecture.ts:436`, and lower Central Park grass planes slightly (`Y = 0.165 m` with subtle `polygonOffset`) or add a `0.04 m` thin collider slab under each lawn quadrant (autostep easily climbs `0.04 m`).

---

## Notes on Verified Non-Defects & Known Limitations

- **Previously documented Phase 2 limitations confirmed as-is (not filed as regressions):** Fixed facial expressions, fixed finger poses, subtle foot slip on rapid 60°–85° turns, lack of foot IK on curbs, and occasional close-pose sleeve/strap proximity.
- **Settings `.close` button unlock timing:** `HTMLDialogElement.close()` updates `dialog.open = false` synchronously while firing the `close` event (`modal.onclose`) asynchronously on the next task; `explorer.locked` unlocks reliably once `onclose` fires (verified in `A5`).
- **Unimplemented future systems:** Interactions, vehicle driving, NPCs, moving traffic, asteroid, countdown, destruction, time reversal, loop persistence, and interiors are planned for Phases 3–9 and are not defects.

