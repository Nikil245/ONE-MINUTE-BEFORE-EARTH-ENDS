# Codex Implementation Handoff — Physics Fixes, Blender Comet Upgrade, Interaction & Driving

**Branch Audited:** `gemini-vehicle-qa` (`45786f3`)  
**Blender Verified on Host:** Blender `5.3.1` (`/snap/bin/blender`, background `bpy` + `BLENDER_EEVEE` headless rendering verified!)  
**Companion Specifications:**
- Physics fix validation: `docs/gemini-vehicle-qa/PHYSICS_VALIDATION.md`
- Comet GLB audit & bug: `docs/gemini-vehicle-qa/VEHICLE_ASSET_AUDIT.md`
- **NEW — Blender 5.3.1 inspection & 12 studio renders:** `docs/gemini-vehicle-qa/BLENDER_INSPECTION.md` & `docs/gemini-vehicle-qa/blender-inspection/`
- **NEW — Vehicle upgrade strategy (Option C):** `docs/gemini-vehicle-qa/VEHICLE_UPGRADE_STRATEGY.md`
- **NEW — Blender 5.3.1 build spec & glTF hierarchy:** `docs/gemini-vehicle-qa/BLENDER_IMPLEMENTATION_PLAN.md`
- Driving physics & camera spec: `docs/gemini-vehicle-qa/DRIVING_ARCHITECTURE.md`
- Entry / exit kinematics: `docs/gemini-vehicle-qa/ENTRY_EXIT_ANALYSIS.md`
- Regression & pending test plan: `docs/gemini-vehicle-qa/VEHICLE_TEST_PLAN.md`
- Performance budget: `docs/gemini-vehicle-qa/PERFORMANCE_BUDGET.md`
- Prior Phase 3 interaction spec: `docs/gemini-qa/PHASE_3_PLAN.md`

---

## 1. Three High-Value Discoveries That Save Major Rework

1. **DO NOT toggle Rapier `disableAutostep()` while airborne (Revised from Phase 2.5):**
   - Isolated Rapier 0.20.0 simulations (`physics-validation-sim.mjs`) proved that vaulting over the `1.345 m` waterfront railings, `1.247 m` facility gates, and `1.135 m` fountain basin is caused by **capsule bottom-hemisphere edge-sliding** (`feet.y + 0.913 + 0.32 = groundY + 1.233 m`), NOT airborne autostep!
   - **Correct minimal fix:** Add 16-bit Rapier `CollisionGroups` (`WORLD`, `PLAYER_BARRIER`, `CAMERA_ONLY`, `PLAYER`, `VEHICLE`) in `src/core/Physics.ts`, place invisible `PLAYER_BARRIER` upper extensions on waterfront railings (`Horizon.ts`), locked facility gates (`Facilities.ts`), and the fountain basin (`Fountain.ts`) so the player is blocked while the camera boom (`WORLD | CAMERA_ONLY`) stays `3.73 m` unobstructed, raise sedan collider height to `1.48 m` (`Kit.ts:289`), and route `Physics.step()` fall recovery (`feet.y < -4`) into `Explorer.reset()`.
2. **CONFIRMED IN BLENDER 5.3.1: BOTH `comet.glb` AND `sedan.glb` FAIL NATIVE BLENDER GLTF IMPORT (`ASSET-08` FAIL):**
   - `scripts/vehicles.mjs:29` (`d.length` instead of `d.length()`) corrupted **both positions AND normals**:
     - `comet.glb`: **`5,616` `NaN` position floats + `2,808` `NaN` normal floats** (`624` corrupt triangles) → `[null, null, null]` accessor bounds → hard `AssertionError` in Blender `io_scene_gltf2`!
     - `sedan.glb`: **`3,024` `NaN` position floats + `1,512` `NaN` normal floats** (`336` corrupt triangles) → hard `AssertionError` in Blender `io_scene_gltf2`!
   - Visual Blender inspection (`01-front.png`, `10-driver-door-closeup.png`, `11-interior-inspection.png`) also revealed: **floating side mirrors** (missing stalks), **headlights buried inside fenders**, **`2.7 cm` tire lip floor-clipping** (`r = 0.378` at `Y = 0.351`), and a **solid red body loft cutting across the cabin at `Y = 0.735 m`** (zero interior footwell!).
