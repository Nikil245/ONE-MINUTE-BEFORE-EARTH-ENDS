# T−60 Blender 5.3.1 Implementation Specification — Driveable Red Comet

**Target Tool:** `/snap/bin/blender` (`5.3.1`, background Python `bpy` script `scripts/vehicles/build_comet.py`)  
**Target Output:** `public/models/vehicles/comet.glb` (drop-in replacement preserving the original red Comet identity, dimensions, and coordinate conventions)  
**Runtime Engine:** Three.js `0.180.0` (`GLTFLoader`), Rapier `0.20.0` (`@dimforge/rapier3d-compat`), RTX 3050 Laptop (60 FPS `High` target)

---

## 1. Visual Identity & Exact Dimensions to Preserve

The upgraded Comet MUST read unmistakably as the same glossy red mid-engine sports coupe already parked north of Central Park (`docs/screenshots/phase-2/09-comet.jpg`, `references/frames/t14s.jpg` – `t22s.jpg`):

| Specification | Exact Target Value (Three.js Y-up) | Blender Z-up Equivalent |
| --- | --- | --- |
| **Forward Direction** | **`-X`** (Nose at `X ≈ -2.32`, Tail at `X ≈ +2.31`) | **`-X`** *(Preserve `-X` so `Roads.ts` `yaw = 0.025` & driver side `+Z` stay 100% unchanged!)* |
| **Origin / Root Pivot** | `(0, 0, 0)` at ground plane `Y = 0`, centered between axles & left/right | `(0, 0, 0)` at `Z = 0` |
| **Length × Height × Width** | **`4.66 m` × `1.25 m` × `2.02 m`** body (`2.20 m` across mirrors) | `X ∈ [-2.33, +2.33]`, `Z ∈ [0.00, 1.25]`, `Y ∈ [-1.10, +1.10]` |
| **Wheelbase** | **`2.98 m`** (Front axle `X = -1.50`, Rear axle `X = +1.48`) | `X = -1.50`, `X = +1.48` |
| **Track Width (Tire Center)** | **`1.84 m`** (`Z = ±0.92`) | `Y = ∓0.92` |
| **Wheel / Tire Radius** | **`0.351 m`** exact outer radius (hub at `Y = 0.351`, **flush at `Y = 0.000`** — zero floor sink!) | Hub at `Z = 0.351`, bottom at `Z = 0.000` |
| **Ground Clearance (Body)** | `Y ≥ 0.165 m` (matches `0.15 m` sidewalk curb clearance) | `Z ≥ 0.165 m` |
| **Signature Visual Cues** | Glossy Ferrari-red clearcoat (`#f32212`), low wedge nose, sculpted flush headlights, dark black side air intakes ahead of rear wheels, low teardrop cabin with smoked tinted glass, subtle rear lip spoiler, dark rear fascia with **paired circular red taillights**, dual chrome exhausts, vertical rear diffuser fins, 10-spoke silver alloy wheels with visible dark brake disc + red caliper behind spokes. | Same |

---

## 2. Recommended Scene Hierarchy & Object Naming Conventions

Export a clean, strictly named hierarchy (PascalCase/snake-tagged, zero spaces, zero unnamed default `Cube.001` nodes) so Three.js binds every animated part via `root.getObjectByName(...)` in `O(1)` at load time:

