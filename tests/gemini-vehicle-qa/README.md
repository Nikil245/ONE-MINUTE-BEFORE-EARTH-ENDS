# T−60 Vehicle QA & Validation Suite (`tests/gemini-vehicle-qa/`)

The full suite runs 56 checks across asset integrity, isolated Rapier simulations and live Phase 3B gameplay.

## Scripts

| File | Requires Vite Server? | Purpose |
| --- | --- | --- |
| `asset-audit.mjs` | No (Node only) | Audits `comet.glb`, `sedan.glb`, and `meridian.glb` binary structure, bounds, materials, and skeleton readiness. |
| `physics-validation-sim.mjs` | No (Node + Rapier) | Isolated Rapier 0.20.0 simulations testing curbs, stairs, elevated landings, slopes, building jumps, fountain/gate/waterfront barriers, camera `CollisionGroups`, and fall recovery. |
| `vehicle-physics-bench.mjs` | No (Node + Rapier) | Benchmarks Rapier `DynamicRayCastVehicleController` vs. Custom Arcade Dynamic RigidBody vs. Kinematic `castShape` sweep at 24–25 m/s and 30/60/144 Hz. |
| `live-vehicle-prechecks.mjs` | Yes (`npm run dev`) | Verifies live Comet collider/driver-door approach/F2 `KeyE` baseline in Chrome. Runs `gameplay.mjs` for the 42 gameplay checks and procedural pose check ASSET-07. |
| `run-all.mjs` | Optional (`SKIP_LIVE=1`) | Runs the audits, simulations and browser checks. |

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
