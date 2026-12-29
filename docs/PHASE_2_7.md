# Phase 2.7 · Physics and vehicle repairs

[Watch the 18-second gameplay check](recordings/phase-2-7.mp4) · [Reproduce the tests](TESTING.md) · [Original QA](gemini-qa/QA_REPORT.md) · [Physics investigation](gemini-vehicle-qa/PHYSICS_VALIDATION.md)

All seven reported gameplay defects reproduced in the development build. The six failing collision cases covered those seven issues, including stale controller state after a fall. The preview-enabled suite now passes 40/40. Vehicle QA passes all nine executable checks, including ASSET-08. The 46 future cases remain pending.

## What changed

| Defect | Cause and correction | Observed in the city |
| --- | --- | --- |
| BUG-001 · Waterfront | The rounded foot slid up rail edges during jumps. Continuous player guards reach Y 3 m around the promenades and along the bridge. Overlap closes split spans. | A direct jump ended grounded at Z 148.437. The four corners, split spans, both approaches to each bridge joint, a bench launch and a simulated car-height launch held. The bridge entrance remains open. |
| BUG-002 · Fall recovery | Rapier alone teleported the capsule. Explorer continued integrating its old velocity, inputs and camera. Falling below Y −4 now ends the frame and calls the same Explorer reset as R. | The old sprint carried the player to Z 13.131 after recovery. The new reset settled at (0, 0.172, 6.9), heading π, IDLE, grounded with zero velocity and a 3.73 m boom. No landing or footstep cue fired. |
| BUG-003 · Locked entrances | Low booms allowed vaults. Each 9.02 m opening has a 3 m guard, with colliders on the visible piers. | The research jump previously reached Z −44.111. Both jumps now end at Z −35.538. Both entrances admitted the player with collision disabled and blocked again after relocking. |
| BUG-004 · Fountain | The top of the basin box became a platform above water at foot Y 1.155. Four rotated guards follow the same footprint to Y 2.40. | Player landed at Y 0.170, Z 3.696. Paths, spray, water, camera shapes and spawn are unchanged. |
| BUG-005 · South exit | The north-specific exclusion missed a sedan at (2.095, 21.31). Both parking candidates now skip the inner kerb within 4.5 m of each park axis. Random draws still occur in order. | The south route reached Z 22.680 at 3.8 m/s, previously blocked at 19.968. The red coupe remains at (0, −21.62), yaw 0.025 radians. |
| BUG-006 · Vehicle roofs | Both cars used a 1.22 m box. Separate measured heights now support shoes on the correct roof. A vehicle-only horizontal sole sweep prevents capsule lift near the roof. A downward support check rejects false elevated landings. | Both previously mounted at Y 1.24. Road and curb trials now return to ground. From a 1 m test platform the player can jump onto either car, stand on the roof and run off. |
| BUG-007 · Porches and grass | Decorative posts lacked colliders. A 0.168 m square now encloses each 0.084 m radius column. The lawn was 45 mm above the ground collider. Lowered grass from Y 0.195 to 0.165, lowered edging and applied a small depth bias. | The player stopped at Z 66.160 instead of reaching the wall at 65.142. Grass foot Y was 0.170. The level 0.15 m physics slab prevents a step at the lawn seam. |

### Barrier and reset decisions

A 0.32 m capsule radius, 0.02 m clearance, measured 0.913 m jump and 1.482 m sedan roof put the upper edge of the rounded foot near Y 2.735 m at peak. That is above the proposed 2.65 m gate. A 3 m top gives margin there and along the water. The fountain has no nearby car launch. The 2.4 m guard also covers a launch from a 1.029 m bench. Test platforms exist only inside the browser test session.

The player sees ordinary world shapes and a continuous `PLAYER_BARRIER` shape at each protected obstacle. Stacking another collider above the original left a seam where the capsule could catch. Camera sweeps see only ordinary solids and the previous low collision shapes. They still shorten at the rail and boom and pass above them. The 0.27 m autostep, 0.24 m snap and 45° climb setting are unchanged. The sole sweep starts above 0.5 m and retains movement tangential to the car.

Explorer clears held controls, sprint, jump queue, anticipation, air time, turning and residual fixed time. It resets physics and interpolation history, settles ground contact, resets the mixer, gait phase and pack spring, and restores the resting camera pose, focus, FOV and boom. Future loop logic can call the same reset. The facility builder returns collision switches keyed by `research` and `defense`. Passing false disables both gate shapes. The visible arms remain static. Only development builds expose the switches for tests.

## Vehicle assets

