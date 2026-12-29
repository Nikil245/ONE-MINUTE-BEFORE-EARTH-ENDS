# Codex Implementation Handoff — Physics Fixes, Interaction & Driveable Comet

**Branch Audited:** `gemini-vehicle-qa` (`9557156`)  
**Companion Specifications:**
- Physics fix validation: `docs/gemini-vehicle-qa/PHYSICS_VALIDATION.md`
- Comet GLB audit & bug: `docs/gemini-vehicle-qa/VEHICLE_ASSET_AUDIT.md`
- Driving physics & camera spec: `docs/gemini-vehicle-qa/DRIVING_ARCHITECTURE.md`
- Entry / exit kinematics: `docs/gemini-vehicle-qa/ENTRY_EXIT_ANALYSIS.md`
- Regression & pending test plan: `docs/gemini-vehicle-qa/VEHICLE_TEST_PLAN.md`
- Performance budget: `docs/gemini-vehicle-qa/PERFORMANCE_BUDGET.md`
- Prior Phase 3 interaction spec: `docs/gemini-qa/PHASE_3_PLAN.md`

---

## 1. Two High-Value Discoveries That Save Rework

1. **DO NOT toggle Rapier `disableAutostep()` while airborne (Revised from Phase 2.5):**
   - Isolated Rapier 0.20.0 simulations (`physics-validation-sim.mjs`) proved that vaulting over the `1.345 m` waterfront railings, `1.247 m` facility gates, and `1.135 m` fountain basin is caused by **capsule bottom-hemisphere edge-sliding** (`feet.y + 0.913 + 0.32 = groundY + 1.233 m`), NOT airborne autostep!
   - **Correct minimal fix:** Add 16-bit Rapier `CollisionGroups` (`WORLD`, `PLAYER_BARRIER`, `CAMERA_ONLY`, `PLAYER`, `VEHICLE`) in `src/core/Physics.ts`, place invisible `PLAYER_BARRIER` upper extensions on waterfront railings (`Horizon.ts`), locked facility gates (`Facilities.ts`), and the fountain basin (`Fountain.ts`) so the player is blocked while the camera boom (`WORLD | CAMERA_ONLY`) stays `3.73 m` unobstructed, raise sedan collider height to `1.48 m` (`Kit.ts:289`), and route `Physics.step()` fall recovery (`feet.y < -4`) into `Explorer.reset()`.
2. **FIX `scripts/vehicles.mjs:29` BEFORE detaching `comet.glb` (`ASSET-08` FAIL):**
   - `new T.CylinderGeometry(r, r, d.length, 6)` omits `()` on `d.length()`, corrupting **`5,616` floats (`1,872` verts) in `comet.glb`** and **`3,024` floats in `sedan.glb`** into `NaN`!
   - Fixing `d.length()` restores missing door handles/seams/pillars/mirror stalks, makes glTF accessor `min/max` valid, and prevents `boundingSphere.radius = NaN` frustum-culling disappearance once the hero Comet becomes a standalone `THREE.Group`. Also unify outer tire radius (`vehicles.mjs:168`) from `0.378` to `0.351` to eliminate the `2.7 cm` tire ground sink!

---

## 2. Prioritized Implementation Order for Codex