```text
CometRoot                        (Empty at 0, 0, 0 — synced to Rapier dynamic body)
├── ChassisBody                  (Empty at 0, 0, 0 — receives cosmetic suspension pitch/roll/heave!)
│   ├── BodyPaint                (Mesh: outer red clearcoat body + roof + mirrors + spoiler + door jambs; EXCLUDES doors!)
│   ├── BodyTrim                 (Mesh: grille, front splitter, side intakes, rear fascia, diffuser, exhausts, A/B/C pillars, emblems, plates)
│   ├── CabinInterior            (Mesh: recessed floor pan Y=0.20, dashboard, center console, 2 sculpted sports seats, rear firewall)
│   ├── GlassStatic              (Mesh: windshield, rear window, quarter glass — translucent dark smoked tint)
│   ├── Headlights               (Mesh: front headlight lenses — dedicated emissive material for F toggle)
│   ├── Taillights               (Mesh: paired rear circular taillight rings — dedicated emissive material for brake glow)
│   ├── ReverseLights            (Mesh, optional: small inner rear white lenses for S reverse cue)
│   ├── SteeringWheel            (Mesh, pivot at Three.js (-0.24, 0.72, +0.38) tilted 22° — rotates around local axis with steering!)
│   ├── Door_L                   (Empty, HINGE PIVOT at Three.js (-0.87, 0.50, +0.94) — rotates Y: 0° -> -60° outward!)
│   │   ├── Door_L_Paint         (Mesh: outer driver door skin + side mirror if door-mounted)
│   │   ├── Door_L_Trim          (Mesh: chrome door handle + interior door card + armrest)
│   │   └── Door_L_Glass         (Mesh: frameless driver side window)
│   └── Door_R                   (Empty, HINGE PIVOT at Three.js (-0.87, 0.50, -0.94) — rotates Y: 0° -> +60° outward!)
│       ├── Door_R_Paint
│       ├── Door_R_Trim
│       └── Door_R_Glass
├── Steer_FL                     (Empty, PIVOT at Three.js (-1.50, 0.351, +0.92) — rotates around Y for steering ±30°!)
│   └── Wheel_FL                 (Mesh, PIVOT at local (0,0,0) — rotates around Z for spin! Merged tire + 10-spoke rim + hub)
├── Steer_FR                     (Empty, PIVOT at Three.js (-1.50, 0.351, -0.92) — rotates around Y for steering ±30°!)
│   └── Wheel_FR                 (Mesh, PIVOT at local (0,0,0) — rotates around Z for spin!)
├── Wheel_RL                     (Mesh, PIVOT at Three.js (+1.48, 0.351, +0.92) — rotates around Z for spin!)
├── Wheel_RR                     (Mesh, PIVOT at Three.js (+1.48, 0.351, -0.92) — rotates around Z for spin!)
└── Anchors                      (Empty container of Empty nodes — zero geometry, exact runtime coordinates!)
    ├── Anchor_SeatDriver        (Empty at Three.js (+0.18, 0.38, +0.40), facing -X — seated Hips target)
    ├── Anchor_InteractDriver    (Empty at Three.js (+0.02, 0.85, +0.98) — Phase 3 [E] prompt & LOS target)
    ├── Anchor_HandleDriver      (Empty at Three.js (+0.48, 0.68, +0.96) — right-hand reach target)
    ├── Anchor_EntryDriver       (Empty at Three.js (+0.10, 0.00, +1.48) — character approach/exit stand point)
    ├── Anchor_ExitPassenger     (Empty at Three.js (+0.10, 0.00, -1.48) — fallback exit #2)
    ├── Anchor_ExitRear          (Empty at Three.js (+3.05, 0.00, 0.00)  — fallback exit #4)
    ├── Anchor_Headlight_L       (Empty at Three.js (-2.26, 0.62, +0.70) — optional headlight cone origin)
    └── Anchor_Headlight_R       (Empty at Three.js (-2.26, 0.62, -0.70) — optional headlight cone origin)
```

> **Why Embed `Anchor_*` Empties Directly in `comet.glb`?** Three.js reads `seatAnchor.getWorldPosition(out)` directly from the live scene graph—eliminating hardcoded magic numbers in TypeScript and keeping seat, handle, door, and exit coordinates 100% locked to the mesh even if geometry is refined later!

---

## 3. Pivot & Local Transform Rules (Mandatory for Clean Three.js Animation)

1. **Apply All Scales Before Export:** Every object must have `scale = (1, 1, 1)` (apply `bpy.ops.object.transform_apply(scale=True)` on geometry; never use negative scales for mirroring — flip normals cleanly via `bmesh.ops.recalc_face_normals`!).
2. **Wheel Pivots (`Wheel_FL/FR/RL/RR`):**
   - Geometry centered at `(0, 0, 0)` in each wheel's local space; outer tire tread radius strictly `0.351 m`.
   - Spin axis in Three.js Y-up is **local `Z`** (because forward is `-X`): `wheel.rotation.z += (forwardSpeed / 0.351) * dt`.
   - Merge tire sidewall + tread + alloy spokes + lug hub into **1 vertex-colored mesh per wheel** (`4` draw calls total instead of `8–12`). Keep brake rotors/calipers on `Steer_FL/FR` (or `ChassisBody`) if desired so calipers stay upright while wheels spin!
