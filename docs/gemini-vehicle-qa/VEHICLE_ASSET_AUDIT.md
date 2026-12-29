# T−60 Red Comet Sports Car — Asset Readiness Audit

**Asset Inspected:** `public/models/vehicles/comet.glb` (`608,180 bytes`) and generator `scripts/vehicles.mjs`  
**Comparison Asset:** `public/models/vehicles/sedan.glb`  
**Audit Script:** `tests/gemini-vehicle-qa/asset-audit.mjs` (non-destructive binary glTF parser)

---

## 1. Critical Pre-Existing Asset Defect Discovered (`ASSET-08` FAIL)

Before any vehicle work begins, binary inspection of `public/models/vehicles/comet.glb` uncovered a **high-severity geometry corruption bug** in `scripts/vehicles.mjs`:

- **Root Cause (`scripts/vehicles.mjs:29`):**
  ```js
  function bar(name, a, b, r, c) {
    const d = v(...b).sub(v(...a))
    const g = new T.CylinderGeometry(r, r, d.length, 6) // BUG: d.length is a Function, not d.length()!
  ```
- **Measured Corruption:**
  - `comet.glb`: **`5,616` `NaN` position floats (`1,872` corrupt vertices / `624` corrupt triangles)**:
    - `paint` mesh: `432 / 2,142` vertices are `NaN` (`20.2%`) → glTF accessor `min`/`max` = `[null, null, null]`.
    - `trim` mesh: `1,440 / 4,440` vertices are `NaN` (`32.4%`) → glTF accessor `min`/`max` = `[null, null, null]`.
  - `sedan.glb`: **`3,024` `NaN` position floats (`1,008` corrupt vertices / `336` corrupt triangles)** across `paint` (`288` verts) and `trim` (`720` verts).
  - `meridian.glb`: **`0` `NaN` floats** (clean).
- **Gameplay & Rendering Impact:**
  1. Every `bar()` detail in `scripts/vehicles.mjs`—**door handles, door outline seams, A/C pillars, window trim, side-mirror stalks, lower side skirts, and front intake bars**—is currently **completely invisible (`NaN`)** in both GLBs!
  2. Both GLBs violate glTF 2.0 accessor `min`/`max` requirements (`[null, null, null]`).
  3. **Phase 4 Blocker:** The moment the hero Comet is detached from static `InstancedMesh` batching into a standalone `THREE.Group` with `frustumCulled = true`, Three.js computes `boundingSphere.radius = NaN` on `paint` and `trim`, logging warnings and risking **disappearing car bodywork under frustum culling**!
- **Minimal Fix:** Change `d.length` → `d.length()` on line 29 of `scripts/vehicles.mjs` and regenerate via `npm run vehicles`. *(Note: also verify the visual appearance of newly-visible `bar()` door seams/handles/pillars in a quick browser screenshot once fixed!)*

---

## 2. Complete 20-Point Asset Readiness Matrix (`comet.glb`)

