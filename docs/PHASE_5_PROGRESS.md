# T−60 • Phase 5

## 5.0 • Regression checkpoint

Fixed P4-BUG-01–09. Live frame deltas cap at 250 ms. Settings and focus pause input and audio, launch saves before the first shot, cinematics set their lens, terminal prompts clear and HMR aborts listeners. Production skips F2/F3. The hatch separates ahead of ignition. Mountain rings now share their first and last vertices without changing seeded city generation.

Build passed. Phase 4 gameplay passed 78 checks. Independent QA passed 54 with no failures. Its two warnings exercise intentionally uncapped manual Timeline stepping and development F2. Production E11 passed.

## 5.1 • Cinematic checkpoint

Build and Phase 4 still route passed. Checked live park, shockwave, collapse, silo, approach and interception frames. The red broadcast, smoother radome and continuous horizon read clearly. The blast is still stylized and very bright near the core. First-run controls and the Comet cue are limited to early play. No reference media enters the bundle.

## 5.2 • Beneath the City

Built the downtown order, quay access panel and blast doors, shelved underground supply room, extractor banks, radio monitors and a three-shot ending. Verified keyboard and mouse event routes from spawn via tests/phase-5/gameplay.mjs. Vault entered at 39.58 s, Humanity Saved launched at 51.63 s. The vault trip is a cinematic lift cut. There is no freely explorable bunker level. Initial frames revealed a pole across the order and a guardhouse roof in the launch shot.

## 5.3 • The Scientist

Build passed. Found the lost identification in Residential at 26.85 s, retained it through a complete impact and rewind, scanned the arm, opened the shutter, took the lift and reached the lab log at 27.05 s on Loop 02. Inspected ID, entry, hologram and reveal frames. B1 uses Rapier at −18 m. The lift connects the levels directly and simulation time keeps running while exploring.

## 5.4 • Break the Loop

Cut the anchor at B1, returned by lift and ran west. First sprint missed the launch by a few metres. Taking the diagonal from the courtyard to the north lane and cutting toward the terminal at the last intersection succeeded in 58.38 s. No R, free camera, physics relocation by the test or extra time. Verified missile, anchor power-down, rooftop and end frames. The final attempt stops on failure instead of rewinding.

## 5.5 • Journal and save checkpoint

Added a paused journal on J and the title and result screens. Players can pin leads, inspect memories, and explicitly confirm a fresh start. The existing key reads the original three fields and adds a version and cumulative loop count. Repeated the whole route suite. Comet route achieved 49.73 s with the same 60 s budget. Build passed at 17 MiB.

## 5.6 • Verification and route guide

The spoiler-free controls are in the [README](../README.md). The following routes use **E** for every interaction. Open the [journal](screenshots/phase-5/unexplored.jpg) with **J** to pause, change the waypoint or confirm a fresh adventure. Its [complete view](screenshots/phase-5/journal.jpg) shows five clues, four endings and the cumulative loop total. Older saves lack a lifetime count, so migration starts it at the saved loop number.

### Gameplay evidence

| Ending | Measured trigger time | Browser capture |
| --- | ---: | --- |
| Humanity Saved | 51.52 s from a clean start | [Video](recordings/phase-5-humanity.mp4) · [Silo](screenshots/phase-5/silo.jpg) · [Launch](screenshots/phase-5/launch.jpg) · [Result](screenshots/phase-5/humanity.jpg) |
| Beneath the City | 39.40 s including the order | [Video](recordings/phase-5-bunker.mp4) · [Open vault](screenshots/phase-5/open.jpg) · [Inside](screenshots/phase-5/shelter.jpg) · [Last transmission](screenshots/phase-5/radio.jpg) |
| The Scientist | Badge at 26.77 s, console at 26.80 s next loop | [Video](recordings/phase-5-scientist.mp4) · [Badge](screenshots/phase-5/briefcase.jpg) · [Identity](screenshots/phase-5/identity.jpg) · [Anchor](screenshots/phase-5/anchor.jpg) |
| Break the Loop | 58.38 s sprint or 49.73 s Comet | [Video](recordings/phase-5-break-loop.mp4) · [Last chance](screenshots/phase-5/shutdown.jpg) · [Power down](screenshots/phase-5/offline.jpg) · [Tomorrow](screenshots/phase-5/tomorrow.jpg) |

