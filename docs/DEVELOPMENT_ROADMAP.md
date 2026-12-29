# T−60 development roadmap

## Phase 1 review

The current slice is exploration of an intact city at sunset. Start with the [aerial view](screenshots/aerial-city.jpg), [spawn composition](screenshots/central-park.jpg) and [waterfront](screenshots/waterfront-bridge.jpg). Review street and character scale with the camera 4.15 m behind the invisible pivot.

Outstanding polish and validation

- Refine repetition in residential lots and the distant shore. Add more variations of trees, parked vehicles and shop interiors behind the glazing.
- Manually inspect narrow spots around gates, awnings, the edges of colliders and camera motion through planting. The static collision proxies simplify detailed geometry.
- Test an integrated GPU and other desktop browsers, and profile a long traversal. Revisit draw distance, shadow refresh and planar reflections with those results. Check audio balance on speakers.
- Get the owner's feedback on composition, contrast, field of view and scale before starting Phase 2.

## Future milestones

| Phase | Scope after review |
| --- | --- |
| 2 | Rigged, human-scale protagonist with the yellow jacket, backpack and locomotion clips. Attach the rig to the interpolated feet transform. |
| 3 | Blended third-person movement, interaction targeting and advanced camera behavior. |
| 4 | Driveable vehicles, traffic routes, entry and exit, suspension and collision tuning. |
| 5 | Asteroid, dynamic light and sky transition, meteor shower, alerts and destruction. |
| 6 | Authoritative 60-second loop, deterministic restoration of world state and persistent knowledge. Keep discovery records separate from settings. |
| 7 | Civilians, rescues, clues, branching outcomes and the scientist identity reveal. |
| 8 | Underground laboratory, silo interiors and planetary defense sequence. |
| 9 | Cinematic audio, objective prompts, countdown, map and final menus. |
| 10 | Hardware and browser matrix, accessibility, performance and release review. Deployment requires explicit authorization. |
