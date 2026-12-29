# T−60 Blender 5.3.1 Vehicle Asset Inspection Report

**Date:** 2026-12-29  
**Branch:** `gemini-vehicle-qa` (`45786f3`)  
**Tooling:** Blender `5.3.1` (`/snap/bin/blender`, hash `6dba84d904e6`, `bpy.app.version == (5, 3, 1)`, background mode, `BLENDER_EEVEE`)  
**Assets Inspected (Read-Only):** `public/models/vehicles/comet.glb`, `public/models/vehicles/sedan.glb`, `public/models/characters/meridian.glb`  
**Inspection Gallery:** `docs/gemini-vehicle-qa/blender-inspection/` (`01-front.png` – `12-character-scale-comparison.png`)

---

## 1. Blender Execution Verification

| Check | Command / Result | Status |
| --- | --- | --- |
| CLI Version | `/snap/bin/blender --version` → `Blender 5.3.1 (hash 6dba84d904e6 built 2026-12-08)` | **PASS** |
| Background `bpy` API | `--background --factory-startup --python-expr "import bpy; print(bpy.app.version)"` → `(5, 3, 1)` | **PASS** |
| Headless Rendering | `BLENDER_EEVEE` rendered `1280 × 720` PNG frames cleanly in `~1 s/frame` (`CYCLES` not enabled in snap factory build) | **PASS** |

---

## 2. Coordinate System Mapping (Blender Z-up vs. Three.js Y-up)

Blender's glTF 2.0 importer (`io_scene_gltf2`) maps glTF / Three.js Y-up `(X, Y_up, Z)` to Blender Z-up `(X_bl, Y_bl, Z_bl) = (X, -Z, Y_up)`. Conversely, Three.js coordinates equal `(X_bl, Z_bl, -Y_bl)`:

| Vehicle / Character Axis | Three.js / glTF (Y-up) | Blender 5.3.1 (Z-up) |
| --- | --- | --- |
| Comet Forward (Nose) | `-X` | `-X` |
| Comet Rear (Tail) | `+X` | `+X` |
| Comet Driver Side (Left) | `+Z` (south toward Central Park) | `-Y` |
| Comet Passenger Side (Right) | `-Z` | `+Y` |
| Up | `+Y` | `+Z` |
| Meridian Bind Facing | `+Z` (Backpack at `-Z`) | `-Y` (Backpack at `+Y`) |

---

## 3. Native Import Results & Confirmed Geometry Corruption

### Direct `bpy.ops.import_scene.gltf()` Results

| Asset | Native Blender 5.3.1 Import | Exact Failure / Outcome |
| --- | --- | --- |
| `public/models/vehicles/comet.glb` | **FAILED** | `AssertionError` in `io_scene_gltf2/io/com/gltf2_io.py:240` (`from_float` on `Accessor.max`) → `Error: Couldn't parse glTF. Check that the file is valid` |
| `public/models/vehicles/sedan.glb` | **FAILED** | Identical `AssertionError` on `Accessor.max` (`[null, null, null]`) |
| `public/models/characters/meridian.glb` | **SUCCEEDED** (`0.22 s`) | Imported cleanly: `Protagonist` (`33,817` verts, `48,913` tris, `0` NaN verts, `0` NaN/zero normals, `validateIssues = False`), 23-joint Armature, all 10 animation actions. |

### Independent Verification of `scripts/vehicles.mjs:29` Corruption

Binary attribute inspection inside Blender Python confirmed that `new T.CylinderGeometry(r, r, d.length, 6)` (missing `()` on `Vector3.length()`) corrupted **both positions AND normals** in both vehicle GLBs:

| Asset / Node | Total Tris | Valid Finite Tris | Corrupt `NaN` Tris | `POSITION` `NaN` Floats | `NORMAL` `NaN` Floats | Accessor `min`/`max` |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| **`comet.glb` — `paint`** | `714` | `570` | **`144`** (`20.2%`) | `1,296` | **`648`** | `[null, null, null]` (INVALID) |
| **`comet.glb` — `trim`** | `1,480` | `1,000` | **`480`** (`32.4%`) | `4,320` | **`2,160`** | `[null, null, null]` (INVALID) |
| `comet.glb` — `windows` | `80` | `80` | `0` | `0` | `0` | Valid floats |
| `comet.glb` — `lights` | `484` | `484` | `0` | `0` | `0` | Valid floats |
| `comet.glb` — `details` | `2,828` | `2,828` | `0` | `0` | `0` | Valid floats |
| **`comet.glb` TOTAL** | **`5,586`** | **`4,962`** | **`624`** (`11.2%`) | **`5,616`** | **`2,808`** | **Breaks glTF 2.0 & Blender** |
| **`sedan.glb` — `paint`** | `544` | `448` | **`96`** (`17.6%`) | `864` | **`432`** | `[null, null, null]` (INVALID) |
| **`sedan.glb` — `trim`** | `872` | `632` | **`240`** (`27.5%`) | `2,160` | **`1,080`** | `[null, null, null]` (INVALID) |
| **`sedan.glb` TOTAL** | **`4,168`** | **`3,832`** | **`336`** (`8.1%`) | **`3,024`** | **`1,512`** | **Breaks glTF 2.0 & Blender** |

### Specific Impact Assessment (Task 3 Checklist)
- **Which vehicle components are affected?** Every single `bar(...)` cylinder call in `scripts/vehicles.mjs:131–197`: **A-pillars, B-pillars, C-pillars, front-windshield red trim bars, chrome door handles, door outline seams, window beltline chrome trim, lower side skirts, side-mirror stalks, and front intake bars** (all 624 triangles on `comet.glb` and 336 triangles on `sedan.glb` are `NaN`).
- **Are normals affected?** **YES.** Exactly `2,808` normal floats in `comet.glb` and `1,512` normal floats in `sedan.glb` are `NaN` (1.5 components per corrupted vertex where cylinder height `NaN` propagated into normal computation). All finite vertices have unit-length normals (`0` zero vectors, `0` non-unit normals).
- **Are bounding boxes affected?** **YES.** Both `paint` and `trim` accessors serialize `"min": [null, null, null], "max": [null, null, null]`, crashing Blender's glTF importer and causing `THREE.BufferGeometry.computeBoundingSphere()` to compute `radius = NaN` if rendered as a non-instanced frustum-culled mesh.
- **Are door handles affected?** **YES** — completely missing (`bar('trim', [0.45..0.62, ...])` is `NaN`).
- **Are window pillars affected?** **YES** — A-pillars, B-pillars, and C-pillars are completely missing (`bar('paint', ...)` and `bar('trim', ...)` are `NaN`).
- **Can existing meshes be reused?** Only after stripping `NaN` triangles (creating a temporary finite-only copy in scratch imported cleanly into Blender in `0.02 s`, proving `NaN` bounds were the sole import blocker). However, because the body shell is a closed 570-triangle loft with no wheel arches, no door cutouts, no interior tub, and merged wheels/lights, **regeneration / replacement is strictly required** for a driveable vehicle (`sedan.glb` only needs the 1-line `d.length()` fix + `npm run vehicles`).

---

## 4. Detailed Blender Inspection of Existing `comet.glb` Geometry

To inspect and render the exact existing finite triangles without modifying `public/models/vehicles/comet.glb` or fabricating missing parts, a temporary sanitized copy containing only the `4,962` existing finite triangles (`scratch/comet-finite-only.glb`) was imported into Blender 5.3.1 (`0.02 s`), with the game's runtime red paint tint (`0xf32212`, `Roads.ts:148`) applied for studio visualization:

| Node | Finite Tris | Blender Z-up Bounds `(min → max)` | Three.js Y-up Bounds `(min → max)` | Key Structural Findings |
| --- | ---: | --- | --- | --- |
| `paint` | `570` | `[-2.32, -1.121, 0.162]` → `[2.31, 1.121, 1.255]` | `[-2.32, 0.162, -1.121]` → `[2.31, 1.255, 1.121]` | Coarse 13-station closed loft; flat solid deck cuts across cabin at `Y = 0.735–0.884 m`; **side mirrors float in mid-air** (missing stalks); no wheel wells; raw vertex color is white (`0xffffff`, tinted red at runtime). |
| `trim` | `1,000` | `[-2.348, -1.047, 0.000]` → `[2.385, 1.047, 0.761]` | `[-2.348, 0.000, -1.047]` → `[2.385, 0.761, 1.047]` | Contains all 4 main tire drums (`r = 0.351 m`, flush at `Y = 0`), rear diffuser fins, exhaust pipes, grille, license plates, side intakes. Missing all `bar()` trim (handles, seams, pillars, skirts). |
| `windows` | `80` | `[-1.17, -0.801, 0.675]` → `[1.67, 0.801, 1.240]` | `[-1.17, 0.675, -0.801]` → `[1.67, 1.240, 0.801]` | Single closed opaque shell (`alphaMode = OPAQUE`, `doubleSided = true`, `#263747`), coarse 6-station faceted canopy. |
| `lights` | `484` | `[-2.278, -0.866, 0.522]` → `[2.360, 0.866, 0.744]` | `[-2.278, 0.522, -0.866]` → `[2.360, 0.744, 0.866]` | Front headlights and rear circular taillights merged into one non-emissive mesh; **front headlight quads are mostly buried inside the curved red front fenders** (only thin slivers poke out!). |
| `details` | `2,828` | `[-1.874, -1.105, -0.027]` → `[2.326, 1.105, 0.737]` | `[-1.874, -0.027, -1.105]` → `[2.326, 0.737, 1.105]` | Holds `51%` of all triangles: all 4 outer tire rims (`r = 0.378 m`, **sinking `2.7 cm` below `Y = 0`!**) + 40 spokes + hubcaps + rear center tail fascia strip merged together. |

### Checklist Summary (Items Verified in Blender)
- **Hierarchy & Separation:** Flat 5-node scene (`paint`, `trim`, `windows`, `lights`, `details`). Zero parent/child rig.
- **Wheel Positions / Axes / Steering Pivots:** Exact hubs at Three.js `(-1.50, 0.351, ±0.918)` (front) and `(+1.48, 0.351, ±0.918)` (rear), wheelbase `2.98 m`. No wheel objects, no spin axes (`Z` in Three.js / `Y` in Blender), no front steering pivots.
- **Doors / Hinges / Interior / Seats / Steering Wheel:** None exist. `11-interior-inspection.png` proves the cabin interior is a completely empty hollow cavity floored at waist height (`Y = 0.735 m`) by the unbroken red body loft.
- **Headlights / Brake Lights:** Merged into one `lights` mesh with zero emissive channel; front headlights intersect and sink into the fender.

---

## 5. Visual Inspection Image Index (`docs/gemini-vehicle-qa/blender-inspection/`)

All 12 images were rendered with `BLENDER_EEVEE` (`1280 × 720`, neutral studio floor at `Z = 0`, 3-point soft area lighting) using **only the `4,962` existing finite triangles of `comet.glb`** (plus unmodified `meridian.glb` in image 12). **Notice:** Images `01`–`10` and `12` visibly reflect the `scripts/vehicles.mjs:29` `NaN` corruption (missing mirror stalks, handles, door seams, and A/B/C pillars):