These are fixed-step runs using keyboard and drag events at 60 ticks per second. The recordings sample at 30 FPS with the game’s synthesized audio. They trim travel and repeated waits, preserving the ending shots. The revised notice position clears the pole. The launch camera clears the guardhouse. The timings above supersede the initial runs recorded at each checkpoint.

1. **Humanity Saved.** Sprint around the fountain and take Park North east. Use the Meridian tracking kiosk outside the fence for 4917. Go west to Coastal Defense. Either launch on this loop or use the remembered code on a later loop.
2. **Beneath the City.** Pin Downtown notice in the journal and read the [civil defense board](screenshots/phase-5/order.jpg) on the northeast corner. Follow the new waypoint to the northeast quay. Use the left keypad, wait for the two leaves to part, then move to the center and enter. The vault saves one life. It cannot save Earth.
3. **The Scientist.** Pin Lost property, inspect the case by the southeast houses and follow the new waypoint. At Meridian scan the [reader on the right](screenshots/phase-5/reader.jpg). Go through the barrier and operate the orange panel on the left of the B1 shutter. Use the [lift](screenshots/phase-5/lift.jpg). Walk forward to the personal log. The right side of the console lets you revisit that log after learning the shutdown sequence.
4. **Break the Loop.** Bring both the scientist’s protocol and 4917. From the park, board the west-facing Comet and reverse east along the middle of Park North, leaving the car outside the gate. Repeat B1 access and disable the anchor at the center of the console. The lift returns you to the courtyard. Run out through the gate, board the same car, accelerate west, brake early and exit beside Coastal Defense. Launch before zero. [Missing the deadline](screenshots/phase-5/lost.jpg) awards no ending. Try again keeps the clues.

### Performance

Tested on the RTX 3050 4 GB Laptop GPU, headless Chrome 158, ANGLE OpenGL 4.5, 1440 × 900, DPR 1. The real-time production routes replayed keyboard and mouse events on the compiled build after importing progress earned in earlier runs. The tests used no development handle, time changes, free camera, actor placement or park reset during the race. The final build confirmed **Break the Loop on foot in 58.248 seconds** at **59.99 FPS** with a **16.7 ms p95**. The final Comet run reached the launcher in **49.598 seconds** at **60.00 FPS** with a **16.8 ms p95**. The earlier successful drive took the same time at 59.88 FPS. One intervening replay missed the return door as described below.

| High preset | FPS | Frame p95 | CPU submission | GPU execution | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Park | 60.0 | 16.8 ms | 1.708 ms | 3.278 ms | 293 | 1,263,300 |
| Final five | 60.0 | 16.7 ms | 2.027 ms | 3.707 ms | 297 | 1,288,635 |
| Collapse | 60.0 | 16.7 ms | 2.649 ms | 4.398 ms | 296 | 1,633,940 |

The independent preset benchmark measured 60 FPS in Low, Medium and High on both servers. Production intentionally has no F3 call and triangle counts. The seven-segment Phase 4 profiler averaged 60 FPS throughout. Three 20-second aerial laps measured 60.0, 60.0 and 59.4 FPS. These are local measurements and do not predict battery or integrated GPU performance.

The separate Comet profiler clocked 60.0 FPS at 16.7 ms p95. GPU execution increased from 2.65 ms to 2.89 ms with the car visible in the paired view. A continuous High session configured for 100 seconds recorded 6,283 frames, 59.99 FPS, 16.7 ms p95, one 33.4 ms frame and no frames over 50 ms. It included an impact and recovery. The original 15-minute Phase 4 soak was not repeated.

Short samples exposed a first-use shader stall when the two inspection lights switched on. A diagnostic timed CPU work at 267 ms on vault entry and 219 ms on lab entry. Drawing both rooms once offscreen before Enter City reduced those samples to 18 and 22 ms respectively. This moves initialization work to loading. The preset runs and 100-second session above preceded that change.

After the change, all ten High samples averaged 60.0 FPS. The profiler recorded 2,230 frame intervals. It flushes skipped travel before timing each series and includes the first transitions through the doors. The longest measured interval was 16.8 ms. A separate Phase 4 run held steady at 240 geometries, 62 textures and 73 programs through the post-warmup interruption sequence.