3. **RECOMMENDED ASSET PATH — Option C (Blender 5.3.1 Python Hero Comet + 1-Line Fix for `sedan.glb`):**
   - Now that Blender `5.3.1` is verified at `/snap/bin/blender`, **do NOT spend time hacking interiors/doors/wheel-wells into `scripts/vehicles.mjs`**.
   - Instead: (a) Apply the 1-line `d.length()` + `0.351` tire radius fix in `scripts/vehicles.mjs` to repair background `sedan.glb` cleanly, and (b) build a clean, original, parametric red Comet sports car via `scripts/vehicles/build_comet.py` in Blender `5.3.1` following `docs/gemini-vehicle-qa/BLENDER_IMPLEMENTATION_PLAN.md` (`12–16k` tris, `0` textures, `KHR_materials_clearcoat`, exact `4.66 × 1.25 × 2.02 m` dimensions, `-X` forward, `2.98 m` wheelbase, recessed cabin interior, translucent glass, split `Headlights`/`Taillights`, `Steer_FL/FR` + 4 `Wheel_*` pivots, `Door_L` hinge, and embedded `Anchor_*` empties!).

---

## 2. Prioritized Implementation Order for Codex

| Stage | Scope | Est. Complexity | Key Files |
| ---: | --- | --- | --- |
| **Stage 1** | **Physics & World Bug Fixes (`BUG-001` – `BUG-007`)** — Add `CollisionGroups`, `PLAYER_BARRIER` extensions (waterfront, gates, fountain), `Physics.step()` fall-reset return, sedan `1.48 m` collider, South Park exit parking exclusion, porch column colliders, lower park grass `0.195 → 0.165`. | **Low** (~100 LOC) | `src/core/Physics.ts`, `Explorer.ts`, `Horizon.ts`, `Facilities.ts`, `Fountain.ts`, `Roads.ts`, `Kit.ts`, `Architecture.ts`, `Park.ts` |
| **Stage 2A** | **Repair Background `sedan.glb`** — Fix `d.length()` on line 29 (and `0.351` outer wheel radius on line 168) of `scripts/vehicles.mjs` so `sedan.glb` has zero `NaN`s and passes glTF 2.0 validation. | **Trivial** (~3 LOC) | `scripts/vehicles.mjs`, `public/models/vehicles/sedan.glb` |
| **Stage 2B** | **Build Upgraded Hero `comet.glb` via Blender 5.3.1 (`Option C`)** — Author `scripts/vehicles/build_comet.py` per `BLENDER_IMPLEMENTATION_PLAN.md` (`export_yup=True`, `export_draco_mesh_compression_enable=False`!), export `public/models/vehicles/comet.glb`, verify Blender round-trip import + `asset-audit.mjs` (`ASSET-01..05, 08` PASS). | **Medium** (~350–450 LOC Python `bpy`) | `scripts/vehicles/build_comet.py`, `public/models/vehicles/comet.glb` |
| **Stage 3** | **Phase 3 Interaction System** — Implement `Interactable`, `InteractionSystem`, and `Prompt` (`[E] Enter Vehicle` reading `Anchor_InteractDriver` on the Comet), gating `KeyE` strictly to `walk` mode (preserving `F2` free-cam `KeyE` ascend!). | **Low–Medium** (~220 LOC) | `src/interaction/Interactable.ts`, `InteractionSystem.ts`, `src/ui/Prompt.ts`, `Explorer.ts`, `main.ts`, `index.html`, `style.css` |
| **Stage 4** | **Driveable Comet (`Custom Arcade Dynamic RigidBody`) + Entry/Exit + Driving Camera + Audio/HUD** — Detach hero Comet from `Kit.seal()` (sole `sport = true` call at `Roads.ts:148`), build `src/vehicle/Vehicle.ts` (CCD dynamic body, `gravityScale = 9.81 / 17.5`, pitch/roll locked, `roundCuboid` lifted `0.16 m`, 4-corner ground rays, cosmetic suspension springs on `ChassisBody`, `24 m/s` cap, handbrake drift, wheel spin/steer, `Door_L` swing, safe 5-candidate exit sweep using `Anchor_EntryDriver` / `Anchor_Exit*`, `Pack` bone scale `0.0001` when seated, procedural Web Audio engine/horn, km/h speedometer, chase camera `4.9–5.4 m` boom / `60–68°` FOV). | **Medium–High** (~450–600 LOC) | `src/vehicle/Vehicle.ts`, `src/vehicle/VehicleAudio.ts` (or `Ambience.ts`), `src/core/Explorer.ts`, `src/core/Physics.ts`, `src/player/Animation.ts`, `src/main.ts` |

