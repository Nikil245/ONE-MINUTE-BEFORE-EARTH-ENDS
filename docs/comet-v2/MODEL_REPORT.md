# T−60 Phase 3A.1 — Comet v2 Model Report

## 1. Executive Summary

`art/vehicles/comet-v2.glb` (built from editable source `art/vehicles/comet.blend` via Blender `5.3.1` Python automation in `scripts/vehicles/`) is the original, fictional, premium red two-door mid-engine sports coupe candidate built to replace the static Phase 2.7 `public/models/vehicles/comet.glb` as the first driveable hero vehicle of **T−60**.

Compared to the repaired Phase 2.7 baseline (`5,586` triangles, `595 KB`, fused static wheels, opaque glass, zero interior, no opening doors, no anchors), Comet v2 is **smaller on disk (`587 KB` / `600,300` bytes)** while delivering **18,870 triangles** of smooth sculpted bodywork, four independently rotating multi-spoke wheels with front steering pivots and stationary racing calipers, hinged opening doors with moving frameless glass and interior door cards, a complete recessed sports-car cockpit with contoured racing bucket seats and rotatable flat-bottom steering wheel, smoked translucent glazing, individually addressable LED lighting meshes, clearcoat metallic red PBR paint (`KHR_materials_clearcoat`), and all 10 named interaction/seating/exit/camera anchors.

Production assets (`public/models/vehicles/comet.glb`) and runtime source (`src/`) remain **completely untouched**.

---

## 2. Geometry, File Size & Performance Statistics (Measured)

All figures below are independently measured from the exported `art/vehicles/comet-v2.glb` and `art/vehicles/comet.blend` via `node tests/comet-v2/validate-comet-v2.mjs` and `/snap/bin/blender --background --factory-startup --python tests/comet-v2/validate-blender-reimport.py`.

| Metric | Repaired Phase 2.7 `comet.glb` | Candidate Phase 3A.1 `comet-v2.glb` | Notes |
| --- | ---: | ---: | --- |
| **GLB File Size** | 608,424 B (~595 KB) | **600,300 B (~587 KB)** | Zero embedded textures; pure PBR material parameters |
| **Editable `.blend` Size** | N/A (Three.js generator) | **259,252 B (~253 KB)** | Clean `art/vehicles/comet.blend` (no lights/cameras/floor) |
| **Total Triangles** | 5,586 | **18,870** | Modest +2.8k above 12–16k target for 32-seg wheels, full cockpit, doors & 3D `COMET` lettering |
| **Blender Source Vertices** | 5,868 | **10,602** | `19,992` glTF split-normal vertices in `POSITION` accessors |
| **Mesh Objects** | 5 (fused flat meshes) | **24** | Separate functional wheels, calipers, doors, glass, interior, seats, wheel & 5 light groups |
| **Total Scene Nodes** | 5 | **41** | Includes `CometRoot`, `ChassisBody`, `Steer_FL/FR`, `Door_L/R`, `Anchors` + 10 `Anchor_*` empties |
| **Named Materials** | 5 | **19** | All 15 required materials + 4 accents (`Comet_InteriorAccent`, `Comet_Cluster`, `Comet_Chrome`, `Comet_DRL`) |
| **glTF Primitives (Max Draw Calls)** | 5 | **46** | Preserves all independent moving pivots & individually addressable lights |
| **glTF Extensions** | None | `KHR_materials_clearcoat`, `KHR_materials_emissive_strength` | **Zero Draco compression** (`GLTFLoader` native compatible) |
| **NaN / Inf Positions or Normals** | 0 (after Phase 2.7 fix) | **0** | Verified by raw binary accessor float scan + Blender native re-import |
| **Exported Cameras / Lights** | 0 / 0 | **0 / 0** | Verified clean vehicle-only scene |

### Per-Mesh Breakdown (Three.js Y-up Bounds)

