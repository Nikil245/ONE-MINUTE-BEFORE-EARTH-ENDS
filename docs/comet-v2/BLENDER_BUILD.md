# T−60 Phase 3A.1 — Comet v2 Reproducible Blender Build Pipeline

This document describes the clean, deterministic Blender `5.3.1` Python asset pipeline that builds `art/vehicles/comet.blend` and `art/vehicles/comet-v2.glb` from scratch without manual GUI editing.

---

## 1. Environment Verified

- **OS:** Linux (Zorin OS)
- **Blender Executable:** `/snap/bin/blender`
- **Blender Version:** `5.3.1` (hash `6dba84d904e6`)
- **Render Engine:** `BLENDER_EEVEE` (headless background mode verified)
- **Video Encoder:** `/usr/bin/ffmpeg` (`6.1.1`)
- **Node.js / Three.js:** Existing project dependencies (`three` `GLTFLoader`, zero new packages installed)

---

## 2. Pipeline File Structure (`scripts/vehicles/`)

| File | Responsibility |
| --- | --- |
| `scripts/vehicles/build_comet.py` | Entry point: resets Blender to empty factory state, configures metric units (`1.0 m`), invokes all builders, checks `0` NaN/Inf vertices, saves `art/vehicles/comet.blend`, exports `art/vehicles/comet-v2.glb` (Y-up, no Draco, no lights/cameras/animations), removes `.blend1` backup, and prints JSON `COMET_V2_BUILD_STATS`. |
| `scripts/vehicles/comet_materials.py` | Creates all 19 glTF 2.0 / Three.js-compatible Principled BSDF materials (`Comet_Paint` with clearcoat, smoked `Comet_Glass`, interiors, metals, and 5 individually addressable emissive light materials). Uses pure PBR parameters with Blender 5.x non-deprecated node APIs. |
| `scripts/vehicles/comet_body.py` | Parametric Catmull-Rom longitudinal automotive hull (`w_max`, `z_belt`, `z_center_deck`, `z_bot`, `z_roof`, `w_roof`, `hood_surface_z`), continuous A-pillar/roof/C-pillar rails, open door apertures & jambs, sealed wheel-well tubs, conformal grille & splitter, recessed side intakes, rear diffuser, quad exhausts, 3D chrome `C O M E T` lettering, static glass, 5 light groups, and hinged `Door_L` / `Door_R` assemblies with moving glass & wing mirrors. |
| `scripts/vehicles/comet_wheels.py` | Builds `Steer_FL`/`Steer_FR` steering empties, 4 independent 32-segment rotating `Wheel_*` meshes (`R = 0.351 m`, exact `Z = 0.000` ground flush, split 5-twin-spoke rims, 5 lugs, recessed ventilated brake discs), stationary front `BrakeCaliper_FL`/`FR` on steering knuckles, and combined stationary `RearBrakeCalipers` on `CometRoot`. |
| `scripts/vehicles/comet_interior.py` | Builds recessed cabin floor & footwells, tapered trapezoidal rear bulkhead, flowing center console with gear selector & handbrake, curved wrap-around dashboard with hooded OLED instrument cluster & twin dial rings/needles, infotainment bezel, alloy pedals, headliner, rear-view mirror, contoured multi-station racing bucket `Seats`, and separate rotatable flat-bottom `SteeringWheel`. |
| `scripts/vehicles/comet_anchors.py` | Places all 10 required named Empty anchors (`Anchor_SeatDriver`, `Anchor_SeatPassenger`, `Anchor_InteractDriver`, `Anchor_HandleDriver` parented to `Door_L`, `Anchor_EntryDriver`, `Anchor_ExitDriver`, `Anchor_ExitPassenger`, `Anchor_ExitRear`, `Anchor_Steering`, `Anchor_CameraTarget`). |
| `scripts/vehicles/render_comet_v2.py` | Studio rendering & showcase pipeline. Always imports the **actual exported `art/vehicles/comet-v2.glb`** into a clean studio cyclorama (guaranteeing visual parity with the exported binary). Supports fast preview mode (`PREVIEW=1`), full 18-view `1920×1080` stills, and `18 s` FFmpeg showcase MP4 (`SHOWCASE=1`). |

---

## 3. Exact Regeneration & Validation Commands

Run all commands from the repository root (`/home/nikil/Documents/Projetcs/T-60`):

### Rebuild `art/vehicles/comet.blend` and `art/vehicles/comet-v2.glb`
```bash
/snap/bin/blender --background --factory-startup --python scripts/vehicles/build_comet.py
```

### Run Independent Candidate Validation Tests (`39/39` Checks)
```bash
# 1. Binary glTF accessor scan + Three.js GLTFLoader & kinematic pivot tests (29 checks)
node tests/comet-v2/validate-comet-v2.mjs

# 2. Blender 5.3.1 native GLB re-import, ±30° steering / ±60° door clearance & .blend parity (10 checks)
/snap/bin/blender --background --factory-startup --python tests/comet-v2/validate-blender-reimport.py
```

### Render Fast Preview Pass (`960×540`, 11 key angles, ~25 s)
```bash
PREVIEW=1 /snap/bin/blender --background --factory-startup --python scripts/vehicles/render_comet_v2.py
```

### Render All 18 Full-HD (`1920×1080`) Studio Stills (~1m 40s)
```bash
/snap/bin/blender --background --factory-startup --python scripts/vehicles/render_comet_v2.py
```

### Render 18-Second Studio Showcase MP4 (`1280×720`, 20 fps, H.264)
```bash
SHOWCASE=1 /snap/bin/blender --background --factory-startup --python scripts/vehicles/render_comet_v2.py
```
> Temporary showcase PNG frames are written inside Python's `tempfile.TemporaryDirectory(prefix="t60-showcase-")` (`/tmp`) and automatically deleted after FFmpeg encodes `docs/comet-v2/comet-showcase.mp4`.

---

## 4. Export Guarantees Enforced by `build_comet.py`

- **Binary format:** `GLB` (`export_format="GLB"`)
- **Coordinate conversion:** `export_yup=True` (converts Blender Z-up cleanly into Three.js Y-up with zero root rotation)
- **Modifiers & transforms:** `export_apply=True`, `export_normals=True`, `export_tangents=False`, all scales `(1, 1, 1)`
- **Draco disabled:** `export_draco_mesh_compression_enable=False` (mandatory for bare `GLTFLoader` in `src/core/Assets.ts`)
- **Zero studio artifacts:** `export_cameras=False`, `export_lights=False`, `export_animations=False`; no floor plane, no studio lights, and no protagonist mesh exist in `comet.blend` or `comet-v2.glb`
- **Default door state:** Both `Door_L` and `Door_R` exported closed (`0°`)
- **Production isolation:** Writes **only** to `art/vehicles/comet.blend` and `art/vehicles/comet-v2.glb`; never touches `public/models/vehicles/comet.glb`.