The bar generator passed the function `d.length` to Three.js as a cylinder height. Calling `d.length()` before normalizing the vector restores the actual length. The exporter now rejects non-finite attributes before writing. Both lip and tread radii equal the 0.351 m wheel center height, eliminating the former 27 mm penetration.

| Model | Invalid position / normal floats / affected triangles before | After | Triangles | Length × width × height, m | Collision body, m |
| --- | --- | --- | ---: | --- | --- |
| Comet | 5,616 / 2,808 / 624 | 0 / 0 / 0 | 5,586 | 4.73356 × 2.242 × 1.255 | 4.60 × 2.00 × 1.255 |
| Sedan | 3,024 / 1,512 / 336 | 0 / 0 / 0 | 4,168 | 4.571 × 2.242 × 1.482 | 4.48 × 1.84 × 1.482 |

Blender 5.3.1 imported both production GLBs directly. Each has five material groups, finite vertex and corner normals and four tire contacts. Minimum Blender Z was −1.10 × 10⁻⁸ m for each. Three.js uses +Y up, Blender uses +Z up, and the models face −X. The raw accessor bounds match the serialized floats. Three.js recomputed finite bounding boxes and spheres on all ten loaded meshes. Close views show the mirror supports, side trim, handles and pillars.

Run `npm run vehicles` for background sedans. Only `npm run vehicles -- interim-comet` or `npm run vehicles -- both` intentionally writes the interim Comet. Regenerating just the sedan left the Comet hash unchanged. The original project assets retain their provenance in [ASSET_LICENSES.md](ASSET_LICENSES.md).

### Phase 3A handoff and limits

The repaired coupe is still a static, instanced model with merged parts, opaque windows and simple body geometry. Rectangular collision bodies follow the main footprint and roof, omitting mirror tips and projecting trim. They approximate the hood and trunk. Single-axis porch boxes also approximate round columns. Future raised objects close to barriers require another height check. The tests exercise the existing city and selected synthetic launches.

Phase 3A can proceed with a separate Blender source. Preserve the tire contact plane, forward convention and placement, remeasure the replacement, then update the Comet-specific mesh, material and collider expectations. Keep sedan checks intact. Independent wheels, doors, interior, driving, access, missions and loop logic remain future work.

## Files

- Movement and collision changes are in `src/core/Explorer.ts`, `src/core/Physics.ts`, `src/main.ts` and the `src/world/` modules Architecture, Facilities, Fountain, Horizon, Kit, Park, Roads and Surfaces.
- Vehicle generation and validation use `scripts/vehicles.mjs`, `scripts/validate-vehicles.py` and `public/models/vehicles/{comet,sedan}.glb`.
- Regression coverage lives in `scripts/repairs.mjs`, `tests/gemini-qa/group-d-collisions.mjs` and `tests/gemini-vehicle-qa/{asset-audit,live-vehicle-prechecks}.mjs`. The historical reports and inspection renders are unchanged.
- Documentation includes README, ARCHITECTURE, ASSET_LICENSES, TESTING and this report. See [measurements and test corrections](TESTING.md#phase-27-verification) for the before and after comparison.

## In-engine gallery

The free camera shows actual collision endpoints. The [gameplay recording](recordings/phase-2-7.mp4) uses the follow camera, six scripted runs and the game's synthesized sound at 1280 × 720, 30 fps.

| | |
| --- | --- |
| [![Fountain](screenshots/phase-2-7/01-fountain.jpg)](screenshots/phase-2-7/01-fountain.jpg) | [![Waterfront](screenshots/phase-2-7/02-waterfront.jpg)](screenshots/phase-2-7/02-waterfront.jpg) |
| [![Research](screenshots/phase-2-7/03-research.jpg)](screenshots/phase-2-7/03-research.jpg) | [![Defense](screenshots/phase-2-7/04-defense.jpg)](screenshots/phase-2-7/04-defense.jpg) |
| [![South exit](screenshots/phase-2-7/05-south-exit.jpg)](screenshots/phase-2-7/05-south-exit.jpg) | [![Porch column](screenshots/phase-2-7/06-porch.jpg)](screenshots/phase-2-7/06-porch.jpg) |
| [![Sedan](screenshots/phase-2-7/07-sedan.jpg)](screenshots/phase-2-7/07-sedan.jpg) | [![Comet](screenshots/phase-2-7/08-comet.jpg)](screenshots/phase-2-7/08-comet.jpg) |
| [![Mirror stalk and trim](screenshots/phase-2-7/09-trim.jpg)](screenshots/phase-2-7/09-trim.jpg) | [![Grass](screenshots/phase-2-7/10-grass.jpg)](screenshots/phase-2-7/10-grass.jpg) |