---

## 3. Critical Engineering Gotchas to Respect

1. **No Draco Compression on Export:** `src/core/Assets.ts` uses bare `GLTFLoader` with no `DRACOLoader` — always export `comet.glb` with `export_draco_mesh_compression_enable=False` and `export_yup=True`.
2. **Shared World Gravity is `-17.5 m/s²` (`src/config.ts:13`):** Always apply `.setGravityScale(9.81 / 17.5)` (`≈ 0.56`) on the vehicle's Rapier dynamic rigid body!
3. **Comet Local Forward Axis is `-X` (Driver Side is `+Z` in Three.js / `-Y` in Blender):** Wheel spin rotates around Three.js local `Z`; front steering rotates around Three.js local `Y`; `Door_L` hinge opens around Three.js local `Y` (`0 → -60°`).
4. **Backpack (`Pack`) Clipping When Seated:** `Pack` protrudes `33.4 cm` behind spine (`Z = -0.334`). Scale `Pack` bone to `0.0001` during seated driving and restore `(1, 1, 1)` on exit/reset.
5. **Do NOT Rebuild 4096² City Shadows Every Frame While Driving:** Use a child contact-shadow quad under `CometRoot` (plus optional reuse of the existing `512²` dynamic depth pass) and keep `gl.shadowMap.needsUpdate` tied to the `17 m` cell anchor.
6. **Single Non-Shadow-Casting Headlight Beam:** If `F` adds road illumination beyond `Comet_Headlight` emissive glow, use **one non-shadow-casting `SpotLight`** or projected decal—never a shadow-casting light.
7. **Atomic 15-Field `Vehicle.reset()` (Time-Loop Ready):** Reset position `(0, 0.68, -21.62)`, yaw `0.025`, linear/angular vel `0`, wheel spin `0`, steer `0`, suspension springs `0`, engine audio gain `0` + stop horn, headlights off, brake lights off, `Door_L` closed (`0`), detach player to `hero.actor` + restore `Pack`, re-enable player capsule, restore walk camera (`3.73 m, 56°`), and abort/clear all input state & speedometer HUD.
8. **Rapier 0.20.0 API Note:** If experimenting with `world.createVehicleController()` despite recommending Custom Arcade Dynamic, note `vc.setIndexForwardAxis = 0` is a **JS setter property**, not a callable function!

---

## 4. Verification Checklist for Codex After Implementation

```sh
# 1. Strict TypeScript & production build
npm run typecheck && npm run build

# 2. Existing Phase 1 & Phase 2 suites (dev + preview)
npm run test:browser
PREVIEW=1 T60_URL=http://127.0.0.1:4173/ npm run test:browser
npm run test:player

# 3. Phase 2.5 QA regression suite (should reach 40/40 PASS after Stage 1!)
WITH_PREVIEW=1 node tests/gemini-qa/run-all.mjs

# 4. Vehicle QA suite (ASSET-01..05, 08 turn PASS after Stage 2; activate PENDING INT/ENT/DRV/EXT/RST tests in live-vehicle-prechecks.mjs after Stages 3-4!)
node tests/gemini-vehicle-qa/run-all.mjs
```
