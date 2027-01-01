# Phase 8 — Story, missions and choices

**All seven endings passed real-time gameplay checks.** The production build and the Chrome and Firefox checks passed. The family crossing had a long frame on High. See the performance section below.

The minute still starts when you take control. **J → Possibilities** pauses the game and lets you choose a lead. The gold marker and minimap point to the same destination. A lead is optional. Nothing checks for an active Journal selection before letting you interact.

[![Possibilities on a new save](screenshots/phase-8/choices.jpg)](screenshots/phase-8/choices.jpg)

## Following Vale’s memories

Talk to [Milo at the east bench](screenshots/phase-8/milo.jpg) early in the minute. His recollection of the night bus points to the lost property stand. The first asteroid sighting, reversal, badge, descent into B1 and first interceptor launch each have a short Vale reaction. The badge and reversal briefly recall the lab. Reduced flashes suppress those overlays. The B1 screens and Dr. Chen’s recordings explain the warning trigger, the repeated minute and Vale’s missing memories. The personal log remains accessible at the central console.

Story speech temporarily takes precedence over the spatial crowd channel. Both use the existing subtitle and voice settings. Movement and the clock continue during speech. Nora’s request and the escort replies queue behind Vale’s sighting reaction, even on a direct sprint. The controls hint hides while subtitles are visible. A phase change can interrupt a conversation. **Memories** keeps a transcript of lines that have begun, separately from the street conversations under **Overheard**.

## Routes and recordings

The following sections reveal the outcomes.

### The Last Family

[Watch the rescue with sound](recordings/phase-8-family.mp4)

Leave the park to the south. Turn east on the first road and look for the family on the west pavement of the avenue by Residential. Press **E**. Sam knows the door code, so even a fresh save can rescue them. Sprint north on the same pavement, then turn right at the seawall just before the lamp. Unlock the panel left of the vault. Move to the opening and press **E** when the group arrives. Entering without starting the escort still gives the original solo shelter route.

[Meet Nora](screenshots/phase-8/residential.jpg) · [Crossing](screenshots/phase-8/crossing.jpg) · [Quay](screenshots/phase-8/quay.jpg) · [Inside](screenshots/phase-8/thanks.jpg) · [Seal](screenshots/phase-8/seal.jpg)

The three actors share one route coordinate. They catch up, wait and clear a crossing together. The northbound pavement and marked crossings keep them out of buildings even if the player takes a detour. Cars measure distance along the actual lane, including the bend into the westbound crossing. Drivers already inside the stopping margin clear the crossing first. A 30 Hz history stores distance and speed for reversal. The family uses three extra rows of the crowd bone texture and a separate instanced draw and shadow batch. The two-seat Comet can lead from the parallel street. The group stays on foot.

### Second Chance

[Watch the research route with sound](recordings/phase-8-second.mp4)

Take the lost badge to Meridian. Scan at the east gate, open the B1 shutter and descend. Inspect the left screen with **E**. Return in a later loop and compare tracks. Adjust the phase with **Q** and **F** until the projected path clears Earth at +3°. Press **E** to energize the field and again after the one-second charge to confirm. No interceptor code, vehicle or other ending is required. The asteroid and its plume turn across the skyline without a launch or explosion.

[Badge flashback](screenshots/phase-8/badge.jpg) · [First observation](screenshots/phase-8/reading.jpg) · [Comparison](screenshots/phase-8/plot.jpg) · [Solution](screenshots/phase-8/course.jpg) · [Flyby](screenshots/phase-8/arc.jpg)

### The Sacrifice

[Watch the manual override with sound](recordings/phase-8-sacrifice.mp4)

Discover both The Last Family and Second Chance, in either order. Charge the left B1 screen again. Press **X** when the cracked anchor warning appears. Move to the central console and press **E** to stay behind. Until that confirmation, **X** cancels the choice. The normal deflection remains available. Vale holds the anchor, the asteroid turns and the final shot returns to Ellie at the quay.

[Fault](screenshots/phase-8/fault.jpg) · [Decision](screenshots/phase-8/choice.jpg) · [Manual hold](screenshots/phase-8/promise.jpg) · [Quay](screenshots/phase-8/stars.jpg)

## Compatibility

The existing `t60.progress.v1` save still uses version 2. The optional `trackLoop` field is only written once an observation exists. It is checked against total loops and the badge. Reloading, resetting with R and reviewing the same measurement cannot substitute for the next loop. The angular setting and charge reset with the attempt. Story cues use a separate allowlisted `t60.memories.v1` array. Confirmed fresh adventures clear both and the existing overheard notes. If storage is unavailable, progress lasts for the session.