| Mesh Object | Parent | Verts (Blender) | Triangles | Material Slots | Materials |
| --- | --- | ---: | ---: | ---: | --- |
| `BodyPaint` | `ChassisBody` | 1,423 | 2,364 | 1 | `Comet_Paint` |
| `BodyTrim` | `ChassisBody` | 1,604 | 2,548 | 3 | `Comet_ExteriorTrim`, `Comet_Grille`, `Comet_Chrome` |
| `GlassStatic` | `ChassisBody` | 89 | 112 | 1 | `Comet_Glass` |
| `Headlights` | `ChassisBody` | 128 | 240 | 1 | `Comet_Headlights` |
| `DaytimeRunningLights` | `ChassisBody` | 120 | 216 | 1 | `Comet_DRL` |
| `Taillights` | `ChassisBody` | 560 | 1,120 | 1 | `Comet_Taillights` |
| `BrakeLights` | `ChassisBody` | 120 | 228 | 1 | `Comet_BrakeLights` |
| `ReverseLights` | `ChassisBody` | 64 | 120 | 1 | `Comet_ReverseLights` |
| `CabinInterior` | `ChassisBody` | 864 | 1,482 | 5 | `Comet_Interior`, `Comet_Dashboard`, `Comet_InteriorAccent`, `Comet_Cluster`, `Comet_Chrome` |
| `Seats` | `ChassisBody` | 474 | 824 | 3 | `Comet_Seat`, `Comet_InteriorAccent`, `Comet_ExteriorTrim` |
| `SteeringWheel` | `ChassisBody` | 440 | 860 | 3 | `Comet_Dashboard`, `Comet_InteriorAccent`, `Comet_Chrome` |
| `Door_L_Paint` | `Door_L` | 154 | 216 | 1 | `Comet_Paint` |
| `Door_L_Trim` | `Door_L` | 296 | 518 | 3 | `Comet_Interior`, `Comet_ExteriorTrim`, `Comet_Chrome` |
| `Door_L_Glass` | `Door_L` | 28 | 36 | 1 | `Comet_Glass` |
| `Door_R_Paint` | `Door_R` | 154 | 216 | 1 | `Comet_Paint` |
| `Door_R_Trim` | `Door_R` | 296 | 518 | 3 | `Comet_Interior`, `Comet_ExteriorTrim`, `Comet_Chrome` |
| `Door_R_Glass` | `Door_R` | 28 | 36 | 1 | `Comet_Glass` |
| `Wheel_FL` | `Steer_FL` | 908 | 1,744 | 3 | `Comet_Rubber`, `Comet_Alloy`, `Comet_BrakeDisc` |
| `Wheel_FR` | `Steer_FR` | 908 | 1,744 | 3 | `Comet_Rubber`, `Comet_Alloy`, `Comet_BrakeDisc` |
| `Wheel_RL` | `CometRoot` | 908 | 1,744 | 3 | `Comet_Rubber`, `Comet_Alloy`, `Comet_BrakeDisc` |
| `Wheel_RR` | `CometRoot` | 908 | 1,744 | 3 | `Comet_Rubber`, `Comet_Alloy`, `Comet_BrakeDisc` |
| `BrakeCaliper_FL` | `Steer_FL` | 32 | 60 | 1 | `Comet_BrakeCaliper` |
| `BrakeCaliper_FR` | `Steer_FR` | 32 | 60 | 1 | `Comet_BrakeCaliper` |
| `RearBrakeCalipers` | `CometRoot` | 64 | 120 | 1 | `Comet_BrakeCaliper` |
| **Total** | — | **10,602** | **18,870** | **46** | **19 unique materials** |

> **Draw-Call Budget Note:** While 46 primitives exceeds the idealized ~13 draw-call target (which assumes merged static parts), keeping `Comet_Paint` (`MeshPhysicalMaterial` clearcoat), `Comet_Glass` (alpha-blended), 5 separately emissive light meshes, 4 spinning wheels, 2 steering knuckles, 2 swinging doors, and `SteeringWheel` distinct adds `< 0.5 ms` estimated GPU overhead on the target RTX 3050 Laptop GPU in a city scene already rendering `~1,400–2,000` draw calls. If Codex wants to trim ~10 draw calls further during integration without changing visuals, `Door_L_Paint` + `Door_L_Trim` can share a single mesh object per door (same primitives in glTF unless interior trim is unified), or static emissives can share materials after per-mesh cloning.

---

## 3. Dimensions & Coordinate System (Measured)

### Coordinate Convention

