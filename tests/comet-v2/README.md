# Comet v2 Candidate Asset Validation Suite

Independent, non-destructive validation tests for the Phase 3A.1 hero vehicle candidate (`art/vehicles/comet-v2.glb` and `art/vehicles/comet.blend`). These tests do **not** modify any production runtime source files, assets, or Phase 2.7 tests.

## Commands

### 1. Binary GLB + Three.js `GLTFLoader` Validation
Verifies binary glTF 2.0 integrity (zero NaN/Inf positions & normals, exact accessor bounds, zero Draco compression, `KHR_materials_clearcoat`), Three.js `GLTFLoader` parsing, Y-up dimensions & ground alignment, all 19 functional nodes, all 10 `Anchor_*` empties, all 15+ named PBR materials, and kinematic pivot rotations (wheel spin, `±30°` front steering, `-60°` driver door swing):

```bash
node tests/comet-v2/validate-comet-v2.mjs
```

### 2. Blender 5.3.1 Native Re-Import & Clearance Validation
Re-imports `art/vehicles/comet-v2.glb` in a clean factory Blender session, checks `±30°` wheel-arch clearance and `±60°` door opening clearance, and verifies `art/vehicles/comet.blend` matches the exported GLB identically:

```bash
/snap/bin/blender --background --factory-startup --python tests/comet-v2/validate-blender-reimport.py
```