3. **Front Steering Pivots (`Steer_FL`, `Steer_FR`):**
   - Placed at exact wheel centers `(-1.50, 0.351, ±0.92)`. Steering rotates `Steer_FL.rotation.y` and `Steer_FR.rotation.y` in `[-0.52, +0.52]` rad (`±30°`).
4. **Door Pivots (`Door_L`, `Door_R`):**
   - Placed at front hinge seam `(-0.87, 0.50, ±0.94)`.
   - `Door_L.rotation.y` rotates from `0` (closed) to **`-1.05 rad` (`-60°`, swinging outward toward `+Z` / `-X` clearance)**; verify zero fender-leading-edge clipping at `-60°` by recessing the front door edge `1.5 cm` inward around the hinge!
5. **Suspension Nesting (`ChassisBody`):**
   - Parenting all body/door/interior/light meshes under `ChassisBody` while keeping `Steer_FL/FR` and `Wheel_RL/RR` directly under `CometRoot` means tilting `ChassisBody` (`pitch`/`roll`/`heave`) animates realistic body squat, brake dive, and cornering roll **while all 4 tires remain planted flush on the asphalt!**

---

## 4. Material Configuration & Three.js Compatibility

Use **Principled BSDF** materials only (no custom Blender-only procedural shader graphs that fail glTF export). Zero external image textures required — keep VRAM overhead at **0 bytes**!

| Material Name | Base Color (sRGB) | Metallic | Roughness | Extra glTF PBR Properties | Runtime Dynamic Control |
| --- | --- | ---: | ---: | --- | --- |
| `Comet_Paint` | `#f32212` (baked right in GLB!) | `0.35` | `0.14` | **Clearcoat `1.0`**, Clearcoat Roughness `0.07` (`KHR_materials_clearcoat`, natively supported by Three.js 0.180 `MeshPhysicalMaterial`!) | Static glossy red lacquer |
| `Comet_Trim` | Vertex-colored (`COLOR_0`: matte carbon `#181c22`, chrome `#cfd2d6`, rubber `#202226`) | `0.25` | `0.45` | `doubleSided = false` (manifold!) | Static |
| `Comet_Wheel` | Vertex-colored (`COLOR_0`: rubber `#1e2024`, silver alloy `#c8ccd0`, dark inner barrel `#14161a`) | `0.45` | `0.32` | Single material per wheel = 1 draw call per wheel | Rotates with wheel |
| `Comet_Interior` | Vertex-colored (`COLOR_0`: charcoal `#1b1f25`, stitched dark leather `#25282e`, dash gauge accents `#3b4652`) | `0.05` | `0.78` | Matte low-glare cabin | Static |
| `Comet_Glass` | `#121c26` | `0.10` | `0.06` | `alphaMode = BLEND`, **Alpha `0.55`**, `doubleSided = false` (or thin shell); allows subtle silhouette of interior & seated protagonist without harsh interior noise! | Static |
| `Comet_Headlight` | `#fff7e0` | `0.10` | `0.08` | Emissive `#fff2cc`, default `emissiveStrength = 0.0` (off) | `F` toggles `emissiveIntensity: 0.0 ↔ 4.0` (triggers bloom!) |
| `Comet_Taillight` | `#ff2610` | `0.10` | `0.10` | Emissive `#ff220c`, default `emissiveStrength = 0.4` (parked) | Driving `0.9`, Braking/Handbrake **`4.2`** (bloom glow!) |

---

## 5. Budgets & Geometry Optimization