| # | Question | Measured / Inspected Finding | Driveable Ready? |
| ---: | --- | --- | --- |
| **1** | **Exact vehicle dimensions** | Finite AABB: `X ∈ [-2.348, +2.385]` (**Length `4.733 m`**; body shell `4.63 m`), `Y ∈ [-0.027, +1.255]` (**Height `1.282 m`**, `1.255 m` above road plane `Y = 0`), `Z ∈ [-1.121, +1.121]` (**Width `2.242 m`** mirror-to-mirror; rear haunches `2.02 m`, wheel outer faces `2.209 m`). Total `5,586` triangles (`16,758` non-indexed verts). | Yes (note `-0.027 m` tire lip dip!) |
| **2** | **Vehicle forward direction** | **`-X` (Negative X)**! Nose/headlights at `X ≈ -2.32 m`, tail/circular taillights/exhausts at `X ≈ +2.31 m`. *(Left/driver side is `+Z`, facing south toward Central Park at `yaw = 0.025`.)* | Yes (watch `-X` convention!) |
| **3** | **Vehicle origin and pivot position** | Origin `(0, 0, 0)` lies at ground contact height `Y = 0`, laterally centered (`Z = 0`), and `1 cm` behind exact axle midpoint (`X = -0.01 m`). Ideal root pivot for physics sync. | **Yes** |
| **4** | **Wheelbase** | Front axle `X = -1.50 m`, rear axle `X = +1.48 m` → **Wheelbase = `2.98 m`**. Track width: tire tread centers at `Z = ±0.918 m` (**`1.836 m`**), outer wheel rim faces at `Z = ±1.089 m` (**`2.178 m`**). | **Yes** |
| **5** | **Approximate wheel radius** | Main tire drum (`trim`) radius = **`0.351 m`** centered at `Y = 0.351 m` (flush with `Y = 0`). Outer tire sidewall ring (`details`, `vehicles.mjs:168`) has radius **`0.378 m`** at `Y = 0.351 m` → dips **`2.7 cm` below `Y = 0`** (`minY = -0.027 m`)! Recommend unifying radius to `0.351 m` (or raising wheel hub to `Y = 0.378 m`). | Minor fix (`2.7 cm` dip) |
| **6** | **Individual wheel mesh availability** | **NO.** `comet.glb` contains only **5 merged material nodes**: `paint`, `trim`, `windows`, `lights`, `details`. All 4 wheels are split across `trim` (tire drums + inner barrels) and `details` (10 spokes + hubcaps + outer lips + rear tail panel) and baked into chassis space. | **NO (Must split)** |
| **7** | **Front and rear wheel positions** | Exact local hub centers (`vehicles.mjs:164-186`):<br>• Front-Left (driver side): `(-1.50, 0.351, +0.918)`<br>• Front-Right: `(-1.50, 0.351, -0.918)`<br>• Rear-Left: `(+1.48, 0.351, +0.918)`<br>• Rear-Right: `(+1.48, 0.351, -0.918)` | Exact coords known |
| **8** | **Can wheel meshes rotate independently?** | **NO** in current GLB — wheel vertices are merged into `trim` and `details` around chassis origin `(0, 0, 0)`. | **NO (Must split)** |
| **9** | **Do front wheels support steering?** | **NO** in current GLB — requires two front steering knuckle groups (`steer_fl`, `steer_fr`) pivoted at `(-1.50, 0.351, ±0.918)` holding child wheel-spin groups. | **NO (Must split)** |
| **10** | **Are driver and passenger doors separate?** | **NO.** The side body is one continuous loft (`paint`, `714` tris); door edges were only drawn as thin `bar('trim', ...)` lines (currently `NaN` due to bug #1). | **NO (Optional/Recommended split)** |
| **11** | **Do door hinges have usable pivots?** | **NO.** No door node or hinge pivot exists. Ideal hinge pivot for a future swinging driver door is at front door seam `(-0.87, 0.50, +0.94)` rotating around `Y` by `-55°` to `-65°` outward. | **NO** |
| **12** | **Does the vehicle contain an interior?** | **NO.** Completely hollow loft shells; no floor pan, dashboard, bulkhead, or cabin shell. | **NO** |
| **13** | **Do seats exist?** | **NO.** | **NO** |
| **14** | **Does a steering wheel exist?** | **NO.** | **NO** |
| **15** | **Are headlights and brake lights separate?** | **NO.** Both front headlights (`X ∈ [-2.28, -1.84]`, cream `#fff7dd`) and rear circular taillight rings (`X = +2.34`, red `#ff3212`) are merged into one single `lights` node (`484` tris) with zero `emissiveFactor`. Cannot toggle headlights (`F`) or brighten brake lights (`S`) independently without splitting! | **NO (Must split)** |
| **16** | **Can the protagonist be visually seated?** | **Not in current GLB:** `windows` is `OPAQUE` (`doubleSided: true`, `#263747`), there is no interior cavity/seat, and the protagonist's `Pack` extends `33.4 cm` behind spine (`Z = -0.334`). **However**, geometrically the cabin height (`Y = 0.17..1.24 m`, `1.01 m` interior clearance) *does* fit a `1.78 m` seated figure (`~0.90 m` seated height) at `18–22°` recline once glazing is tinted-translucent and `Pack` is tucked/hidden! | **NO (Needs Phase 4A/4B path)** |
| **17** | **Existing material & texture config** | **0 textures, 0 UVs.** All 5 materials are vertex-colored `MeshStandardMaterial` (`doubleSided: true`, `OPAQUE`, `COLOR_0`):<br>• `paint`: `metalness: 0.42, roughness: 0.12` (tinted red `0xf32212` via `InstancedMesh` color — note raw GLB paint vertex color is white `0xffffff`!)<br>• `trim`: `metalness: 0.18, roughness: 0.49`<br>• `windows`: `metalness: 0.18, roughness: 0.12` (vertex `#263747`)<br>• `lights`: `metalness: 0.18, roughness: 0.12` (no emissive!)<br>• `details`: `metalness: 0.18, roughness: 0.49` | Clean, very cheap (`0` textures) |
| **18** | **How the vehicle is currently instanced** | `Roads.ts:148` calls `k.car(0, -21.62, 0.025, 0xf32212, true)`. `Kit.car()` (`Kit.ts:272-290`) traverses `assets.cars.comet`, pushes each of its 5 meshes into `Kit.batches` keyed by `(geometry.id, material.uuid, shadow, detail, tileX, tileZ)`, and bakes them into static `THREE.InstancedMesh` objects during `k.seal()`. Note: `Comet` is the **only** instance of `comet.glb` in the entire city! | Must detach hero Comet |
| **19** | **How the existing static collider is registered** | `Kit.car()` line 289 calls `this.obstacle(0, 0.61, 0, 4.6, 1.22, 2)` inside `k.local(0, -21.62, 0.025)`, creating an **anonymous fixed Rapier cuboid** (`halfExtents [2.3, 0.61, 1.0]`) whose handle is discarded. | Must replace with dynamic RigidBody |
| **20** | **How to separate hero vehicle from static batching without duplicating it** | Since `Roads.ts:148` is the **sole** call to `k.car(..., true)` in the entire codebase:<br>1. Remove (or guard with a flag) `k.car(0, -21.62, 0.025, 0xf32212, true)` from `Roads.ts:148` (keeping the static `shade()` decal out, since a moving car needs a child contact-shadow quad attached to its own `THREE.Group`!).<br>2. Instantiate a dedicated `HeroVehicle` module in `main.ts` cloning `assets.cars.comet` directly into `renderer.scene` at `(0, 0, -21.62, yaw = 0.025)`, applying paint color `0xf32212` directly to its `paint` material (or upgrading to `MeshPhysicalMaterial` with clearcoat!), and attaching a **moving child contact-shadow plane** (`y = 0.015`, matching `Kit.shade`) + dynamic Rapier RigidBody!<br>3. All ~140 background `sedan.glb` cars stay 100% batched via `Kit.car(..., false)` with zero extra draw calls! | **Clean & Zero Duplication** |

---

## 3. Smallest Necessary Asset Changes (`scripts/vehicles.mjs`)

Because `comet.glb` is procedurally generated by a compact 271-line Node script (`scripts/vehicles.mjs`), Codex can upgrade it cleanly via `npm run vehicles` **without needing Blender or external 3D downloads**:

### Mandatory Minimal Upgrades (Required for Driveable Comet)
1. **Fix `d.length` → `d.length()`** (`scripts/vehicles.mjs:29`) — fixes all `NaN` vertices in both `comet.glb` and `sedan.glb` and restores missing pillars/handles/trim.
2. **Fix `-0.027 m` wheel radius overhang** (`scripts/vehicles.mjs:168`) — set outer tire sidewall radius to `0.351 m` (matching the `0.351 m` drum) so tires sit exactly flush on `Y = 0`.
3. **Separate 4 wheel sub-groups** (`wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr`, with front steering parents `steer_fl`, `steer_fr`) centered at local `(0, 0, 0)` and positioned at `(±X, 0.351, ±0.918)` instead of merging wheel geometry into `trim`/`details`. *(Also keep the rear license-plate/tail strip on the chassis `details` node, not inside a wheel!)*
4. **Split `lights` into `headlights` and `taillights`** (two separate named meshes/materials) so `F` toggles headlight `emissiveIntensity` (and optional light cone) while `S` / braking brightens rear `taillights` `emissive` independently!

### Recommended Upgrades (For Visual Entry/Exit Polish)
5. **Minimal stylized cabin shell + translucent tinted glazing:**
   - Change `windows` material on `comet` to `transparent: true, opacity: 0.52, depthWrite: false` (dark smoked tint `#15202a`, high gloss `roughness: 0.08`, preserving exterior sunset reflections).
   - Add a lightweight (`~250` tris) dark matte interior tub (`interior` node): floor pan (`Y = 0.20`), dashboard (`X = -0.65`), two stylized sports seat shells (`X = +0.15, Z = ±0.40`), and a steering wheel (`X = -0.35, Y = 0.72, Z = +0.40`).
6. **Hinged Driver Door (`door_l` node, Optional Phase 4B):**
   - Split the left mid-body door skin (`X ∈ [-0.87, +0.61], Z > 0.75`) + side glass strip + handle into a child group pivoted at front hinge `(-0.87, 0.50, +0.94)`. If schedule is tight for Phase 4A MVP, a clean "approach → reach → quick fade/slide-in with door audio latch" works even before door-mesh cutting, while `door_l` enables the full reference `00:15–00:16` swing animation!