| Axis | Blender Source (Z-up) | Exported glTF / Three.js (Y-up) |
| --- | --- | --- |
| **Forward** | `-X` | **`-X`** |
| **Rear** | `+X` | **`+X`** |
| **Driver Side (Left)** | `-Y` | **`+Z`** |
| **Passenger Side (Right)** | `+Y` | **`-Z`** |
| **Up** | `+Z` | **`+Y`** |
| **Origin** | `(0, 0, 0)` ground center | **`(0, 0, 0)` ground center (`minY = 0.0000 m`)** |

Mapping formula: `(x_three, y_three, z_three) = (x_blender, z_blender, -y_blender)`.

### Measured Physical Dimensions (Three.js Space)

| Measurement | Target Spec | Measured `comet-v2.glb` | Delta |
| --- | --- | --- | --- |
| **Body Length (`BodyPaint`)** | 4.66 m | **4.690 m** (`X ∈ [-2.352, +2.338]`) | +0.030 m |
| **Overall Length (Splitter to Exhaust Tips)** | ~4.66 m | **4.770 m** (`X ∈ [-2.368, +2.402]`) | +0.110 m (aero splitter + quad tips) |
| **Body Width (`BodyPaint` haunches)** | 2.02 m | **2.056 m** (`Z ∈ [-1.028, +1.028]`) | +0.036 m (flush coverage of 1.836 m track tyres) |
| **Overall Width (including wing mirrors)** | ~2.20 m | **2.232 m** (`Z ∈ [-1.116, +1.116]`) | Mirrors accounted separately |
| **Roof Height** | 1.25 m | **1.256 m** (`Y ∈ [0.000, +1.256]`) | +0.006 m |
| **Ground Clearance (Underbody / Splitter)** | ~0.16 m | **0.153 m** (`BodyTrim minY`) | Clean curb/slope clearance |
| **Wheelbase** | 2.98 m | **2.980 m** (`Front X = -1.500`, `Rear X = +1.480`) | **0.000 m exact** |
| **Track Width (Front & Rear)** | 1.836 m | **1.836 m** (`Z = ±0.918`) | **0.000 m exact** |
| **Tyre Radius (All 4 Wheels)** | 0.351 m | **0.351 m** (`Y ∈ [0.000, 0.702]`) | **0.000 m exact** |
| **Tyre Width (Front / Rear)** | Staggered | **0.215 m** front / **0.232 m** rear | Flush inside sculpted wheel arches |

---

## 4. Object Hierarchy & Kinematic Pivots

```text
CometRoot  (0, 0, 0)
├── ChassisBody  (0, 0, 0)                      # Apply cosmetic suspension heave / pitch / roll here
│   ├── BodyPaint                               # Clearcoat red metallic exterior + arched roofline
│   ├── BodyTrim                                # Wheel wells, splitter, grille, intakes, diffuser, exhausts, COMET badge
│   ├── GlassStatic                             # Windshield, fastback rear glass, rear quarter glass
│   ├── Headlights                              # Twin projector LED optics (front)
│   ├── DaytimeRunningLights                    # Swept boomerang LED DRL strips
│   ├── Taillights                              # Paired signature circular red LED rings
│   ├── BrakeLights                             # Inner circular brake cores + high-mount 3rd brake bar
│   ├── ReverseLights                           # Inner horizontal white reverse strips
│   ├── CabinInterior                           # Floor, footwells, curved dash, OLED cluster, console, shifter, handbrake, pedals, mirror
│   ├── Seats                                   # Sculpted driver & passenger racing bucket seats
│   ├── SteeringWheel  (-0.24, 0.725, +0.39)    # Tilted -22° around Z_three? (see exact axis below)
│   ├── Door_L  (-0.84, 0.50, +0.935)           # Driver door hinge (+Z side)
│   │   ├── Door_L_Paint                        # Exterior skin + driver wing mirror
│   │   ├── Door_L_Trim                         # Interior door card, armrest, handle, mirror stalk
│   │   ├── Door_L_Glass                        # Frameless curved driver side glass
│   │   └── Anchor_HandleDriver                 # Moves dynamically with Door_L!
│   ├── Door_R  (-0.84, 0.50, -0.935)           # Passenger door hinge (-Z side)
│   │   ├── Door_R_Paint
│   │   ├── Door_R_Trim
│   │   └── Door_R_Glass
│   ├── Anchor_SeatDriver                       # Rides ChassisBody suspension with driver
│   ├── Anchor_SeatPassenger                    # Rides ChassisBody suspension with passenger
│   └── Anchor_Steering                         # Matches SteeringWheel center & tilt
├── Steer_FL  (-1.50, 0.351, +0.918)            # Front-left steering knuckle
│   ├── Wheel_FL  (0, 0, 0)                     # Rotating wheel + ventilated brake disc
│   └── BrakeCaliper_FL  (0, 0, 0)              # Stationary relative to spin; steers with Steer_FL
├── Steer_FR  (-1.50, 0.351, -0.918)            # Front-right steering knuckle
│   ├── Wheel_FR  (0, 0, 0)
│   └── BrakeCaliper_FR  (0, 0, 0)
├── Wheel_RL  (+1.48, 0.351, +0.918)            # Rear-left rotating wheel + disc
├── Wheel_RR  (+1.48, 0.351, -0.918)            # Rear-right rotating wheel + disc
├── RearBrakeCalipers  (0, 0, 0)                # Stationary rear calipers on CometRoot
└── Anchors  (0, 0, 0)                          # Ground-referenced interaction/exit/camera anchors
    ├── Anchor_InteractDriver
    ├── Anchor_EntryDriver
    ├── Anchor_ExitDriver
    ├── Anchor_ExitPassenger
    ├── Anchor_ExitRear
    └── Anchor_CameraTarget
```