| # | File | Primary Visual Findings |
| ---: | --- | --- |
| 1 | `01-front.png` | **Floating red side mirrors** (missing `NaN` stalks); front headlights almost completely buried inside red fenders (only tiny cream slivers visible); flat front grille/plate. |
| 2 | `02-rear.png` | Strong iconic rear silhouette (paired red circular taillights, dark rear panel, dual exhausts, rear spoiler); rear diffuser fins extend low (`0.12 m`). |
| 3 | `03-left-side.png` | Clean mid-engine supercar wedge profile & black side intake; **bottom `2.7 cm` of outer tire rings clip flat into the `Z = 0` floor**; zero door seam or handle; floating mirror. |
| 4 | `04-right-side.png` | Symmetric passenger side; same floor-clipping tire rims, unbroken red door slab, and floating mirror. |
| 5 | `05-top.png` | Clean hourglass planform (`4.73 × 2.24 m`), visible wheel overhang past narrow waist, coarse hexagonal roof/glass transitions. |
| 6 | `06-front-3q.png` | Hero angle confirms coarse front fender faceting, buried headlights, floating mirrors, missing A-pillars, and flat wheels embedded into unbroken body sides. |
| 7 | `07-rear-3q.png` | Clean rear haunches and taillights; missing C-pillar/B-pillar framing around opaque glass canopy. |
| 8 | `08-wireframe.png` | Stark polygon imbalance: `570`-tri faceted body shell vs `2,828`-tri wheel spokes/rims; mirrors use dense UV spheres while fenders use wide flat triangles. |
| 9 | `09-wheel-closeup.png` | Direct visual proof of the `r = 0.378 m` outer tire lip slicing **`2.7 cm` below `Z = 0`**; flat slab spokes intersect unbroken body with no wheel-arch recess or brake rotor/caliper depth. |
| 10 | `10-driver-door-closeup.png` | Direct visual proof of `NaN` corruption: floating mirror capsule with no stalk, zero door outline, zero chrome handle, zero beltline chrome trim, zero B-pillar. |
| 11 | `11-interior-inspection.png` | Camera placed inside the cabin (`0.95, -0.15, 0.88`) looking forward: proves **100% empty hollow shell** with the solid red body loft cutting straight across the cabin at waist height (`Y = 0.735 m`). |
| 12 | `12-character-scale-comparison.png` | Live unmodified `meridian.glb` (`1.777 m` evaluated idle height) standing at driver-door alignment `(0.10, -1.48, 0)`: realistic sports-car scale (roof at mid-chest, head `~52 cm` above roof, backpack clearly visible behind shoulders). |

---

## 6. Character & Vehicle Compatibility (Measurements vs. Estimates)

### Direct Blender / Binary Measurements (`meridian.glb` vs. `comet.glb`)
- **Evaluated `IDLE` standing height (Blender 5.3.1 depsgraph):** **`1.7771 m`** (`Z ∈ [0.0001, 1.7773]`, matching `1.776 m` reported).
- **Skeleton bind-pose landmarks (`meridian.glb`, 23 joints):** `Hips = 0.998 m`, `Left/RightUpLeg = 0.924 m`, `Knee (Leg) = 0.535 m`, `Ankle (Foot) = 0.102 m`, `Spine = 1.369 m`, `Head = 1.535 m` (crown `1.790 m`), `Pack` joint `(0, 1.362, -0.139)` with mesh protruding to **`Z = -0.3339 m`** (`33.4 cm` behind spine!).
- **Limb segment lengths (measured):** Thigh (`UpLeg → Leg`) = **`0.391 m`**, Shin (`Leg → Foot`) = **`0.438 m`**, Upper Arm (`Arm → ForeArm`) = **`0.242 m`**, Forearm (`ForeArm → Hand`) = **`0.229 m`** (total arm reach ≈ `0.471 m` from shoulder).
- **Comet cabin exterior envelope (measured):** Roof peak `Y = 1.255 m` (glass canopy `1.240 m`), beltline `sill = 0.714 m`, cabin length `X ∈ [-1.17, +1.67]` (`2.84 m`), roof width at crown `Z ∈ [-0.60, +0.60]` (`1.20 m`), lower body floor `Y = 0.162 m`.

### Ergonomic Fit & Clearance Calculations (Estimated Interior Targets for Upgraded Comet)