| Budget Category | Hard Limit | Recommended Target | Rationale |
| --- | ---: | ---: | --- |
| **Total Triangles** | `≤ 22,000` | **`12,000 – 16,000`** | ~`1%` of High scene (`1.24M` tris); `< 0.08 ms` GPU on RTX 3050. Breakdown: BodyPaint `~4,500`, BodyTrim `~2,500`, CabinInterior `~1,800`, Doors `~1,600`, Glass `~400`, Lights `~500`, 4 Wheels `~3,600` (`900`/wheel). |
| **External Textures** | `≤ 2` | **`0`** (pure PBR + `COLOR_0`) | Zero texture decode time, zero VRAM growth, ultra-small GLB (`< 500 KiB`). |
| **Draw Calls (Hero Comet)** | `≤ 15` | **`11 – 13`** (including moving contact shadow) | BodyPaint (1) + BodyTrim (1) + Interior (1) + Glass (1) + Headlights (1) + Taillights (1) + SteeringWheel (1) + 4 Wheels (4) + Door_L (1–2, merged by material or 2 calls) + ContactShadow (1). *(Door_R can merge into ChassisBody if passenger door never opens, saving 2–3 calls!)* |
| **File Size** | `≤ 1.5 MiB` | **`~300 – 650 KiB`** | Fast local load (current broken GLB is `608 KiB`). |
| **Normals & Topology** | Strictly manifold where possible | Smooth shading with **Auto-Smooth / Weighted Normals** (`35°` sharp split or `Edge Split` / custom split normals exported in glTF) | Eliminates faceted low-poly shading without bloating triangle counts! |

---

## 6. Blender 5.3.1 GLB Export Requirements

Exact `bpy.ops.export_scene.gltf(...)` parameters for Three.js `0.180.0` compatibility:

```python
bpy.ops.export_scene.gltf(
    filepath=str(output_path),
    export_format="GLB",
    use_selection=False,
    export_yup=True,                   # Converts Blender Z-up -> glTF/Three.js Y-up
    export_apply=True,                 # Applies modifiers (Bevel/Subsurf/Mirror) cleanly
    export_normals=True,               # Exports split/weighted vertex normals
    export_tangents=False,             # Not needed without normal maps
    export_attributes=True,            # Exports COLOR_0 vertex color attributes
    export_materials="EXPORT",
    export_colors=True,
    export_extras=False,
    export_cameras=False,
    export_lights=False,
    export_draco_mesh_compression_enable=False,  # Keep raw binary (GLTFLoader has no DRACOLoader configured!)
)
```

> **CRITICAL:** Keep `export_draco_mesh_compression_enable=False`! `src/core/Assets.ts` uses bare `GLTFLoader` with **no** `DRACOLoader` attached—enabling Draco would break asset loading at runtime!

---

## 7. Mandatory Post-Export Validation Procedures

Every time Codex builds or updates `public/models/vehicles/comet.glb`, run **all four** validation gates:

1. **Blender Round-Trip Import Check:** Re-import `public/models/vehicles/comet.glb` into an empty Blender 5.3.1 scene via `bpy.ops.import_scene.gltf()` and assert `{'FINISHED'}` with `0` exceptions.
2. **Binary Asset Audit (`tests/gemini-vehicle-qa/asset-audit.mjs`):** Verify:
   - `ASSET-08` **PASS**: `0` `NaN`/`Inf` position or normal floats; valid numeric `min`/`max` on every accessor.
   - `ASSET-01` **PASS**: Exact dimensions (`L ≈ 4.66–4.75 m`, `H ≈ 1.24–1.28 m`, `W ≈ 2.02–2.24 m`, `minY >= -0.002 m` flush on ground!).
   - `ASSET-02`, `ASSET-03`, `ASSET-04`, `ASSET-05` **PASS**: All 4 wheels, hinged door(s), split headlights/taillights, interior & translucent glass present.
3. **Visual Studio Render Verification:** Re-run headless Blender inspection renders (front, rear, sides, 3Q, wheel close-up, door open `-60°`, interior cutaway, and `meridian.glb` seated & standing scale check) and inspect images before integrating in-game.
4. **Live Browser Parity:** Run `npm run typecheck && npm run build`, `npm run test:browser`, `npm run test:player`, and verify zero WebGL console warnings or `computeBoundingSphere()` errors in Chrome.

