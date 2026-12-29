# T−60 Phase 3B — Codex Integration Handoff (`comet-v2.glb`)

This handoff tells OpenAI Codex exactly how to integrate the approved Phase 3A.1 candidate vehicle (`art/vehicles/comet-v2.glb`) into the existing T−60 Three.js + Rapier codebase when Phase 3B (Interaction, Vehicle Entry/Exit, and Arcade Driving) begins.

---

## 1. Candidate Asset Status

- **Candidate GLB:** `art/vehicles/comet-v2.glb` (`600,300` bytes / `~587 KB`, `18,870` tris, `0` NaN/Inf, verified `29/29` Three.js `GLTFLoader` + binary checks and `10/10` Blender re-import checks)
- **Editable Source:** `art/vehicles/comet.blend` (`259,252` bytes)
- **Generator:** `scripts/vehicles/build_comet.py` (deterministic rebuild in `< 1 s`)
- **Visual Sign-Off Gallery:** `docs/comet-v2/renders/01-front.png` through `18-original-versus-upgrade.png` and `docs/comet-v2/comet-showcase.mp4`
- **Current Production Asset:** `public/models/vehicles/comet.glb` has **not** been modified during Phase 3A.1.

---

## 2. Step-by-Step Asset Swap & Detachment from Static Batching

1. **Promote Candidate Model (after user visual approval):**
   - Copy `art/vehicles/comet-v2.glb` to `public/models/vehicles/comet.glb` (or add a dedicated hero asset path `public/models/vehicles/comet-hero.glb` if you want parked traffic Comets to remain lightweight).
   - Record provenance in `docs/ASSET_LICENSES.md` as original project-authored parametric Blender artwork (zero external copyrighted geometry/textures).
2. **Detach the Central Park Hero Comet from `Kit.seal()` Static Batching:**
   - Currently `src/world/City.ts` places the red Comet beside Central Park inside `Kit`'s static `InstancedMesh` batch and registers a static cuboid collider.
   - **Important:** Do **not** push the driveable hero Comet into `Kit.add()` or bake its meshes into `InstancedMesh`, and do **not** apply the legacy `0xf32212` runtime tint multiplier to `Comet_Paint` (`comet-v2.glb` already ships calibrated deep metallic clearcoat red `#CC1810` via `KHR_materials_clearcoat`!).
   - Instead, load `comet-v2.glb` via the existing `Assets.loadGltf()` (`GLTFLoader`, no `DRACOLoader` required!), clone/place `CometRoot` directly in the dynamic scene at the hero Central Park spawn, enable `castShadow = true` on opaque meshes (`receiveShadow = true` on `BodyPaint`, `BodyTrim`, `Door_*_Paint`, `CabinInterior`, `Seats`), and disable `castShadow` on `GlassStatic` / `Door_*_Glass` so sunlight illuminates the cabin cleanly!
   - Remove the legacy static Rapier collider for the hero Comet slot and replace it with the dynamic/kinematic vehicle body collider (approx half-extents `hx = 2.345 m, hy = 0.56 m, hz = 1.028 m` raised `y = 0.72 m`, preserving wheel ground contact at `Y = 0`).

---

## 3. Exact Node Lookup & Runtime Wiring Reference (Three.js Y-up)

After `const cometRoot = gltf.scene.getObjectByName('CometRoot')!`:

### Chassis & Wheels
```ts
const chassisBody = cometRoot.getObjectByName('ChassisBody')!;
const steerFL = cometRoot.getObjectByName('Steer_FL')!;     // (-1.50, 0.351, +0.918)
const steerFR = cometRoot.getObjectByName('Steer_FR')!;     // (-1.50, 0.351, -0.918)
const wheelFL = cometRoot.getObjectByName('Wheel_FL')!;     // child of Steer_FL
const wheelFR = cometRoot.getObjectByName('Wheel_FR')!;     // child of Steer_FR
const wheelRL = cometRoot.getObjectByName('Wheel_RL')!;     // (+1.48, 0.351, +0.918)
const wheelRR = cometRoot.getObjectByName('Wheel_RR')!;     // (+1.48, 0.351, -0.918)
const steeringWheel = cometRoot.getObjectByName('SteeringWheel')!; // (-0.24, 0.725, +0.39)

const WHEEL_RADIUS = 0.351;
// Forward driving speed vForward > 0 moves Comet along local -X:
const deltaSpin = (vForward * dt) / WHEEL_RADIUS;
wheelFL.rotation.z += deltaSpin;
wheelFR.rotation.z += deltaSpin;
wheelRL.rotation.z += deltaSpin;
wheelRR.rotation.z += deltaSpin;

// Front steering: steerRad > 0 turns LEFT (+Z), clamped to ±0.52 rad (±30°)
steerFL.rotation.y = steerRad;
steerFR.rotation.y = steerRad;
// BrakeCaliper_FL and BrakeCaliper_FR are children of Steer_FL / Steer_FR (NOT Wheel_*),
// so calipers automatically steer with the front knuckles while staying stationary during spin!

// Steering wheel spins cleanly around its tilted local X axis:
// Store baseQuaternion = steeringWheel.quaternion.clone() once on load, then:
steeringWheel.quaternion
  .copy(baseSteeringQuat)
  .multiply(tempQuat.setFromAxisAngle(LOCAL_X_AXIS, -steerRad * 2.5));

// Cosmetic suspension pitch / roll / heave on ChassisBody (leaves wheels on ground Y = 0):
chassisBody.position.y = suspHeave;       // clamp ±0.035 m
chassisBody.rotation.z = accelPitch;      // nose lift on accel, dive on brake (±0.03 rad)
chassisBody.rotation.x = lateralRoll;     // body roll in corners (±0.045 rad)
```