| Scene | Frames | Frame p95 | Average draw calls |
| --- | ---: | ---: | ---: |
| Quay approach and lift | 100 | 16.8 ms | 139 |
| Seal closing | 160 | 16.8 ms | 101 |
| Radio | 120 | 16.7 ms | 96 |
| Gate and shutter | 165 | 16.8 ms | 214 |
| Lift and ID reveal | 180 | 16.8 ms | 167 |
| Hologram | 190 | 16.8 ms | 159 |
| Return to Comet | 300 | 16.7 ms | 387 |
| Westbound drive | 540 | 16.7 ms | 343 |
| Interception and shutdown | 335 | 16.7 ms | 165 |
| Rooftop | 140 | 16.8 ms | 391 |

### Regression results

[Commands and prerequisites](TESTING.md) · [Gemini baseline](gemini-phase4-qa/QA_REPORT.md)

| Check | Result |
| --- | --- |
| Strict TypeScript and Vite | Passed. Production output is 17 MiB. No reference video or Phase 5 capture is bundled. |
| Browser, player, traversal and collision repairs | Development and preview city checks passed. Player, three traversal laps, boundaries, gate, roof, camera, 180 jump timings and recovery passed. |
| Gemini city and vehicle | 40/40 city including preview, 56/56 vehicle, no skips or pending checks. |
| Comet V2 and round trips | 29/29 asset checks and 10/10 Blender checks. Both production vehicle files imported in Blender 5.3.1. |
| Phase 4 gameplay | 78/78 including late launch, rewind, settings, controller interruptions and stable post-warmup counts. |
| Independent Phase 4 QA | 54 passed, two warnings, zero failures. No console or page errors. The route measurer also completed. |
| Stress | 20/20 loops, 12/12 vehicle interruptions, 10/10 victory and replay cycles. Two bodies, 1,106 colliders and 31 listeners at both ends. Audio silent at rest. |
| Phase 5 gameplay | Four outcomes from spawn, both final routes, 100% journal, ending persistence after reload. |
| Phase 5 regression | Clean and migrated saves, pause and audio, badge and code locks, wall occlusion, gate and shutter interruption, lab collision, 20 lab resets, reload during victory, missed launch, replay, fresh start and listener teardown passed. |
| Production | Chrome 158 and Firefox 162.0.1 passed the launch, controls, countdown, journal and F2/F3 checks. Chrome completed the real-time final route. |
| Media | 32 gameplay stills. Four 1280 × 720 H.264 captures at 30 FPS with 48 kHz AAC. Audio and video durations matched in all four files. |

The independent scripts in `tests/gemini-phase4-qa` are unchanged. A10 advances the simulation directly by 75 seconds. Manual stepping remains uncapped for deterministic tests as specified in the handoff. A separate regression injected that same delay into the browser frame callback and measured **0.25 seconds** of simulated time. E3 reports free flight on development. The independent E11 preview audit confirmed both debug shortcuts and the review handle are unavailable in production.

The older city and preview checks now require hidden production stats. Vehicle RST-07 previously expected a reset behind Settings. It now verifies that the car stays put, paused sound is suspended, and reset works again after closing the dialog. The independent collision fixture opens the gate after placing the character because a reset now relocks it.

### Scope and limits

- The quay keypad and door sequence are interactive. Entering the vault leads to a cinematic interior. The Meridian basement is playable. Both lifts use direct cuts.
- The orbital model and coastlines are illustrative. The bunker monitors simulate a failing radio link. The near-field blast remains stylized and bright. Reduced flash and shake are available in Settings.
- An old save provides the current loop number and discoveries. The journal cannot recover a lifetime count from before migration. Fresh adventure clears this game's story progress after confirmation and retains settings.
- The controlled race uses an input trace and a previously earned save. Its timing margin depends on steering, exiting speed and the approach to the terminal. One repeat of the Comet trace missed the driver door on returning from B1. Unlike a human driver, a recorded input stream cannot see and correct for changes in parking position. The gallery and recordings are small excerpts. They do not measure real-time frame pacing.
