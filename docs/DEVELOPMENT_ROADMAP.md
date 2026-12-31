# T−60 development roadmap

## Current build

[Phase 3B](PHASE_3B_PROGRESS.md) delivered interaction and the playable Comet. [Phase 4](PHASE_4_PROGRESS.md) integrates the active minute, asteroid, reversible destruction, persistence, two exterior kiosks and the Humanity Saved ending. [Phase 5](PHASE_5_PROGRESS.md) adds the Continuity Vault, playable Meridian B1, four endings and a discovery journal. [Phase 6](PHASE_6_PROGRESS.md) adds pedestrians, moving traffic, street audio and a reversible evacuation. [Phase 7](PHASE_7_PROGRESS.md) adds contact responses, voiced conversations, city alerts, journal notes, the minimap and driving polish. The older phase estimates below record the initial proposal.

## Phase 2 review

Phase 1 established the approved city, menu and aerial introduction. Phase 2 integrates the skinned protagonist, a 3.73 m orbit camera, ten animation states and movement audio. Start with the [gameplay recording](recordings/phase-2-gameplay.mp4) and [review gallery](PHASE_2.md).

Outstanding polish and validation

- Refine repetition in residential lots and the distant shore. Add more variations of trees, parked vehicles and shop interiors behind the glazing.
- Manually inspect narrow spots around gates, awnings, the edges of colliders and camera motion through planting. The static collision proxies simplify detailed geometry.
- Test an integrated GPU and other desktop browsers, and profile a long traversal. Revisit draw distance, shadow refresh and planar reflections with those results. Check audio balance on speakers.
- Review the character silhouette and turn speed. Check hand clearance, ankle contact on curbs and shoulder straps during fast direction changes.

## Original milestone estimates

| Phase | Scope after review |
| --- | --- |
| 3 | Interaction targeting and additional camera behavior after review. |
| 4 | Driveable vehicles, traffic routes, entry and exit, suspension and collision tuning. |
| 5 | Asteroid, dynamic light and sky transition, meteor shower, alerts and destruction. |
| 6 | Authoritative 60-second loop, deterministic restoration of world state and persistent knowledge. Keep discovery records separate from settings. |
| 7 | Civilians, rescues, clues, branching outcomes and the scientist identity reveal. |
| 8 | Underground laboratory, silo interiors and planetary defense sequence. |
| 9 | Cinematic audio, objective prompts, countdown, map and final menus. |
| 10 | Hardware and browser matrix, accessibility, performance and release review. Deployment requires explicit authorization. |