On foot or after an ending, **Watch** in the Journal replays a discovered outcome. **Space** returns early. The overall ring covers all seven endings. The original four have a separate subtotal. Unseen entries conceal their artwork and text. **Watch again** on the ending screen repeats the current scene.

## Verification

Tests ran on `phase-8-story-missions` with Node 20.20.2. The [original routes](../tests/final-qa/verify-endings-and-life.mjs) and [new routes](../tests/phase-8/verify.mjs) used browser controls with the live animation clock. Elapsed time is the moment the ending was triggered within its final minute. It excludes the cinematic. No route required extending the countdown.

| Ending | Elapsed | Time left | Verified action |
| --- | ---: | ---: | --- |
| Humanity Saved | 51.48 s | 8.52 s | Read tracking data and sprint to the west launch terminal |
| Beneath the City | 39.12 s | 20.88 s | Obtain the evacuation code and enter the vault solo |
| The Scientist | 56.45 s | 3.55 s | Recover ID, enter B1 and read the central console in one minute |
| Break the Loop | 49.98 s | 10.02 s | Drive the Comet east and west, disable the anchor and launch |
| The Last Family | 46.28 s | 13.72 s | Lead all three from a fresh save and enter together |
| Second Chance | 31.61 s | 28.39 s | Acquire ID, observe, then compare and confirm in loop three |
| The Sacrifice | 36.38 s | 23.62 s | Choose the charged override, cross to the central console and confirm |

The original four ran in one profile. The secret route earned its two prerequisite endings through fixed-step input before switching to real time for the final attempt. The rescue was repeated live after the dialogue fix. All seven also passed fixed-step checks. The recordings are separate from the real-time timing runs.

- **Dialogue and UI.** [Story](../tests/phase-8/story.mjs) covered all five Vale lines, Milo, the two lab recordings, subtitle visibility, mute, flashbacks, interrupted interactions, end silence and one-time reactions. [Choices](../tests/phase-8/choices.mjs) covered lead switching and spoiler masking. The bench still shows the discovery panel and subtitle separated, with no overlapping controls.
- **Escort.** [Nine departures](../tests/phase-8/crossings.mjs) delayed acceptance by 0–12 seconds. All finished in 46.02–58.00 seconds. The smallest measured clearance against the test’s oriented traffic boxes was 1.11 m. The group caught up and waited when Vale stopped. Rewind traversed intermediate positions and restored all three starting positions and the inactive mission.
- **Research and saves.** The route tests rejected a second reading in the same loop and an unsafe alignment. The override stayed locked until both prerequisites were earned and could be canceled. [Save checks](../tests/phase-8/save.mjs) covered reload on both sides of reversal, unknown IDs, all seven artwork files, replay and early exit preserving time, position and progress, and confirmed erasure. The complete Journal display test used a fixture. The ending tests earned the outcomes separately.
- **Existing systems.** Independent city QA passed 40/40 and vehicle QA passed 56/56. Player, camera, boundaries, loop, city life, contacts, braking, shadow alignment, spatial voices, minimap and legacy save regressions passed. The older shadow summary reports an unchanged count during contact. Its pedestrian stayed visible and the coordinate-level shadow test passed. The independent Phase 4 audit recorded 54 passes, two warnings and zero failures. The warnings exercise a synthetic 75-second timeline update and development-only F2 flight. Live frame steps cap at 250 ms and production disables F2.
- **Production.** `npm run build` passed TypeScript and Vite. [Chrome 158.0.8127.36 and Firefox 162.0.1](../tests/phase-8/production.mjs) decoded the story bank, paused the timer in the Journal, selected the rescue, displayed the sighting subtitle and recovered the memory after reload. The [preview audit](../tests/final-qa/cross-browser-prod.mjs) also checked settings, local assets, license responses and absence of development hooks. Chrome’s separate production Break the Loop runs took 58.25 s on foot and 50.31 s in the Comet. The full seven-ending live suite ran in development Chrome.

## Recording review

The [capture script](../scripts/record-story.mjs) feeds controls to the game at 60 simulation steps per second and saves every second frame with the HUD. It renders the game’s Web Audio graph offline. All three MP4s contain 1280 × 720 H.264 at 30 FPS and 48 kHz stereo AAC. Frames were sampled across each recording. Dialogue was checked against the source bank and reviewed at the key transitions.

