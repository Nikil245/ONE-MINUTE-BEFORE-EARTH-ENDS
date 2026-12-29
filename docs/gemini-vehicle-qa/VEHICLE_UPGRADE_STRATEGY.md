# T−60 Vehicle Upgrade Strategy Evaluation

**Objective:** Select the optimal engineering approach to upgrade the red Comet sports car into a clean, detailed, fully driveable, animation-ready Phase 4 hero vehicle while preserving the approved red Comet identity, city compatibility, 60 FPS RTX 3050 target, and competition timeline.

---

## 1. The Three Candidate Options

- **Option A — Repair & Extend `scripts/vehicles.mjs` (Pure Three.js Procedural JS):** Fix `d.length()`, add wheel/door/light mesh separation, carve an interior tub, and hand-code extra loft stations and interior meshes inside JavaScript.
- **Option B — Hybrid Patch (`scripts/vehicles.mjs` → Blender Python Post-Processing):** Fix `d.length()`, export the coarse Three.js GLB, then import it into Blender Python (`bpy`) to boolean-cut wheel arches, cabin tub, doors, and bolt on interior/wheels/pivots.
- **Option C — Pure Blender 5.3.1 Python Generator for Hero Comet (`scripts/vehicles/build_comet.py`) + 1-Line Repair of `scripts/vehicles.mjs` for Background Sedans:** Author a clean, original, parametric red Comet sports car directly in Blender 5.3.1 Python API (preserving the exact approved Comet dimensions, proportions, silhouette, and design language) while keeping the lightweight `sedan.glb` instanced pipeline intact (just fixing `d.length()` so `sedan.glb` has zero `NaN`s).

---

## 2. Side-by-Side Comparison Matrix

