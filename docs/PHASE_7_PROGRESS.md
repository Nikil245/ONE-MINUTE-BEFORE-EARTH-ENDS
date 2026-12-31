# T−60 · Phase 7

31 December 2026 · `phase-7-immersion` · local build

[Watch the gameplay recording with sound](recordings/phase-7.mp4) · [Browse all 23 screenshots](screenshots/phase-7/) · [Repeat the tests](TESTING.md) · [Asset credits](ASSET_LICENSES.md#phase-7)

[![A conversation at the fountain](screenshots/phase-7/conversation.jpg)](recordings/phase-7.mp4)

## First minute

Stay near the fountain for the opening exchange. Listen for a remark about the clocks, then look around as people check their phones. The same people speak at the same points next loop. **J** opens the Discovery Journal. Expand **Overheard in the city** to read the lines you caught. These recollections offer leads and never substitute for finding a key, code or badge.

**M** switches the north-up minimap between the neighbourhood and the city. With the pointer free, click the map to switch scale. The white arrow tracks your heading, the cone tracks the camera, the amber diamond tracks the objective and the red car shows where you left the Comet. Select a lead in the Journal to redirect the diamond. The local view widens while driving. Undiscovered locations have no special marker. **Tab** opens settings for the map, captions, voice level, sound, camera shake and flashes.

| Countdown | What changes | Gameplay stills |
| --- | --- | --- |
| 60–45 s | A bench conversation, a joke about a night shift and a passing comment about lost property | [Greeting](screenshots/phase-7/greeting.jpg) · [Clocks](screenshots/phase-7/clocks.jpg) · [Overview](screenshots/phase-7/overview.jpg) · [Badge](screenshots/phase-7/badge.jpg) |
| 45–30 s | The boards turn red. People question what they see, look up, point and film. The street speakers warn everyone away from the waterfront. | [First reaction](screenshots/phase-7/notice.jpg) · [Broadcast](screenshots/phase-7/broadcast.jpg) · [Shelter](screenshots/phase-7/shelter.jpg) · [Sky](screenshots/phase-7/phones.jpg) |
| 30–15 s | The city confirms impact. Runners take different exits. A runner by the west gate slows, turns and reaches for a companion. Sirens join the warnings. | [Rush](screenshots/phase-7/rush.jpg) · [Gate](screenshots/phase-7/exit.jpg) · [Comet](screenshots/phase-7/door.jpg) · [Driving](screenshots/phase-7/drive.jpg) |
| 15–0 s | Shorter shouts alternate with the last two public warnings. Drivers try to clear the streets. Some leave cars on the coastal road. | [Braking](screenshots/phase-7/brakes.jpg) · [Take cover](screenshots/phase-7/cover.jpg) · [Last warning](screenshots/phase-7/last-warning.jpg) |
| Impact and return | Speech cuts out. The first second of the destruction shot eases into motion. The reversal follows the recorded city paths back to the park. | [Impact](screenshots/phase-7/impact.jpg) · [Reversal](screenshots/phase-7/rewind.jpg) · [Loop 02](screenshots/phase-7/restored.jpg) · [Crossing](screenshots/phase-7/crosswalk.jpg) · [Traffic](screenshots/phase-7/traffic.jpg) |

[Settings at 1280 × 720](screenshots/phase-7/settings.jpg) · [Journal with four conversations and zero unlocked endings](screenshots/phase-7/journal.jpg)

The recording follows keyboard and mouse input in Chrome from spawn, through one complete minute, to the crossing in Loop 02. The game advances at 60 simulation steps per second. Every second step supplies one video frame, including the live HUD. The same Web Audio graph renders the matching stereo mix offline. FFprobe verified 2,670 H.264 frames at 1280 × 720 and 48 kHz AAC, both lasting 89 seconds. A review of the encoded video at five-second intervals confirmed the sequence from the fountain to the crossing. Cross-correlation with the local voice bank located all 21 first-loop cues and the returning greeting at 72.5 s. The matches fell within 17 ms of their scheduled times, less than one video frame. The mix measured −21.9 LUFS integrated. The capture measures game time. The performance results below use wall time.

## Repairs and gameplay

The street grid, character model, Comet V2, mission triggers, ending conditions and 60-second deadline remain intact. Low, Medium and High render 25/12, 32/15 and 40/18 pedestrians/cars respectively. See [runtime architecture](ARCHITECTURE.md#street-contact-and-sound-in-phase-7) for the simulation, animation and audio pools.

| [Final QA finding](final-qa/BUG_REPORT.md) | Change and verification |
| --- | --- |
| FQA-01 · Steering drift | The two controllers carry fractional time through boarding and exit. The production Comet test steers by the visible map, brakes using the speedometer and waits for prompts. The harness still requires Break the Loop within 60 real seconds. The original blind trace is available with `OPEN_LOOP=1`. |
| FQA-02 · Entry gaps | The side threshold is 0.72 m and the vertical allowance is 0.55 m. Ground, range, visibility and safe landing checks remain. Returning to the driver door works after a forced passenger exit. The passenger door remains available after that exit or if the driver side is blocked. The supplied perimeter probe showed prompts at all 41 clear in-range samples, including the rear quarter. |
| FQA-03 · Settings | The two-column panel fits help, controls and Done inside 568 px of height at 720p. A stale Journal close event can no longer recapture the pointer over Settings. Both production browsers clicked Done. Six consecutive rapid Journal → Settings switches passed in Chrome. |
| FQA-04 · Pedestrian shadows | A pedestrian sidesteps an approaching obstacle, leans on contact and recovers. Contact no longer removes the mesh. The same visible actor list supplies the projection pass. The original QA field `pedShadowOrphaned` reports unchanged shadow count alone. The new test pairs nearby rendered actor IDs with actual shadow coordinates. |
| FQA-05 · Shadow refresh | Moving the camera back and forth at a cell boundary now reuses the shadow atlas. Street anchors are spaced 22 m apart and update after 14 m of travel from the current anchor. High retains its 4096 map. Long frame intervals can still occur. |
| FQA-06 · Lab photos | The three local images now total 85,363 bytes. The original Phase 1 and 2 galleries are untouched. |
| FQA-07 · Traffic | Cars brake, honk when blocked, shift on contact, rock on their suspension, stop and rejoin their lane. A driver can wait for oncoming traffic and ease around a persistent blocker. The contact test checks the sedan instance throughout the collision and its subsequent travel. |

The tyre effect reuses smoke sprites and paired strips that fade as the car moves on. Damp road patches catch the setting sun. Camera impact feedback obeys Reduce shake. Reduce flashes still controls the emergency lights and explosion. The post-zero easing leaves the entire playable minute available.

The five synthesized voices share a local bank of 21 original lines. A single speech channel alternates nearby conversation and filtered announcements. The nearest street speaker supplies the alert direction. The announcements start 20.3, 30.3, 41.3, 49.7 and 57.3 seconds into play. Muted players can still follow captions. Pausing interrupts speech and resuming seeks to the current line position. Impact, rewind, victory and the underground interior silence the street dialogue.

## Ending verification · spoilers

A fresh profile completed the following four routes in one live Chrome session on the development build. These are elapsed times at completion. The last run disabled the anchor and used the Comet for both legs. The Journal showed four of four endings and 100%.

| Ending | Elapsed | Time left |
| --- | ---: | ---: |
| Humanity Saved | 51.76 s | 8.24 s |
| Beneath the City | 39.17 s | 20.83 s |
| The Scientist | 56.40 s | 3.60 s |
| Break the Loop | 50.03 s | 9.97 s |

The live four-ending run preceded the final passing adjustment for long-lived obstacles and the rapid dialog repair. The city, obstacle and contact checks covered those changes separately. Two additional full-speed runs on the final local production build earned Break the Loop. Both started with the same discoveries earned in the development harness, exposed no review global and asserted the ending ID before the 60-second deadline.

| Production route at 1440 × 900 | Elapsed | Average FPS | p95 interval |
| --- | ---: | ---: | ---: |
| Sprint, recorded inputs | 58.25 s | 60.00 | 16.8 ms |
| Comet, HUD steering | 50.31 s | 60.00 | 16.8 ms |

The Comet stopped at (101.04, −26.02) and (−95.14, −25.99) in world metres. The visible prompts included the second entry at 33.87 s and launch at 50.30 s. The live run exercised the unmodified mission logic and the revised collision response.

## Regression results

- **Contacts and visibility** passed. The test drove the player and Comet into a walker, then placed the Comet inside a moving sedan. The walker stayed in the render batch, stumbled and recovered. The projected contact shadows stayed attached. The sedan stayed in the paint batch, stopped, recovered and advanced another 68.42 m.
- **Persistent obstructions** passed. The normal route, parked Comet and stationary player cases ran for 1,800 simulation ticks each. No sedan–sedan or sedan–walker footprint overlap was found in those 5,400 samples. The longest measured obstacle waits were 3.60 s for the parked car and 4.60 s for the player. Drivers passed both.
- **Restoration** passed. The Phase 6 checks recorded 28 crossings, all 18 cars turning and stopping, three abandoned cars and three restored loops. Ten more cycles returned position drift of 0 m for people and cars. The physics scene held two bodies and 1,106 colliders. The phone test found six visible handsets, a conversation distance of 1.83 m and identical wrist transforms on the next loop.
- **Speech and discovery** passed. The decoded bank lasts 38.701 s. At a voice level of 35%, the greeting measured 0.0138 left and 0.0305 right RMS. The stopped tail was silent. Ten successive greeting sources ended and reused the same bank, panner and radio path. The test covered captions, volume, pause, impact, rewind, victory, four overheard notes, zero mission unlocks, reload and confirmed erasure.
- **Navigation and braking** passed. The map fixture found 78 building footprints, no undiscovered markers, correct lead and driving positions, and a working visibility preference. Hard braking generated 46 strip segments and 24 smoke sprites. Both cleared. The game was playable at 59.999 s and in impact at 60.001 s.
- **Earlier suites** passed. Development and production city smoke tests, player, repairs, independent city (40/40), vehicle (56/56), Comet asset checks (29/29), Blender reimport (10/10), both vehicle GLB imports, Phase 4 gameplay and route measurements, Phase 5 gameplay and regression, and the Phase 6 simulation all completed. Two older tests now select the mouse slider by accessible name so the voice slider cannot make the selector ambiguous.
- **Independent Phase 4 gameplay** reported 54 passes, two warnings and zero failures. It injects a synthetic 75-second update directly into the timeline and invokes the F2 development camera. The normal browser loop caps a single delta at 250 ms. F2 and the review global are absent from production.
- **Build and browsers** passed. `npm run build` ran strict type checking and Vite. Chrome 158.0.8127.36 and Firefox 162.0.1 opened the local production preview, advanced the clock, paused for the Journal, changed graphics preset, closed Settings and accepted movement. Both decoded the voice bank and scheduled speech after resuming. The cross-browser check found no failed requests, third-party calls, console errors or exposed debug controls.

## Performance

Chrome on the NVIDIA GeForce RTX 3050 4 GB Laptop GPU, ANGLE OpenGL, 1440 × 900. The first three samples in each row are development scenes. Preview is a separate real-time run of the production bundle. Frame rates are in FPS.

| Preset | Park | Last 5 s | Collapse | Preview | Park GPU | Collapse GPU |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 60.0 | 58.1 | 60.0 | 60.0 | 2.27 ms | 2.87 ms |
| Medium | 60.0 | 59.5 | 60.0 | 60.0 | 3.43 ms | 3.76 ms |
| High | 60.0 | 59.5 | 60.0 | 60.0 | 4.02 ms | 4.36 ms |

All twelve preset samples had a p95 interval of 16.8 ms or better. The ten High story samples covered 2,230 frames, including 540 westbound driving frames. Each averaged 60 FPS with a maximum interval of 16.8 ms. The first separate downtown sprint test averaged 59.26 FPS with a 66.6 ms outlier. The first production park sample held 60 FPS over 300 frames. One short Chrome check immediately after switching graphics measured 50 FPS with a 133.3 ms maximum. The equivalent Firefox check measured 59.02 FPS with a 33.32 ms maximum. These short samples include the cost of resuming play.

The sustained High session ran for 105 s with a 100 s target. It crossed impact and returned to Loop 02. Across 6,283 frame intervals it averaged **60.00 FPS**. Both p95 and p99 were **16.8 ms**, with zero intervals over 25 ms. The run finished with two physics bodies, 1,106 colliders and 33 listeners. The suite logged no console errors, warnings, page errors or failed requests.

- Three city traversal laps each averaged 60 FPS. Their p95 intervals were 16.7, 16.7 and 16.8 ms. The separate High loop profile averaged 60 FPS in all seven scenes from the park through interception.
- Driving averaged 60 FPS with a 16.8 ms p95 and a 0.124 ms simulation step. In the paired vehicle sample, GPU time went from 4.12 ms to 4.29 ms with the car visible. The player mixer averaged 0.028 ms per sample.
- The [shadow regression](../tests/phase-7/shadows.mjs) counted zero sun shadow updates during 40 small camera oscillations near the previous and current cell boundaries. Crossing the outer threshold triggered one update, oscillating again triggered none, and returning triggered one more. A separate final downtown sprint still had one 50 ms frame over 240 frames, averaging 59.51 FPS. The shadow test establishes when updates happen. It cannot attribute every long frame to shadows.

## Geometry investigation

**The 13 additional geometries came from first use of the interceptor.** The [interceptor constructor](../src/loop/Interceptor.ts) creates nine cylinder meshes and four box fins once. Three.js registers their buffers on the first frame in which the hull is drawn, between 0.4 and 4.3 seconds into the victory sequence.

The original [stress fixture](../tests/gemini-phase4-qa/phase4-stress-perf.mjs) advanced only 71.4 seconds before attempting a warm-up launch. Respawn still had 0.6 seconds left. The launch failed silently, and jumping nine seconds in a single render would also have skipped the visible hull. I corrected the fixture to finish respawn, check that launch succeeded and sample the victory shot before measuring. This change is confined to tests.

| Probe | Result |
| --- | --- |
| Original stress sequence, instrumented | 237 geometries through 20 loops and 12 vehicle interruptions. Every new geometry during victory matched a pre-existing hull mesh by object identity. |
| [Focused reproduction](../tests/phase-7/geometry.mjs) | 237 before first visible flight, then 250, 250, 250 and 250 across four victory replays. |
| Three successive stress passes in one tab | All three finished at 250 geometries, 63 textures, 85 programs and 33 listeners. Final heap samples were 49.40, 49.63 and 49.75 MB. |
| Corrected stress fixture | 250 after warm-up, at loops 5, 10, 15 and 20, after all 12 vehicle interruptions and after 10 victory replays. All 42 restoration checks passed. The motor and warning buses ended silent. |

No continuing geometry growth was observed. The extra program compiled during the first vehicle sequence also stayed at 85 on subsequent passes. The audio counter records cumulative node creations. The separate voice test verified that the one-shot sources actually ended.

## Remaining limits

- Street actors use scripted paths, projected shadows and simplified contact responses. Hard, repeated side impacts can push a background actor into scenery. The tested crossings and routes stayed clear. The collision checks do not exhaust every possible player manoeuvre.
- The voices are synthesized. Laughter and urgent lines have limited expression, and gestures use the shared character rig without lip sync. The local file supports captions even when sound is off. The [visual comparison](VISUAL_REFERENCE.md#phase-7-comparison) covers the remaining lighting and reflection differences.
- Performance varies with the scene and preset changes. The 60 FPS target was met during sustained play on this laptop. Intermittent stalls remain possible. The 15-minute soak was not run. The four real-time endings were tested in Chrome. Firefox coverage included production startup, audio, menus and controls.
- The production checks used local Vite preview. The existing Render deployment was left untouched.