| Recording | Runtime | Review points in the video |
| --- | ---: | --- |
| [The Last Family](recordings/phase-8-family.mp4) | 58 s, continuous | Vale starts at 13.58 s and finishes before Nora starts at 15.09 s. Vale replies at 18.10 s. Nora and Sam speak inside the vault from 46.32 s. |
| [Second Chance](recordings/phase-8-second.mp4) | 59 s, edited across three loops | The first observation at 28.42 s includes Chen’s instructions. The comparison begins at 40.10 s. Clearance and Vale’s answer follow at 50.88 and 53.36 s. |
| [The Sacrifice](recordings/phase-8-sacrifice.mp4) | 35 s, final approach and ending | The warning at 11.75 s precedes Vale’s promise at 16.35 s. Chen calls at 20.72 s. Nora speaks at the quay at 28.43 s. |

## Performance and resource stability

Chrome used ANGLE OpenGL on an NVIDIA GeForce RTX 3050 Laptop GPU with 4 GB VRAM. The [story profile](../tests/phase-8/profile.mjs) measured 2,130 presentation intervals at 1440 × 900 on High. Each sample used the same controls as the recording route. P95 is the 95th percentile frame interval.

| Scene | Frames | Mean FPS | P95 | Longest |
| --- | ---: | ---: | ---: | ---: |
| B1 comparison and alignment | 180 | 60.00 | 16.7 ms | 16.8 ms |
| Deflection | 405 | 60.00 | 16.7 ms | 16.8 ms |
| Family and crossing | 285 | 58.77 | 16.7 ms | 116.6 ms |
| Northbound sprint | 900 | 60.00 | 16.8 ms | 16.8 ms |
| Vault | 360 | 60.00 | 16.7 ms | 16.8 ms |

The separate production preset samples averaged 60 FPS on Low, Medium and High. The development final-five-second samples averaged 56.7, 59.0 and 59.0 FPS respectively. The short 60-frame production checks after settings changes averaged 51.43 FPS in Chrome and 59.02 in Firefox. Their longest intervals were 133.3 and 33.22 ms. These results do not establish a locked 60 FPS.

Ten loops restored ambient pedestrians and traffic with zero measured position drift. The [extended stress test](../tests/gemini-phase4-qa/phase4-stress-perf.mjs) passed 20/20 reversals, 12/12 interrupted vehicle transitions and 10/10 victory replays. After warm-up and at the end it held 251 geometries, 64 textures, two physics bodies, 1,107 colliders and 33 listeners. Motor and warning buses ended silent.

The [geometry probe](../tests/phase-7/geometry.mjs) identified the 13 interceptor geometries on first draw, then counted 251 geometries on four successive flights. A focused follow-up traced the shader program count rising from 84 to 85 to a single `MeshDepthMaterial` program on first vehicle entry. It stayed at 85 through repeated entry, driving and exit. The stress counter also recorded 20 cumulative audio node creations. Instrumenting three repetitions of the 55-second voice sample showed one street voice source per repetition. All three ended and disconnected. No continuing resource growth was observed in these tests.

The first stress process stopped during continuous play after completing the cycle and preset checks. I ran the continuous section on its own using the same test body and a 100-second target. **High averaged 59.97 FPS over 105 seconds and 6,318 frames** at 1440 × 900. P95 was 16.7 ms and p99 was 16.8 ms. Four intervals exceeded 25 ms, with a maximum of 33.4 ms. The run crossed impact, returned to loop two and ended with 33 listeners, two bodies and 1,107 colliders. It recorded no console errors, warnings, page errors or failed requests.

## Remaining limits

- The escort uses one pavement corridor. The family cannot ride in the Comet. The crossing tests cover nine departure times and do not exhaust every possible player detour.
- The family shares the existing civilian rig. Poses and hand movement convey emotion. There is no facial lip sync. The dialogue uses synthesized voices.
- First-use and settings transitions can still produce visible frame spikes. Hardware results apply to this laptop and the tested resolutions. Browser coverage differs as described above.
- The research video cuts travel and waiting time. The secret video starts after the prerequisite endings. Neither recording measures wall-clock completion time.

See the [README](../README.md) for commands and controls, [architecture](ARCHITECTURE.md#story-and-missions-in-phase-8) for state ownership and [credits](ASSET_LICENSES.md#phase-8) for the audio and images.
