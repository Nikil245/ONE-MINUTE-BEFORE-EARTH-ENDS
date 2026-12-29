# T−60 Vehicle QA & Validation Suite (`tests/gemini-vehicle-qa/`)

Isolated pre-implementation validation scripts, Rapier physics simulations, GLB asset audits, and `PENDING` acceptance regression test registry for Phase 3/4 (physics fixes, interaction, vehicle entry/exit, and driveable Comet coupe).

## Scripts

| File | Requires Vite Server? | Purpose |
| --- | --- | --- |
| `asset-audit.mjs` | No (Node only) | Audits `comet.glb`, `sedan.glb`, and `meridian.glb` binary structure, bounds, materials, and skeleton readiness. Marks missing split wheel/door/light/interior nodes as `PENDING`. |
| `physics-validation-sim.mjs` | No (Node + Rapier) | Isolated Rapier 0.20.0 simulations testing curbs, stairs, elevated landings, slopes, building jumps, fountain/gate/waterfront barriers, camera `CollisionGroups`, and fall recovery. |
| `vehicle-physics-bench.mjs` | No (Node + Rapier) | Benchmarks Rapier `DynamicRayCastVehicleController` vs. Custom Arcade Dynamic RigidBody vs. Kinematic `castShape` sweep at 24–25 m/s and 30/60/144 Hz. |
| `live-vehicle-prechecks.mjs` | Yes (`npm run dev`) | Verifies live Comet collider/driver-door approach/F2 `KeyE` baseline in Chrome and outputs the 41-case `PENDING` Phase 3/4 vehicle test catalog. |
| `run-all.mjs` | Optional (`SKIP_LIVE=1`) | Runs all four modules and prints Executed vs. `PENDING` counts. |

## Usage

Run offline Node checks only (asset audit + Rapier simulations):
```sh
SKIP_LIVE=1 node tests/gemini-vehicle-qa/run-all.mjs
```

Run full suite against a running Vite dev server (`npm run dev` on `http://127.0.0.1:5173/`):
```sh
node tests/gemini-vehicle-qa/run-all.mjs
```

Run individual modules:
```sh
node tests/gemini-vehicle-qa/asset-audit.mjs
node tests/gemini-vehicle-qa/physics-validation-sim.mjs
node tests/gemini-vehicle-qa/vehicle-physics-bench.mjs
node tests/gemini-vehicle-qa/live-vehicle-prechecks.mjs
```

## Activating `PENDING` Tests

None of the 41 `PENDING` tests in `live-vehicle-prechecks.mjs` make assumptions about unimplemented runtime APIs. As Codex implements Phase 3 (Interaction) and Phase 4 (Driveable Comet), replace each `PENDING` entry with live Playwright assertions wired to the real shipped `window.review` hooks and HUD selectors, following the exact specifications in `docs/gemini-vehicle-qa/VEHICLE_TEST_PLAN.md`.

