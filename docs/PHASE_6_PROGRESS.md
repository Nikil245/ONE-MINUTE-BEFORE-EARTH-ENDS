# T−60 • Phase 6

[Watch the gameplay capture](recordings/phase-6.mp4) · [Verification commands](TESTING.md) · [Visual comparison](VISUAL_REFERENCE.md#phase-6-comparison) · [Asset provenance](ASSET_LICENSES.md#phase-6)

[![A pedestrian reaches Park East as the traffic waits](screenshots/phase-6/zebra.jpg)](screenshots/phase-6/zebra.jpg)

## One minute at Central Park

| Time left | Street activity | Gameplay stills |
| --- | --- | --- |
| 60–40 s | Four people sit by the basin. Walkers circle the fountain and use the pavements and marked crossings. Drivers queue at the signals. | [Park](screenshots/phase-6/park.jpg) · [Benches](screenshots/phase-6/benches.jpg) · [Turning](screenshots/phase-6/turn.jpg) · [Park East](screenshots/phase-6/sedans.jpg) |
| 40–30 s | Attention shifts to the northern sky. People already on the road finish crossing. | [Warning](screenshots/phase-6/warning.jpg) · [Look up](screenshots/phase-6/sky.jpg) |
| 30–20 s | Staggered starts break up the crowd. Seated people stand, run to the promenade and head for the gates. | [First runners](screenshots/phase-6/panic.jpg) · [North gate](screenshots/phase-6/gate.jpg) · [Comet](screenshots/phase-6/crossing.jpg) |
| 20–0 s | A faster emergency siren joins the alarm. Traffic accelerates where the lane is clear. Three High-preset cars stop on the outer ring with hazards. | [Drive](screenshots/phase-6/drive.jpg) · [Park North](screenshots/phase-6/traffic.jpg) · [Final seconds](screenshots/phase-6/fire.jpg) |
| Impact and reversal | Dust follows the falling debris. The simulation replays the actual paths backwards before restoring the park. | [Shockwave](screenshots/phase-6/impact.jpg) · [Rewind](screenshots/phase-6/rewind.jpg) · [Loop 02](screenshots/phase-6/restored.jpg) |

The [45-second capture](recordings/phase-6.mp4) contains 1,350 gameplay frames at 1280 × 720, H.264 at 30 FPS. The 48 kHz AAC track contains the game mix. FFprobe reports 45.000 s on both streams. The [capture script](../scripts/record-city.mjs) dispatches key and mouse events, including boarding and driving the Comet. There is no free camera, actor placement or reference footage in the recording.

## Implementation

| Preset | Pedestrians | Ambient cars |
| --- | ---: | ---: |
| Low | 25 | 12 |
| Medium | 32 | 15 |
| High | 40 | 18 |

The Comet and parked vehicles are separate from these counts. No mission, ending, route timer, player control or save field changed.

- Pedestrians share a rig and two geometry levels. The runtime varies build, height, clothing colours and panels, skin tones, caps and hair. The lower legs and hands use inverse kinematics on the benches. Walking and running clips follow distance travelled. Animation sampling drops from 60 Hz to 24 and 10 Hz with distance.
- Drivers use left-hand lanes on three paired circuits, with wheel rotation from distance and steering from corner radius. Signed stops, headway and crossing reservations govern braking. The signal controller has separate green, amber and clearance intervals. Street audio uses persistent, distance-dependent engine tones, short horns and a siren in the existing game audio context.
- The city simulation runs at 30 Hz with interpolation. Fixed-size history records path distance, speed and either gait phase or lateral clearance. The eight-second descent and a skipped intro arrive at the same start. All presets retain the same simulation so a density change can reveal actors in place.
- The sunset key and skyline remain. Shop windows gained brass divisions, threshold plates and warm lighting. Gusts ripple through foliage and pollen gives way to ash. Vehicle glazing and paint reflect more of the environment. Animated contact shadows avoid a full city shadow refresh. Rising flame and smoke now have smaller moving cores and masonry raises dust as it lands.

## Mission access

The [Phase 5 routes](PHASE_5_PROGRESS.md#gameplay-evidence) still apply. The browser drove the player from spawn with keys and mouse events at 60 simulation ticks per second. Times below are elapsed seconds at the trigger.

| Ending | Result |
| --- | --- |
| Humanity Saved | 51.52 s |
| Beneath the City | 39.40 s |
| The Scientist | Badge at 26.77 s, log at 26.80 s on the next loop |
| Break the Loop | 58.38 s on foot and 49.73 s in the Comet |

The separate [real-time production test](../tests/phase-5/production-route.mjs) replays timestamped inputs without correcting for steering drift. The sprint succeeded in **58.25 s** at 58.99 FPS with a 16.8 ms p95. Each Comet test regenerated a successful fixed-step drive, then failed its live assertion at the 60 Hz cap.

| Live Comet run | Average FPS | p95 | First missed prompt |
| --- | ---: | ---: | --- |
| 1 | 49.24 | 33.4 ms | Meridian ID reader |
| 2 | 55.00 | 33.3 ms | Driver door after disabling the anchor |
| 3 | 60.00 | 16.8 ms | Launcher after returning to the Comet |

An extra run with Chrome's frame limit and GPU vsync disabled also failed. It averaged 225.73 callbacks per second with an 18.9 ms p95. The reader appeared at the next interaction, about two seconds after the recorded scan. No timers, interaction distances, vehicle physics or existing test assertions were changed.

The same door sensitivity occurred in [Phase 5](PHASE_5_PROGRESS.md#scope-and-limits). The third attempt shows that a 60 FPS average alone does not guarantee success. The replay rounds time since the start to the nearest frame. The vehicle processes whole 1/60 s steps accumulated since boarding. Small timing changes can affect which step receives a steering or braking input. The production build does not expose positions, so the prompts establish where the attempts diverged and cannot establish the exact cause.

## Verification

The [new browser suite](../tests/phase-6/city-life.mjs) sampled 1,800 steps in the first minute from spawn. All 18 cars took turns and stopped under red signals over the course of the run. None crossed a stop line under red. The test found no overlapping moving-car footprints or pedestrian incursions into those footprints. Each of the 28 street walkers used a crossing. At T−34 all 40 people were looking up. At T−23, 36 were already moving faster than 2.5 m/s.

The halfway point of the reverse playback matched the forward sample at 30 s. Three loops restored the paths, visible bone transforms, wheel angles and rendered instance transforms. A separate restart skipped the reversal. One long simulation step and 144 Hz updates both reproduced the 30 Hz path check. Graphics changes, pause, the first descent and 2 bodies / 1,106 colliders were checked in the same test.

In a separate simulation a slow Comet on the centre line caused passing cars to move up to 0.65 m towards the kerb. Reversing to the point of maximum clearance reproduced the recorded positions, speeds and offsets. The test also rendered the street mix offline. It was audible in normal and emergency play and silent one second into rewind.

| Existing suite | Observed result |
| --- | --- |
| Build | Strict TypeScript and production Vite build passed. Output approximately 17 MiB. No reference media or Phase 6 captures in the build. |
| City and player | Development and preview browser checks, player and collision repairs passed. Independent city suite passed 40/40 including production. |
| Vehicle | 56/56 vehicle checks, 29/29 Comet V2 checks and 10/10 Blender round-trip checks passed. Blender 5.3.1 also imported both production GLBs. |
| Phase 4 | 78 gameplay checks passed. Independent QA reported 54 passes, two warnings, no failures and no browser errors. Its route measurements completed. |
| Stress | 20/20 loop restores, 12/12 vehicle interruptions and 10/10 victory replays. The final sample retained two bodies, 1,106 colliders and 31 listeners. Audio was silent at rest. |
| Phase 5 | All four endings, both final routes, journal completion, reload, save migration, door and lab resets, missed launch, fresh start and teardown passed. Production controls passed on Chrome 158 and Firefox 162.0.1. |

The independent warnings are the existing manual 75 s simulation jump and development F2 flight. The live frame clamp, production debug isolation and launch deadline tests passed. Firefox required installing the matching Playwright build for this test. The supplied Phase 1 gallery and previous recordings are unchanged.

## Performance

Measurements use the RTX 3050 4 GB Laptop GPU, headless Chrome 158, ANGLE OpenGL 4.5, 1440 × 900 and DPR 1. The browser frame clock is capped at 60 Hz.

The first continuous High run, configured for 100 seconds, measured 6,275 intervals through an impact and recovery. It averaged 59.42 FPS with a 16.8 ms p95 and p99. There were 59 frames above 25 ms and none above 50 ms. The separate short preset probe fell to 40.7 FPS in High collapse, with a 50 ms p95. The final changes cull the crowd outside the camera frustum before sampling the skeleton and switch to the smaller index buffer at 14 m. The continuous run preceded these changes. The 15-minute soak was not repeated.

The final preset run measured the following frame rates. Park, final seconds and collapse use the development renderer. The last column is a separate live preview of the production build.

| Preset | Park | Last 5 s | Collapse | Production preview |
| --- | ---: | ---: | ---: | ---: |
| Low | 60.0 | 58.5 | 60.0 | 60.0 |
| Medium | 60.0 | 60.0 | 60.0 | 60.0 |
| High | 60.0 | 60.0 | 60.0 | 60.0 |

All twelve samples had a p95 of 16.8 ms or better. High GPU time was 4.39 ms in the park, 4.53 ms in the last five seconds and 5.71 ms at collapse. High park triangles fell from 1.94 million to 1.69 million after culling. A separate High loop profile held 60 FPS across seven scenes including impact, rewind and respawn. The vehicle profile measured 60 FPS with a 16.7 ms p95. GPU time rose from 3.17 to 3.23 ms with the Comet visible. The protagonist mixer cost 0.049 ms per sample.

**Frame pacing varied between runs.** Three traversal laps measured 40.5, 41.3 and 58.7 FPS, with p95 intervals of 50.0, 49.9 and 16.8 ms. The first ten High story samples ranged from 35.82 FPS on the bunker radio to 60.00 FPS during interception and on the roof. Returning to the Comet averaged 51.88 FPS with a 33.4 ms p95. Driving west averaged 46.96 FPS with a 50 ms p95.

Repeating the same story profile on the same build measured 60 FPS in all ten scenes. The longest interval across 2,230 frames was 16.8 ms. This confirms that the GPU can meet the target in these scenes. The slower runs remain an open frame pacing issue.

## Limits

- These are lightweight background actors. Drivers brake and leave room for the player. They have no Rapier bodies and cannot shove the Comet, block the doors or prevent interaction. Directly steering through an actor can make it disappear briefly. Crossing and separation checks cover the sampled routes. Other player manoeuvres may produce different results.
- The circuits are concentric. Cars accelerate and some stop with hazards on the coastal road in the final seconds. They do not find routes out of the city or simulate drivers getting out. Civilians use predefined paths and share a base face and garment. Distant poses update less often. The presets vary rendered density while sharing the full simulation.
- Ambient shadows are soft projections. There are no per-car reflection probes. The flash and core remain very bright near impact. Reduce flashes and Reduce shake are available in Settings.
- The recording uses a fixed simulation clock, including two controller ticks per video frame. It cuts waits and travel, then shows the first crossing of Loop 02. It does not measure live rendering performance.