### Opening Doors
```ts
const doorL = cometRoot.getObjectByName('Door_L')!; // Driver door (+Z), hinge (-0.84, 0.50, +0.935)
const doorR = cometRoot.getObjectByName('Door_R')!; // Passenger door (-Z), hinge (-0.84, 0.50, -0.935)

// openT in [0, 1], max angle 60 deg (1.0472 rad):
doorL.rotation.y = -openT * THREE.MathUtils.degToRad(60); // swings outward (+Z)
doorR.rotation.y = +openT * THREE.MathUtils.degToRad(60); // swings outward (-Z)
// Door_L_Glass and Anchor_HandleDriver are children of Door_L and move automatically!
```

### Individually Addressable Emissive Lights
Look up materials by name from the loaded hero instance (clone materials if multiple Comets share a template):
```ts
// Material name -> recommended Three.js emissiveIntensity states
// Comet_Headlights:    off = 0.25  | on (F key) = 6.0–12.0 (+ optional SpotLight cone)
// Comet_DRL:           off = 0.20  | running = 1.4–2.5
// Comet_Taillights:    day = 0.75  | headlights on = 3.0
// Comet_BrakeLights:   idle = 0.30 | braking (S / Space) = 8.0–12.0 (lights inner rings + 3rd brake bar)
// Comet_ReverseLights: idle = 0.05 | reverse gear = 5.0–8.0
```
> **Bloom Compatibility Note:** Because T−60 uses UnrealBloomPass in the High preset, keep active `emissiveIntensity` around `2.5–6.0` on High so headlights and brake lights bloom tastefully without blowing out the screen.

### Interaction, Seating, Exit & Camera Anchors
Query world transforms via `anchor.getWorldPosition(v)` / `anchor.getWorldQuaternion(q)` each frame (handles arbitrary vehicle rotation/position):

| Anchor Node | Runtime Use |
| --- | --- |
| `Anchor_InteractDriver` | Interaction proximity check (`<= 2.2 m`) & Rapier LOS raycast target for `[E] Enter Vehicle` |
| `Anchor_EntryDriver` | Smoothly walk/align protagonist here (`~0.35 s`) facing the door before opening `Door_L` |
| `Anchor_HandleDriver` | Optional hand reach target while `Door_L` opens |
| `Anchor_SeatDriver` | Reparent protagonist to `ChassisBody` (or sync transform) at this world position when seated |
| `Anchor_Steering` | Reference center of steering wheel rim (`R = 0.166 m`) for seated driving pose |
| `Anchor_ExitDriver` | Primary exit spot (sweep character capsule `R=0.32, H=1.78` here first!) |
| `Anchor_ExitPassenger` | Fallback exit if `Anchor_ExitDriver` is obstructed by wall/building/waterfront |
| `Anchor_ExitRear` | Second fallback exit behind rear bumper if both sides are blocked |
| `Anchor_CameraTarget` | Vehicle chase-camera look-at point (`Y = 1.18 m` above vehicle origin) |

---

## 4. Meridian Seated Driving Pose & Backpack Handling

When seating `meridian.glb` at `Anchor_SeatDriver`:
1. **Disable Meridian's Rapier character collider** (or teleport/park it cleanly) so the player capsule does not collide with the vehicle collider.
2. **Scale `Pack` bone to `(0.001, 0.001, 0.001)`** (restore to `(1, 1, 1)` on exit and on `R` reset!) so Meridian's `33.4 cm` backpack does not clip through the sculpted bucket seatback or rear firewall.
3. **Verified Seated Bone Euler Rotations (Three.js / glTF local bone space):**
   - `Hips`: local offset down `-0.60 m` (or align `Hips` directly to `Anchor_SeatDriver` world position `Y = 0.39 m`), pitch slightly back `-15°`
   - `LeftUpLeg` / `RightUpLeg`: flex forward `-90°` / `-88°`; `LeftLeg` / `RightLeg`: bend knees `+38°` / `+34°` (keeps sneakers inside footwell above `Y = 0.202 m` cabin floor!)
   - `LeftArm` / `RightArm`: reach forward & inward (`rx = -52°, ry = ∓12°, rz = ∓24°` in Blender bone axes; verify Three.js Y-up sign during Phase 3B) + `LeftForeArm` / `RightForeArm` (`rx = -24°, ry = ∓8°`) so hands grip the steering wheel rim at 9-and-3 (`docs/comet-v2/renders/16-character-seated.png`).
   - `neck` (`+12°`), `Head` (`+6°`) keeps eyes level through the windshield with `~9 cm` headroom under the headliner.
4. **Reset (`R`) & Time-Loop Restore Checklist:**
   - Restore `CometRoot` transform to initial Central Park spawn, zero linear & angular velocity, zero `steerRad` & wheel spin, close `Door_L`/`Door_R` to `0°`, reset `ChassisBody` suspension to `(0, 0, 0)`, restore light `emissiveIntensity` defaults, restore Meridian's `Pack` bone scale `(1, 1, 1)`, re-enable character collider, and return camera to foot follow mode.

---

## 5. Verification Before Merging Phase 3B

After integrating `comet-v2.glb` into `public/models/vehicles/` and implementing driving/entry:
1. Run `npm run typecheck && npm run build`.
2. Run `node tests/comet-v2/validate-comet-v2.mjs` (pointing at or matching `art/vehicles/comet-v2.glb`).
3. Run existing regression suites (`tests/gemini-qa/` and `tests/gemini-vehicle-qa/`) and activate the pending driving/interaction tests prepared in `docs/gemini-vehicle-qa/VEHICLE_TEST_PLAN.md`.
4. Verify `60 FPS` on High preset on the RTX 3050 Laptop GPU with `F3` overlay (budgeting `< 1.0 ms` total additional frame time for hero Comet rendering + arcade physics).