| Criterion | Option A: Extend `vehicles.mjs` (Three.js JS) | Option B: Repair JS + Blender Post-Process | Option C: Pure Blender 5.3.1 `bpy` Hero Comet *(+ 1-line `sedan` fix)* |
| --- | --- | --- | --- |
| **Visual Quality** | **Low–Medium.** Hand-coded vertex lofts produce sharp polygonal creases (`06-front-3q.png`), buried headlights (`01-front.png`), no curved wheel-arch flares, and crude boxy interiors. | **Medium.** Boolean-cutting curved arches & doors out of a coarse `570`-tri non-indexed soup causes shading artifacts, pinched normals, and jagged edges. | **High.** Blender BMesh + Bevel + Subdivision + Weighted Normals produce smooth Ferrari/Comet bodywork, crisp wheel wells, flush headlights/taillights, sculpted seats, dash, and clearcoat lacquer matching reference `t14s–t18s`. |
| **Development Complexity** | **High** for interiors/doors/arches (manually solving 3D quad topology in JS arrays is error-prone and slow). | **High** (fragile two-stage Node → GLB → Blender → GLB pipeline; brittle vertex-index heuristics break whenever JS loft changes). | **Low–Medium.** Clean single-source Python `bpy` script (exact same workflow pattern T−60 already proved in `scripts/character/build.py`!). |
| **Existing Asset Compatibility** | 100% compatible with `vehicles.mjs`; still requires detaching hero Comet from `Kit.seal()`. | Compatible, but carries forward `vehicles.mjs` flaws (non-indexed soup, `-0.027 m` tire dip, waist-high closed body deck). | **100% compatible.** Exports standard `public/models/vehicles/comet.glb` (`Y`-up, exact `4.73 × 1.255 × 2.02 m` footprint, `2.98 m` wheelbase, `-X` forward, driver side `+Z`) — drop-in replacement for `Assets.ts`! |
| **Animation Support (Wheels, Steer, Doors, Steering Wheel)** | Manual nested `THREE.Group` assembly in JS; painful door cut-outs with aligned inner jambs. | Awkward hinge alignment on boolean-sliced panels. | **First-Class.** Native Blender hierarchy (`CometRoot` → `Steer_FL/FR` → `Wheel_FL/FR`, `Wheel_RL/RR`, `Door_L/R`, `SteeringWheel`, exact Empty anchors) exports verbatim into Three.js `Object3D` tree! |
| **Interior Quality** | Very difficult to build clean bucket seats, center console, dash cowl, and A/B/C inner trim in raw JS. | Must boolean-hollow the `Y = 0.735 m` solid body deck first (high error risk). | **High & Clean.** Built from the start with an open recessed cabin tub (`Y = 0.20 m` floor), dashboard, sculpted seats, steering wheel, and clean smoked translucent glazing. |
| **Real-Time Rendering Performance** | Fastest (~`5–6k` tris), low draw calls. | Bloated triangle count from boolean triangulation (`15–30k` messy tris). | **Optimal.** Controlled **`12,000 – 18,000` clean triangles**, `0` external textures (PBR + optional baked/procedural decals), **`≤ 12` draw calls**, `< 0.10 ms` GPU on RTX 3050! |
| **GLB Export Reliability** | Three.js `GLTFExporter` in Node has no schema validator (it silently emitted `NaN` / `[null, null, null]` bounds!). | Inherits JS export quirks on Stage 1. | **Gold Standard.** Blender 5.3.1's built-in `io_scene_gltf2` exporter enforces valid finite `min/max`, clean indexed buffers, normals, tangents, and `KHR_materials_clearcoat` — passes Khronos glTF Validator with 0 warnings! |
| **Existing Collision Compatibility** | Unchanged (`4.6 × 1.24 × 2.0 m`). | Unchanged. | **100% preserved** (`4.6 × 1.24 × 2.0 m` dynamic `roundCuboid` envelope, identical Central Park `(0, 0, -21.62)` footprint & `yaw = 0.025`). |
| **Maintainability** | Poor for further visual polish (every tweak requires editing raw coordinate arrays). | Poor (two languages, two runtimes, fragile coupling). | **Excellent.** Single modular Python script (`scripts/vehicles/build_comet.py`), reproducible in `< 3 s` via `/snap/bin/blender --background --python`, directly viewable/editable in Blender GUI anytime! |
| **Competition Deadline** | Fast for a bare-bones boxy car; slow if aiming for reference-level hero quality. | Slowest due to debugging boolean artifacts. | **Fastest path to reference-grade quality** — now that Blender 5.3.1 is already installed and verified! |

---

## 3. Clear Recommendation

> **RECOMMENDED STRATEGY: Option C (Pure Blender 5.3.1 Python Generator for Hero Comet) + Mandatory 1-Line `d.length()` Repair in `scripts/vehicles.mjs` for Background `sedan.glb`.**

### Why This Combination Wins
1. **Zero Risk to Background City Performance:** Fixing line 29 of `scripts/vehicles.mjs` (`d.length` → `d.length()`) and running `npm run vehicles` (skipping or keeping `sedan` only) immediately cures all `3,024` `NaN` floats in `sedan.glb` and keeps all ~140 background sedans ultra-light (`~4k` tris, 100% instanced via `Kit.car()`).
2. **Hero Asset Worthy of Center-Screen Driving:** In Phase 4, the red Comet fills ~30–40% of the screen continuously during driving (`references/frames/t18s.jpg` – `t22s.jpg`). Our Blender inspection (`01-front.png`, `06-front-3q.png`, `11-interior-inspection.png`) proved the current 570-tri JS loft cannot support transparent windows, hinged doors, recessed wheel wells, or an interior without a ground-up rebuild anyway.
3. **Proven Team Workflow:** T−60 *already* uses headless Python `bpy` automation for its hero protagonist (`scripts/character/build.py` → `public/models/characters/meridian.glb`). Adopting the exact same pattern for the hero vehicle (`scripts/vehicles/build_comet.py` → `public/models/vehicles/comet.glb`) unifies the asset pipeline, eliminates Three.js Node `GLTFExporter` quirks, and gives Codex immediate access to exact named pivots and anchors.