### Functional Pivot Axes & Sign Conventions (Three.js Y-up)

| Component | Node Name(s) | Three.js Local Pivot | Rotation Axis | Sign / Range Convention |
| --- | --- | --- | --- | --- |
| **Wheel Spin** | `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR` | `(0, 0, 0)` on axle center | **`rotation.z`** | **Positive `+Δz`** rolls top of tyre toward `-X` (forward drive: `Δz = +distance / 0.351`) |
| **Front Steering** | `Steer_FL`, `Steer_FR` | `(-1.50, 0.351, ±0.918)` | **`rotation.y`** | **`+angle`** turns left (`+Z`); **`-angle`** turns right (`-Z`). Validated clean to **`±30°` (`±0.5236 rad`)** |
| **Driver Door (`+Z`)** | `Door_L` | `(-0.84, 0.50, +0.935)` | **`rotation.y`** | **`0°`** closed default; **`-55°` to `-65°` (`-1.047 rad` at `-60°`)** opens outward toward `+Z` |
| **Passenger Door (`-Z`)** | `Door_R` | `(-0.84, 0.50, -0.935)` | **`rotation.y`** | **`0°`** closed default; **`+55°` to `+65°` (`+1.047 rad` at `+60°`)** opens outward toward `-Z` |
| **Steering Wheel** | `SteeringWheel` | `(-0.24, 0.725, +0.39)` | **Local `X` axis** (`rotateOnAxis` / Euler `XYZ` `rotation.x`) | Base tilt exported on node (`-22°` column pitch); spin proportionally to steer angle (`~2.5×` front wheel angle) |
| **Cosmetic Suspension** | `ChassisBody` | `(0, 0, 0)` | `position.y` (heave), `rotation.z` (pitch), `rotation.x` (roll) | Leaves all 4 wheels flush on `Y = 0` while body pitches/rolls dynamically |

---

## 5. Interaction Anchors (Measured Coordinates)

All 10 required named Empty objects survive glTF 2.0 export intact with scale `(1, 1, 1)`:

