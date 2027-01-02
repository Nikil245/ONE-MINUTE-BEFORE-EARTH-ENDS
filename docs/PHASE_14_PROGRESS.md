# T−60 · Phase 14 · Performance and stability

[Gameplay recording with live counters](recordings/phase-14-performance.mp4) · [Detailed measurements](performance/phase-14.csv) · [Regression results](#regression-results) · [Reproduction](TESTING.md#phase-14-performance-and-stability)

**High at 1440 × 900 reached 59.9 FPS in Chrome and 58.0 FPS in Firefox during live play.** Neither browser sustained the full target in every scene. Chrome held 60 FPS across the measured impact and reversal windows. Firefox improved most during driving, impact and rewind, with remaining long frames during destruction and some Journal cuts.

The branch is `phase-14-performance-optimization`. Checkpoint `3b8c631` preserves the Phase 12 trailer and the Phase 13 interception on `phase-13-asteroid-destruction`. The checkpoint includes the original 160,621,542-byte trailer in regular Git storage. A future remote may enforce a smaller per-file limit. No publishing or deployment was performed.

## Production gameplay

The [live keyboard test](../tests/phase-14/production.mjs) uses a fresh profile, the default High preset, the Classic skip, one second of settling time and approximately 9.4 seconds of held sprint with alternating diagonal inputs through the park. It runs on the production clock without development hooks or recording. The visible countdown reached 00:50.

| Browser | Checkpoint FPS | Phase 14 FPS | p95 ms before → after | Worst ms before → after | Frames over 25 ms before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chrome | 59.79 | 59.90 | 16.80 → 16.80 | 33.4 → 33.3 | 2 → 1 |
| Firefox | 58.42 | 58.01 | 17.16 → 17.20 | 34.16 → 33.46 | 15 → 19 |

Firefox lost 0.41 FPS on this route. The higher rates in the scripted driving and interception windows below did not translate to a sustained 60 FPS in the park. Chrome’s small change is also within the variation expected from one short pass. On Chrome, separate warmed High runs of 600 frames each measured 60 FPS in the prologue and free exploration, with p95 intervals of 16.7 and 16.8 ms.

### Startup on localhost

Four fresh production contexts per browser and version alternated which build loaded first. Each visit requested exactly one copy of each GLB. No asset request failed. Times run from navigation until the entry button is visible. Browser and OS caches outside the context may be warm.

| Browser | Checkpoint samples, ms | Phase 14 samples, ms | Median change |
| --- | --- | --- | --- |
| Chrome | 2,510 / 1,791 / 1,822 / 1,762 | 1,961 / 2,016 / 1,767 / 1,662 | 1,806.5 → 1,864 ms (+57.5) |
| Firefox | 2,451 / 1,871 / 1,891 / 1,767 | 2,054 / 1,880 / 1,833 / 1,836 | 1,881 → 1,858 ms (−23) |

The first load improved in both runs, but the median rose slightly in Chrome. These small samples show mixed startup results. The smaller payload may matter more on slower networks. Remote network performance was not tested.

### Production Journal at 1920 × 1080

The [real-time Journal check](../tests/phase-13/production.mjs) played both 12-second interception sequences with the game’s audio. It checked the return to the Journal and save contents. The player skipped the later Break the Loop epilogue after the lab cue.

| Browser | Screening | FPS | p95 ms | Worst ms | Frames over 25 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Chrome | Humanity Saved | 59.8 | 16.8 | 50.0 | 1 |
| Chrome | Break the Loop | 60.0 | 16.8 | 16.8 | 0 |
| Firefox | Humanity Saved | 56.3 | 33.2 | 83.6 | 37 |
| Firefox | Break the Loop | 57.2 | 17.3 | 67.3 | 32 |

Chrome started the audio at zero on both screenings. Firefox joined the cue at 63 and 82 ms respectively to align with the running scene. Each screening started one cue. Firefox still missed the 16.7 ms target on some shots.

## Findings and remaining limits

- High submitted 10.7% fewer draws and 25.3% fewer triangles per frame across the matched workload. The city entry view went from 310 to 284 draws, and the interception window went from 122 to 97. Program counts in Chrome High went from 82 before impact to 85 at impact in the checkpoint. The final build had 85 at both points. Initial loading now absorbs that shader work. Some new material variants still appear during vehicle entry and indoor scenes.
- The main cost was renderer submission, especially during the blast and reversal. On Firefox High the impact renderer fell from 10.96 to 7.21 ms per frame. Rapier world stepping averaged under 0.2 ms in the measured High sprint and drive windows. Broad-phase filtering cut simulation work without changing physics timesteps or actor populations.
- The first full Firefox High comparison reduced intervals over 25 ms from 114 to 56. The impact and rewind p95 intervals still exceeded 33 ms. The 45-frame Bunker replay sample fell from 53.0 to 42.9 FPS. Firefox Medium also recorded 14 more long frames. Chrome High recorded four more, including a 133 ms city entry frame. Chrome High CPU time and device-wide GPU load rose on this pass even with fewer draws. No across-the-board power or loading improvement is claimed.
- First entries and rapid Journal changes deserve further profiling. The existing quality levels remain user-controlled. There is no automatic resolution drop, animation throttling or change to the game clock.

### Firefox High repeat

A [second matched pair](performance/phase-14-firefox-repeat.csv) ran the optimized build first and the isolated checkpoint second. The original server configuration initially blocked the checkpoint’s local fonts. The recorded pair uses successful runs with the correct assets. FPS increased from 57.20 to 57.74 and frames over 25 ms fell from 39 to 30. Impact improved from 48.65 to 54.02 FPS. Driving was nearly unchanged at 58.54 and 58.55 FPS, while the Bunker sample fell from 56.21 to 53.95. Both passes support fewer slow frames for this workload. The size of the gain varied substantially.

## Matched 1440 × 900 workload

Every pair shows **checkpoint → Phase 14**. Each row combines the same 16 windows, including first frames, forced camera changes and Journal seeks. Lower counts in the third column mean fewer long frames.

| Browser and preset | FPS | Frames over 25 ms | Draws/frame | Triangles/frame | CPU ms/frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chrome High | 59.19 → 59.04 | 3 → 7 | 243 → 217 | 1,410,755 → 1,053,853 | 5.83 → 6.27 |
| Chrome Medium | 59.29 → 59.39 | 3 → 3 | 236 → 210 | 1,351,566 → 999,550 | 5.74 → 5.96 |
| Chrome Low | 59.24 → 59.39 | 5 → 4 | 196 → 173 | 1,161,186 → 863,428 | 5.61 → 5.45 |
| Firefox High | 53.57 → 56.20 | 114 → 56 | 243 → 217 | 1,410,755 → 1,053,853 | 9.16 → 8.42 |
| Firefox Medium | 57.77 → 57.40 | 27 → 41 | 236 → 210 | 1,351,566 → 999,550 | 8.15 → 7.92 |
| Firefox Low | 57.58 → 58.99 | 35 → 12 | 196 → 173 | 1,161,186 → 863,428 | 7.36 → 6.35 |

| Browser and preset | Entry ready, ms | GPU % | Peak VRAM, MiB | End RSS, MiB |
| --- | ---: | ---: | ---: | ---: |
| Chrome High | 2,652 → 2,813 | 34.8 → 48.2 | 1,848 → 1,382 | 1,933 → 1,925 |
| Chrome Medium | 2,526 → 2,730 | 31.7 → 34.2 | — → 1,268 | 1,922 → 1,965 |
| Chrome Low | 2,421 → 2,690 | 40.1 → 40.2 | 1,688 → 1,241 | 1,933 → 1,921 |
| Firefox High | 2,574 → 2,327 | 43.8 → 43.8 | 1,539 → 1,218 | 1,763 → 1,706 |
| Firefox Medium | 2,382 → 2,340 | 29.8 → 37.2 | 1,183 → 1,060 | 1,744 → 1,712 |
| Firefox Low | 2,467 → 2,178 | 34.5 → 26.3 | 1,134 → 986 | 1,769 → 1,731 |

### High by scene

| Window | Chrome FPS | p95 ms | Max ms | Firefox FPS | p95 ms | Max ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| intro | 52.9 → 53.7 | 16.80 → 16.80 | 150.0 → 133.3 | 48.0 → 52.9 | 33.26 → 17.16 | 200.6 → 133.7 |
| city | 55.4 → 52.7 | 16.80 → 33.40 | 116.7 → 133.3 | 59.2 → 59.2 | 17.16 → 17.14 | 33.3 → 33.2 |
| sprint | 60.0 → 59.3 | 16.70 → 16.80 | 16.8 → 33.4 | 58.1 → 59.3 | 17.16 → 17.16 | 33.4 → 33.2 |
| drive | 59.0 → 59.5 | 16.70 → 16.80 | 50.0 → 33.3 | 50.4 → 57.6 | 33.32 → 17.18 | 82.6 → 33.3 |
| impact | 60.0 → 60.0 | 16.70 → 16.80 | 16.8 → 16.8 | 40.6 → 54.0 | 34.24 → 33.22 | 50.5 → 33.4 |
| rewind | 60.0 → 60.0 | 16.70 → 16.80 | 16.8 → 16.8 | 44.2 → 53.8 | 49.36 → 33.28 | 50.4 → 33.3 |
| launch | 60.0 → 60.0 | 16.70 → 16.80 | 16.8 → 16.8 | 60.0 → 60.0 | 17.16 → 17.16 | 17.2 → 17.2 |
| intercept | 60.0 → 60.0 | 16.70 → 16.70 | 16.8 → 16.8 | 56.4 → 59.4 | 33.22 → 17.18 | 33.4 → 33.4 |
| shower | 60.0 → 60.0 | 16.70 → 16.70 | 16.8 → 16.8 | 60.0 → 60.0 | 17.18 → 17.14 | 17.2 → 17.2 |
| journal-family | 60.0 → 60.0 | 16.80 → 16.80 | 16.8 → 16.8 | 58.7 → 54.0 | 17.24 → 17.22 | 33.3 → 82.8 |
| journal-bunker | 60.0 → 60.0 | 16.70 → 16.70 | 16.7 → 16.8 | 53.0 → 42.9 | 33.20 → 33.76 | 66.7 → 66.7 |
| journal-second | 60.0 → 60.0 | 16.70 → 16.70 | 16.8 → 16.8 | 57.5 → 54.0 | 17.24 → 17.32 | 49.3 → 83.7 |
| journal-sacrifice | 60.0 → 60.0 | 16.80 → 16.70 | 16.8 → 16.7 | 58.7 → 55.1 | 17.20 → 17.16 | 34.2 → 83.7 |
| journal-scientist | 60.0 → 60.0 | 16.80 → 16.70 | 16.8 → 16.8 | 57.5 → 56.2 | 17.18 → 17.18 | 49.3 → 50.3 |
| journal-break-loop | 60.0 → 60.0 | 16.70 → 16.80 | 16.8 → 16.8 | 58.7 → 55.1 | 17.24 → 17.18 | 33.3 → 82.7 |
| journal-humanity | 60.0 → 60.0 | 16.80 → 16.70 | 16.8 → 16.8 | 57.5 → 55.1 | 17.18 → 33.22 | 49.4 → 49.4 |

### Selected CPU costs on High

Mean milliseconds per frame. The street simulation includes traffic decisions and pedestrian behaviour. The crowd and traffic columns measure their render preparation. The renderer column includes WebGL calls. Values of zero can indicate a suspended system or sub-resolution measurement.

| Window | Rapier step | Street simulation | Crowd | Traffic | Renderer |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chrome sprint | 0.08 → 0.07 | 0.67 → 0.39 | 0.47 → 0.45 | 0.05 → 0.04 | 4.01 → 4.18 |
| Chrome drive | 0.13 → 0.16 | 0.56 → 0.45 | 0.10 → 0.13 | 0.06 → 0.05 | 4.07 → 4.99 |
| Chrome impact | 0.00 → 0.00 | 0.15 → 0.13 | 0.04 → 0.04 | 0.08 → 0.04 | 5.67 → 5.18 |
| Chrome intercept | 0.00 → 0.00 | 0.09 → 0.09 | 0.01 → 0.02 | 0.04 → 0.01 | 3.32 → 3.82 |
| Firefox sprint | 0.13 → 0.16 | 0.80 → 0.47 | 0.57 → 0.62 | 0.04 → 0.07 | 5.82 → 6.00 |
| Firefox drive | 0.14 → 0.12 | 1.02 → 0.56 | 0.15 → 0.20 | 0.05 → 0.01 | 8.38 → 6.47 |
| Firefox impact | 0.00 → 0.00 | 0.13 → 0.16 | 0.06 → 0.03 | 0.04 → 0.02 | 10.96 → 7.21 |
| Firefox intercept | 0.00 → 0.00 | 0.09 → 0.10 | 0.03 → 0.03 | 0.03 → 0.01 | 6.71 → 5.86 |

## How to read the measurements

Tested locally on the ASUS Vivobook K3605VC with an Intel Core i5-13420H, NVIDIA GeForce RTX 3050 Laptop GPU with 4 GiB, driver 595.112.13 and Linux. Playwright launched Chrome 158.0.8127.36 with ANGLE OpenGL and Firefox 162.0.1 with WebGL enabled. Firefox masks its renderer string. The machine has an RTX 3050 and the NVIDIA monitor saw load during both runs. Browser animation callbacks measure frame delivery to the application. They do not directly count display scanouts.

- The reference is the Phase 12 and 13 checkpoint `3b8c631`. The comparison uses a single fresh browser per preset, 1440 × 900 CSS pixels at DPR 1, sound on and no video encoder. Runs were serial. The [profiler](../tests/phase-14/profile.mjs) advances 1/60 second per callback to present equivalent frames. The separate production tests use elapsed wall time.
- Each preset includes 1,167 intervals across 16 windows. The introduction starts at 9 seconds. City includes entry, sprint starts at the fountain and runs into its rim, and driving uses the real controls after placing Vale at the car. The impact and rewind use a failed loop. Launch, contact and shower use clock seeks. Each of seven unlocked Journal entries runs for 45 frames at a fixed scene offset. The full campaign was played separately through the route tests.
- FPS is frame count divided by elapsed time, weighted by duration. The 95th percentile is the nearest-rank interval within each scene. The CSV lists the maximum interval and the number over 25 ms. Seeks and initial render costs can dominate short windows. A single pass measures this workload, with no guarantee of a sustained rate on another machine.
- In the [CSV](performance/phase-14.csv), `n` counts samples. `calls` and `tri` are mean renderer submissions per frame, including extra passes. `cpu` is mean main-thread time inside the game step, including WebGL submission and possible driver waits. The remaining timing columns are nested instrumented calls in ms per frame. For example, life includes street simulation. Do not sum them. Empty counters were unavailable or had no call yet. Resource counts are Three.js registrations at the end of each window.
- `ready_ms` measures navigation to the visible entry button on localhost. `gpu_percent` and `peak_vram_MiB` are device-wide mean utilization and maximum reported memory at 500 ms intervals. Chrome Medium's checkpoint peak VRAM sample was invalid and is left blank. The sampler now reads complete lines. `rss_MiB` sums the test process and its descendants at the end. Shared mappings can be counted more than once. These four values apply to the whole run and repeat on its rows.

## Changes and tradeoffs

**Rendering.** The original city submitted distant parked cars and foliage in broad batches, issued separate draws for sign labels and built traffic matrices outside the view. The renderer now keeps the original sign artwork in one atlas draw, partitions dense objects into smaller batches and shares the crowd frustum with traffic and the sea surface. Bounds include displaced cars and shadows. Static batch transforms stay fixed. The existing spatial shadow cache, contact pass and reflection cadence remain. Off-screen ocean geometry can skip its mirror pass. Eleven bloom intermediates no longer need depth buffers.

**Effects and loading.** The renderer prepares the impact and breakup programs together on the linear target. The asteroid reuses noise samples at repeated vertices. Fragment buffers use exact sizes, one-byte cut flags and per-fragment spin values. Interior pixels skip the exterior fracture search. Glow sprites trim transparent corners, smoke retains its original square silhouette and only the active particle range uploads. The pressure shell stops drawing when its fade reaches zero.

**Assets.** The three mandatory GLBs start loading from the HTML. The traffic sedan now shares bit-identical vertices, shrinking from 455,136 to 182,844 bytes (59.8%). Expanded positions, normals and colour data matched the checkpoint byte for byte. The largest remaining model is the approximately 4.2 MiB shared character rig. The roughly 6.4 MiB of textures already use JPEG and the soundtrack and speech use Ogg. Those files retain their original detail and audio timing. No cache format or save migration was introduced.

**Simulation.** A 100 KiB grid conservatively identifies clear static street sweeps. It falls back to Rapier near solid geometry, at gates and outside the map. Dynamic vehicle checks, 30 Hz street simulation and 60 Hz character physics are unchanged. Cars reuse previous poses and the parked Comet footprint. Crowd animation reuses temporary vectors and skips empty uploads. The grid test found no false clears in 25,000 deterministic probes or 106,684 gameplay queries over a full minute. It skipped 83,236 static queries in that minute (78.0%).

## Presets and visual checks

| Preset | Pixel ratio cap | Shadow map | Detail range | Bloom | Reflection refresh near coast | People / cars | Meteor trails |
| --- | ---: | ---: | ---: | --- | --- | ---: | ---: |
| Low | 0.78 | 1024² | 85 m | Off | Every fifth eligible frame | 25 / 12 | 1,024 |
| Medium | 1 | 2048² | 125 m | On | Every other eligible frame | 32 / 15 | 2,304 |
| High | 1.5 | 4096² | 190 m | On | Every other eligible frame | 40 / 18 | 4,096 |

All presets retain FXAA and moving character shadows. High adds scene-wide contact shading. The longer render axis is capped at 2,160 pixels. At DPR 1, High and Medium both render natively. The existing graphics selector and save keys are unchanged.

Eleven paired 1440 × 900 High views covered the city, sprint, driving, impact, rewind, launch and five interception moments including the terrace. The maximum frame-wide mean absolute difference was 0.000205% of the colour range. The meteor shower matched exactly. Matching sample frames do not cover every camera orientation. See [visual notes](VISUAL_REFERENCE.md#phase-14-comparison).

## Regression results

The suites below ran against the updated code. Commands use `node tests/<suite>.mjs` unless a package script is listed. See [testing and reproduction](TESTING.md#phase-14-performance-and-stability).

| Area | Check and result |
| --- | --- |
| Campaign and persistence | `phase-9/campaign` completed Bunker, Family, Scientist, Humanity, Second Chance, Sacrifice and Break the Loop in order. Retries, migration, reload, Classic separation and free exploration passed. `phase-5/gameplay` also passed the Classic routes it exercises. |
| Timer and rewind | `phase-4/gameplay` confirmed a full 60 seconds at 30, 60 and 144 Hz. Pause, blur, interruption, rewind, restoration and saved settings passed. Loop 11 retained the warmed counts of 2 bodies, 1,107 colliders, 198 geometries, 64 textures and 85 programs. |
| City and vehicles | `phase-6/city-life`, `phase-7/contacts` and `phase-11/collisions` passed. The collision suite covered sprint contacts, emergency exit, wall and chain impacts, head-on and side hits, family contact, rewind and crossings. All nine fixtures kept 2 bodies and 1,107 colliders. |
| Missile and breakup | `phase-13/verify` checked five contacts, flash and shake reduction, mute, fragment timing, trail budgets, skip and restart. Maximum sampled contact gap was 4.24 × 10⁻¹⁴ m. Seven playbacks stabilized at 194 geometries, 63 textures, 84 programs, 2 bodies and 1,107 colliders. `phase-7/geometry` measured 183 warmed geometries and exactly 13 additional hull geometries across four launches. Different views register different assets. |
| Introduction and Journal | `phase-10/playback` passed ten subtitle cues, skip, natural completion, pause, volume, mute, audio requests and cleanup. `phase-9/production` and `phase-13/production` passed in Chrome and Firefox. The campaign startup and Journal screenings retained save isolation. |
| City rendering | `npm run test:browser` passed without warnings or errors. Downtown and waterfront both ran at 60 FPS with p95 of 16.8 and 16.7 ms respectively. |
| Assets and physics | `phase-14/views`, `phase-14/grid` and `phase-14/geometry` produced the visual, sweep and vertex comparisons above. |
| Settings and shadows | `phase-14/settings` cycled all three presets five times at DPR 2. The canvas and composer agreed at 780 × 468, 1000 × 600 and 1500 × 900. Population, FXAA, bloom, shadow maps and saved preferences passed. Resource counts repeated on the final cycles. `phase-7/shadows` observed zero stationary atlas updates, one on crossing and another on returning. |
| Extended play | `phase-9/profile` checked 32 signal cycles in free exploration through 576 simulated seconds. The maximum vehicle step was 0.357 m. All four samples had 154 geometries, 61 textures and 83 programs. |
| Production and build | `phase-14/production` used real keyboard events on both builds and both browsers. `phase-14/loading` passed all 16 entry checks. `npm run test:player` passed movement, collision and jumping. `npm run build` passed strict TypeScript and Vite production bundling. |

## Recording

[Watch the performance demonstration](recordings/phase-14-performance.mp4) · [Capture script](../tests/phase-14/record.mjs) · [Credits](ASSET_LICENSES.md#phase-14)

The 27.48-second MP4 uses the Chrome High game canvas at 1440 × 900 with H.264 and 48 kHz stereo AAC. It follows Vale from a park sprint to boarding and driving the Comet, then impact, time reversal and respawn. The capture places Vale beside the car at the first cut and advances the game clock during the “Final two seconds” card. Controls, collisions, animation and the rendered events use the game engine. The capture includes the game’s flash layer, a small performance overlay and the existing Web Audio mix with fades at the jump and end. It omits the regular HTML HUD.

The FPS overlay counts rendered game frames over approximately half a second. The draw count comes from the current frame. The game produced 1,569 frames in the live sections. The browser recorder retained 1,445 frames including the title card. The MP4 preserves all 1,445 recorded timestamps exactly, averaging 52.6 encoded frames per second across the entire clip. The only interval longer than 80 ms was the intentional 1.134-second title hold. Both streams start at zero and differ in length by 17 ms. Decoded peak audio was −5.0 dBFS. The capture ran separately from profiling.