| Stage | Scope | Est. Complexity | Key Files |
| ---: | --- | --- | --- |
| **Stage 1** | **Physics & World Bug Fixes (`BUG-001` – `BUG-007`)** — Add `CollisionGroups`, `PLAYER_BARRIER` extensions (waterfront, gates, fountain), `Physics.step()` fall-reset return, sedan `1.48 m` collider, South Park exit parking exclusion, porch column colliders, lower park grass `0.195 → 0.165`. | **Low** (~100 LOC) | `src/core/Physics.ts`, `Explorer.ts`, `Horizon.ts`, `Facilities.ts`, `Fountain.ts`, `Roads.ts`, `Kit.ts`, `Architecture.ts`, `Park.ts` |
| **Stage 2** | **Comet Asset Upgrade (`scripts/vehicles.mjs` + `npm run vehicles`)** — Fix `d.length()`, fix `0.351` tire radius, split 4 wheel meshes (`wheel_fl/fr/rl/rr` + `steer_fl/fr`), split `headlights` & `taillights`, add minimal interior tub + translucent smoked `windows` (and optional `door_l` hinge at `(-0.873, 0.50, +0.945)`). | **Low–Medium** (~120 LOC) | `scripts/vehicles.mjs`, regenerated `public/models/vehicles/comet.glb` & `sedan.glb` |
| **Stage 3** | **Phase 3 Interaction System** — Implement `Interactable`, `InteractionSystem`, and `Prompt` (`[E] Enter Vehicle` at Comet driver door `(0.024, 0.85, -20.64)`), gating `KeyE` strictly to `walk` mode (preserving `F2` free-cam `KeyE` ascend!). | **Low–Medium** (~220 LOC) | `src/interaction/Interactable.ts`, `InteractionSystem.ts`, `src/ui/Prompt.ts`, `Explorer.ts`, `main.ts`, `index.html`, `style.css` |
| **Stage 4** | **Driveable Comet (`Custom Arcade Dynamic RigidBody`) + Entry/Exit + Driving Camera + Audio/HUD** — Detach hero Comet from `Kit.seal()` (sole `sport = true` call at `Roads.ts:148`), build `src/vehicle/Vehicle.ts` (CCD dynamic body, `gravityScale = 9.81 / 17.5`, pitch/roll locked, `roundCuboid` lifted `0.16 m`, 4-corner ground rays, cosmetic suspension springs, `24 m/s` cap, handbrake drift, wheel spin/steer, safe 5-candidate exit sweep, procedural Web Audio engine/horn, km/h speedometer, chase camera `4.9–5.4 m` boom / `60–68°` FOV). | **Medium–High** (~450–600 LOC) | `src/vehicle/Vehicle.ts`, `src/vehicle/VehicleAudio.ts` (or `Ambience.ts`), `src/core/Explorer.ts`, `src/core/Physics.ts`, `src/player/Animation.ts`, `src/main.ts` |

---

## 3. Critical Engineering Gotchas to Respect

1. **Shared World Gravity is `-17.5 m/s²` (`src/config.ts:13`):** Always apply `.setGravityScale(9.81 / 17.5)` (`≈ 0.56`) on the vehicle's Rapier dynamic rigid body!
2. **Comet Local Forward Axis is `-X` (Driver Side is `+Z`):** Do not assume `-Z` forward! Wheel spin rotates around local `Z`; front steering rotates around local `Y`.
3. **Backpack (`Pack`) Clipping When Seated:** `Pack` protrudes `33.4 cm` behind spine (`Z = -0.334`). Scale `Pack` bone to `0.0001` during seated driving and restore `(1, 1, 1)` on exit/reset.
4. **Do NOT Rebuild 4096² City Shadows Every Frame While Driving:** Use a child contact-shadow quad under the Comet (plus optional reuse of the existing `512²` dynamic depth pass) and keep `gl.shadowMap.needsUpdate` tied to the `17 m` cell anchor.
5. **Single Non-Shadow-Casting Headlight Beam:** If `F` adds illumination beyond headlight emissive glow, use **one non-shadow-casting `SpotLight`** or projected decal—never a shadow-casting light.
6. **Atomic 15-Field `Vehicle.reset()` (Time-Loop Ready):** Reset position `(0, 0.68, -21.62)`, yaw `0.025`, linear/angular vel `0`, wheel spin `0`, steer `0`, suspension springs `0`, engine audio gain `0` + stop horn, headlights off, brake lights off, door closed, detach player to `hero.actor` + restore `Pack`, re-enable player capsule, restore walk camera (`3.73 m, 56°`), and abort/clear all input state & speedometer HUD.
7. **Rapier 0.20.0 API Note:** If experimenting with `world.createVehicleController()` despite recommending Custom Arcade Dynamic, note `vc.setIndexForwardAxis = 0` is a **JS setter property**, not a callable function!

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

# 4. Vehicle QA suite (ASSET-08 turns PASS after Stage 2; activate PENDING INT/ENT/DRV/EXT/RST tests in live-vehicle-prechecks.mjs after Stages 3-4!)
node tests/gemini-vehicle-qa/run-all.mjs
```