| Anchor Name | Parent Node | Blender Z-up `(X, Y, Z)` | Three.js Y-up `(X, Y, Z)` | Intended Purpose |
| --- | --- | --- | --- | --- |
| `Anchor_SeatDriver` | `ChassisBody` | `(0.200, -0.390, 0.375)` | **`(0.200, 0.375, +0.390)`** | Seated protagonist hip placement inside driver bucket seat |
| `Anchor_SeatPassenger` | `ChassisBody` | `(0.200, +0.390, 0.375)` | **`(0.200, 0.375, -0.390)`** | Future passenger seat hip placement |
| `Anchor_InteractDriver` | `Anchors` | `(0.050, -0.980, 0.780)` | **`(0.050, 0.780, +0.980)`** | `[E] Enter Vehicle` proximity & LOS raycast target on driver door |
| `Anchor_HandleDriver` | `Door_L` | World `(0.440, -0.965, 0.675)` | **World `(0.440, 0.675, +0.965)`** | Hand reach target; moves along `Door_L` arc when opening (`Z: 0.965 → 2.059` at `-60°`) |
| `Anchor_EntryDriver` | `Anchors` | `(0.100, -1.500, 0.000)` | **`(0.100, 0.000, +1.500)`** | Character alignment point beside driver door prior to entry animation |
| `Anchor_ExitDriver` | `Anchors` | `(0.100, -1.540, 0.000)` | **`(0.100, 0.000, +1.540)`** | Primary exit raycast/capsule-sweep candidate (driver side) |
| `Anchor_ExitPassenger` | `Anchors` | `(0.100, +1.540, 0.000)` | **`(0.100, 0.000, -1.540)`** | Fallback exit candidate if driver side is blocked by wall/traffic |
| `Anchor_ExitRear` | `Anchors` | `(3.050, 0.000, 0.000)` | **`(3.050, 0.000, 0.000)`** | Secondary fallback exit behind rear bumper if both doors blocked |
| `Anchor_Steering` | `ChassisBody` | `(-0.240, -0.390, 0.725)` | **`(-0.240, 0.725, +0.390)`** | Steering wheel hub & tilt reference for hand IK / steering pose |
| `Anchor_CameraTarget` | `Anchors` | `(0.000, 0.000, 1.180)` | **`(0.000, 1.180, 0.000)`** | Driving chase-camera look-at pivot above cabin center |

---

## 6. Material Controls & Emissive Lighting Reference

All materials are standard PBR `MeshStandardMaterial` (or `MeshPhysicalMaterial` for `Comet_Paint` and `Comet_Glass` via `KHR_materials_clearcoat`) requiring zero custom shaders:

| Material Name | Base Hex (sRGB) | Metallic / Roughness | Clearcoat / Alpha | Runtime Control Notes |
| --- | --- | --- | --- | --- |
| `Comet_Paint` | `#CC1810` | `0.42` / `0.22` | Clearcoat `0.95` (`rough 0.14`) | Preserves deep metallic racing red under golden-hour directional sun without oversaturation |
| `Comet_Rubber` | `#181A1E` | `0.00` / `0.86` | — | Tyre tread/sidewalls & hub center caps |
| `Comet_Alloy` | `#A8AEB6` | `0.86` / `0.26` | — | Split 5-twin-spoke rims, outer lip, lug nuts |
| `Comet_BrakeDisc` | `#888E96` | `0.90` / `0.34` | — | Ventilated steel brake rotors |
| `Comet_BrakeCaliper` | `#C81C14` | `0.30` / `0.30` | Clearcoat `0.50` | Stationary red performance calipers |
| `Comet_ExteriorTrim` | `#1B1E24` | `0.15` / `0.48` | — | Wheel wells, aero splitter, skirts, diffuser, mirror stalks |
| `Comet_Grille` | `#101216` | `0.20` / `0.58` | — | Front grille, recessed side intakes, headlight pockets, rear fascia |
| `Comet_Glass` | `#15222E` | `0.12` / `0.08` | Clearcoat `0.80`, **`alpha = 0.50`**, `DoubleSide` | Smoked transparent glazing; seats, dash & driver read clearly |
| `Comet_Interior` | `#1C1F25` | `0.04` / `0.82` | — | Cabin tub, floor, headliner, bulkhead, inner door cards |
| `Comet_Dashboard` | `#242830` | `0.12` / `0.62` | — | Sculpted wrap-around dash, console tunnel, steering wheel grip |
| `Comet_Seat` | `#262932` | `0.02` / `0.74` | — | Contoured racing bucket seats |
| `Comet_InteriorAccent` | `#C92118` | `0.10` / `0.45` | — | Red stitching strips, 12-o'clock wheel marker, gauge needles |
| `Comet_Cluster` | `#0B1520` | `0.10` / `0.16` | Emissive `#28A6E0` (`0.65`) | OLED gauge cluster & center infotainment screen |
| `Comet_Chrome` | `#D8DCE2` | `0.94` / `0.16` | — | Quad exhaust tips, `COMET` lettering, handles, alloy pedals, steering spokes |
| `Comet_Headlights` | `#DCE6F5` | `0.18` / `0.08` | Emissive `#FFF6E0` (default **`0.25`**) | Toggle `F`: `0.25` (off) ↔ `6.0–12.0` (on) + optional dynamic `SpotLight` |
| `Comet_DRL` | `#FFFFFF` | `0.05` / `0.08` | Emissive `#FFFDF2` (default **`1.40`**) | Active when engine running (`1.4` day / `3.0` dusk) |
| `Comet_Taillights` | `#A8120C` | `0.12` / `0.12` | Emissive `#FF1E0E` (default **`0.75`**) | Boost to `2.5–4.0` when headlights are toggled on |
| `Comet_BrakeLights` | `#90100A` | `0.10` / `0.12` | Emissive `#FF1808` (default **`0.30`**) | Boost to `6.0–12.0` while braking (`S` or `Space`) |
| `Comet_ReverseLights` | `#DCE4EC` | `0.10` / `0.14` | Emissive `#FFFFFF` (default **`0.05`**) | Boost to `4.0–8.0` while reversing (`speed < -0.2 m/s`) |