| Ergonomic Factor | Measurement / Engineering Target | Feasibility & Required Adaptation |
| --- | --- | --- |
| **Driver Seat Height** | **Est. `Y = 0.28–0.34 m`** cushion (`Hips` joint at **`Y = 0.36–0.40 m`**) | Requires cutting out the current `Y = 0.735 m` red body deck to create a real recessed cabin tub down to `Y = 0.20 m`! |
| **Head Clearance** | Measured `Hips → Crown = 0.792 m`. Upright at `Hips Y = 0.38` → `1.172 m` (tight!). At **`20°` recline** → **`1.12 m`** | **`8–12 cm` clean headroom** under `1.24 m` roof (measured vs. est. interior liner `1.21 m`). |
| **Knee Clearance** | Measured thigh `0.391 m`; hips at `X = +0.20`, thighs angled forward (`-X`) → knees sit near **`X = -0.17, Y = 0.50`** | Place lower dashboard/steering column cowl ahead of `X = -0.38` (`~21 cm` knee clearance!). |
| **Foot-to-Pedal Positioning** | Measured shin `0.438 m` extending forward from knee `(-0.17, 0.50)` → heels rest cleanly at **`X = -0.58, Y = 0.22`** | Fits cleanly behind front axle bulkhead (`X = -1.10`) with ample footwell depth. |
| **Hand-to-Steering-Wheel** | Measured arm reach `0.471 m` from reclined shoulder `(+0.32, 0.74)` → hands reach **`X = -0.12 to -0.22, Y = 0.70–0.76`** | Place steering wheel rim center at **`(-0.24, 0.72, +0.38)`** tilted `22°` toward driver; elbows stay naturally bent (`~125°`). |
| **Backpack Interference** | **Measured `Pack` protrusion = `33.4 cm`** behind spine (`3,318` verts on isolated bone #4 `Pack`) | **Confirmed severe collision** with seatback & rear firewall! **Fix:** Scale `Pack` bone to `0.0001` (or detach/hide) when seated, restore `(1,1,1)` on exit/reset. |
| **Door Opening Clearance** | Door seam `X ∈ [-0.87, +0.61]` (`1.48 m` wide), hinged at `(-0.87, 0.50, +0.94)` swinging `60°` outward | Clear entry aperture `~1.15 m` wide — easily clears Meridian's `0.50 m` shoulders and `0.55 m` torso+pack depth. |
| **Approach Alignment** | Three.js `(+0.10, 0, +1.48)` facing `-Z` (`heading = carYaw + π`) | `0.54 m` clearance outside door skin; right hand reaches handle `(+0.53, 0.64, +0.95)` cleanly with a `~15–20°` crouch/reach. |
| **Rig Sufficiency** | **Existing 23-joint rig IS SUFFICIENT** (no skeleton rebuild needed!). | Fixed fingers are acceptable at third-person driving distance (palms cup the steering wheel rim cleanly). |

### Recommended Skeletal Animation Clips (For `scripts/character/motion.py` or Procedural Blend)

| Clip | Target Duration | Purpose & Key Poses |
| --- | ---: | --- |
| `APPROACH_ALIGN` | *(Reuse existing `WALK`)* | `0.25–0.35 s` smooth walk/turn from trigger point to `(+0.10, 0, +1.48)` facing `-Z`. |
| `OPEN_DOOR` | `0.30 s` | Slight torso lean (`18°`), right arm reaches to handle `(+0.53, 0.64, +0.95)`, pulls outward synced with `Door_L` swing `0° → -60°`. |
| `ENTER_CAR` | `0.65 s` | Right leg steps in, hips drop to `Y = 0.38`, torso pivots `90°` to face `-X`, left leg pulls in, `Pack` tucks smoothly. |
| `SEATED_IDLE` | `3.0 s` (loop) | Reclined `20°` seated posture, subtle breathing, both hands resting at 9-and-3 on steering wheel `(-0.24, 0.72, +0.38)`, right foot on accelerator. |
| `STEER_LEFT` / `STEER_RIGHT` | Additive or 1-frame pose poses | Blended smoothly with `steerAngle ∈ [-1, +1]` so hands/arms rotate ±`35°` with `SteeringWheel` mesh! |
| `EXIT_CAR` | `0.60 s` | Reverse of `ENTER_CAR`: `Door_L` swings `-60°`, left leg plants outside, hips rise & pivot to standing outside door, `Pack` restores. |
| `CLOSE_DOOR` | `0.25 s` | Brief left/right hand push synced with `Door_L` closing `-60° → 0°` (or integrated into final `0.25 s` of `ENTER_CAR` / `EXIT_CAR` to keep total loop overhead `≤ 1.1 s`!). |