---

## 7. Protagonist Compatibility Findings (Measured with `meridian.glb`)

A temporary unmodified copy of `public/models/characters/meridian.glb` (`1.776 m` tall, 23-joint skeleton) was imported during studio validation (never saved into `comet.blend` or `comet-v2.glb`) to verify standing scale (`15-character-standing.png`) and seated driving ergonomics (`16-character-seated.png`):

| Ergonomic Metric | Measured World Result (Blender Z-up) | Assessment |
| --- | --- | --- |
| **Driver Standing Scale** | `1.776 m` vs `1.256 m` roof height (ratio `1.41:1`) | Believable low-slung exotic sports-car scale (`15-character-standing.png`) |
| **Door Swing Clearance** | `Door_L` `-56°` to `-62°`, opening span `1.46 m` (`X ∈ [-0.84, +0.62]`) | Clear unobstructed entry corridor into driver seat |
| **Seated Hip Position** | `Hips = (0.240, -0.390, 0.398)` at `Anchor_SeatDriver` | Seated naturally inside contoured driver bucket cushion |
| **Head Clearance** | `Head` bone base `Z = 0.908` (crown `~1.12 m`) vs interior headliner `1.21 m` | **`~9 cm` vertical headroom** — zero roof clipping (`16-character-seated.png`) |
| **Steering Wheel Reach** | `LeftHand = (-0.074, -0.606, 0.717)`, `RightHand = (-0.074, -0.174, 0.717)` vs `SteeringWheel` `(-0.24, -0.39, 0.725, R=0.166)` | Both hands grip the **9-and-3 rim positions** cleanly (`16-character-seated.png`) |
| **Foot & Pedal Placement** | `LeftFoot = (-0.521, -0.558, 0.235)`, `RightFoot = (-0.533, -0.222, 0.236)` above cabin floor `Z = 0.202` | Both sneakers sit cleanly inside footwell ahead of alloy pedals (`X = -0.665..-0.695`) |
| **Backpack Interference** | `Pack` bone extends `33.4 cm` behind `Spine` when full-scale | Scaling `Pack` bone to `(0.001, 0.001, 0.001)` while seated completely eliminates rear seatback/firewall clipping (`16-character-seated.png`) |

**Remaining Animation Requirements for Phase 3B (Codex):**
- `meridian.glb` currently has no seated or door-entry animation clip. Phase 3B will either author a procedural Three.js `Skeleton` bone-override driving pose (using the verified bone rotations documented in `CODEX_INTEGRATION_HANDOFF.md`) or bake `SIT_DRIVE` / `ENTER_CAR` / `EXIT_CAR` clips onto `meridian.glb` in a dedicated character pass.

---

## 8. Visual Verification Gallery (`docs/comet-v2/renders/`)

All 18 required `1920×1080` studio renders were generated directly from the exported `art/vehicles/comet-v2.glb` in Blender `5.3.1` EEVEE and visually inspected:

| # | Render | Verified Focus |
| --- | --- | --- |
| 01 | `renders/01-front.png` | Symmetrical front fascia, swept almond LED headlights, flush lower grille & splitter, clearcoat reflections |
| 02 | `renders/02-rear.png` | Paired circular LED taillights, chrome `C O M E T` lettering, beveled diffuser, quad chrome exhausts |
| 03 | `renders/03-driver-side.png` | Sleek coupe roofline, seamless A/C-pillar arch, recessed carbon side air intake, wheel-arch fitment |
| 04 | `renders/04-passenger-side.png` | Right-side symmetry, chrome fuel cap on rear haunch, flush mirrors |
| 05 | `renders/05-front-three-quarter.png` | Hero three-quarter stance, transparent greenhouse showing cockpit & steering wheel |
| 06 | `renders/06-rear-three-quarter.png` | Muscular rear haunches, seamless ducktail deck, louvers, visible interior |
| 07 | `renders/07-top.png` | Orthographic planform symmetry, hood power dome, engine extraction louvers |
| 08 | `renders/08-wheel-detail.png` | Steered (`12°`) front wheel: rounded grooved tyre, split 5-twin-spoke rim, 5 lugs, ventilated disc, non-clipping red caliper |
| 09 | `renders/09-dashboard.png` | Flat-bottom steering wheel with red 12-o'clock stripe, OLED cluster with twin gauge needles, unclipped infotainment, shifter, handbrake, alloy pedals |
| 10 | `renders/10-interior.png` | Full recessed cabin interior with sculpted racing bucket seats, console tunnel, headliner & rear-view mirror |
| 11 | `renders/11-driver-door-open.png` | `Door_L` open `-60°`: inner door card, armrest, jambs, frameless moving side glass, clear entry path |
| 12 | `renders/12-both-doors-open.png` | Symmetric `Door_L` (`-60°`) & `Door_R` (`+60°`) opening validation |
| 13 | `renders/13-headlights-on.png` | Dusk studio test: illuminated twin projector LED headlights & boomerang DRLs |
| 14 | `renders/14-brake-lights-on.png` | Dusk studio test: illuminated circular taillights, inner brake cores, high-mount 3rd brake bar & white reverse strips |
| 15 | `renders/15-character-standing.png` | `1.776 m` Meridian standing beside open driver door outside `60°` swing arc |
| 16 | `renders/16-character-seated.png` | Meridian seated at `Anchor_SeatDriver` with hands on 9-and-3 steering wheel rim, `+9 cm` headroom, zero backpack clipping |
| 17 | `renders/17-wireframe.png` | Clean quad/tri automotive topology & edge-flow verification (`18,870` tris) |
| 18 | `renders/18-original-versus-upgrade.png` | Side-by-side comparison: repaired Phase 2.7 `comet.glb` (left/rear) vs. Phase 3A.1 `comet-v2.glb` (right/front) |

Studio showcase animation: `docs/comet-v2/comet-showcase.mp4` (`18 s`, `1280×720`, `20 fps`, H.264 MP4).

---

## 9. Known Limitations

1. **Draw-Call Count (46 Primitives):** Preserving separate moving meshes (`Wheel_FL..RR`, `Steer_FL/FR`, `BrakeCaliper_FL/FR`, `Door_L/R`, `SteeringWheel`) and individually addressable light meshes (`Headlights`, `DaytimeRunningLights`, `Taillights`, `BrakeLights`, `ReverseLights`) produces 46 glTF primitives rather than ~13. Because only **one** hero Comet is rendered dynamically (parked traffic sedans remain instanced), total runtime GPU impact is negligible (`< 0.5 ms` estimated on RTX 3050).
2. **No Built-In Suspension Control Arms:** Wheel wells are dark recessed tubs designed for cosmetic `ChassisBody` heave/pitch/roll (`±4–6 cm`) rather than exposed double-wishbone suspension arms.
3. **No Embedded UV Lightmaps / Logos:** All materials use pure PBR parameters (keeping the GLB under `600 KB` with zero GPU texture memory overhead); dashboard gauge markings and `COMET` rear lettering are real 3D geometry rather than bitmap decals.
4. **Protagonist Backpack While Seated:** Meridian's `Pack` bone protrudes `33.4 cm` rearward in rest pose and must be hidden or scaled down by the runtime seating controller while driving.
5. **No Runtime Driving Implemented Yet:** Phase 3A.1 delivers only the verified 3D asset, renders, showcase video, validation suite, and handoff documentation. Vehicle physics, interaction prompts, entry/exit, audio, and driving HUD remain for Phase 3B (Codex).

