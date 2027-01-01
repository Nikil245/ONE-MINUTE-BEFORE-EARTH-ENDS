# Phase 9 — Story campaign

## 1 · State and progression

Added ordered objectives and action gates around the seven existing mission handlers. Story uses t60.campaign.v1 with separate dialogue and street memories. Classic retains its existing keys and migration. Only the first reversal or the required ending advances the chapter. Reload resumes at the beginning of the current attempt with discoveries intact. A pending victory counts the next loop once on continue. TypeScript passed. Next up are mode selection and guidance.

## 2 · Menu and Journal

Added Story selection, Classic entry, a locked exploration option, a title-screen Journal switch, chapter timeline, separate ending gallery and automatic destination changes at mission interactions. TypeScript passed. Next up are transitions and narration.

## 3 · Chapter transitions

Added eight short, skippable chapter cards and original Vale lines using the existing local Kokoro model and cached recordings. Vale explains how the active anchor returns his memories, including his death in an alternate timeline. The chapter cards use the existing speech, subtitle and head animation paths. TypeScript passed. Next up are the finale and untimed play.

## 4 · Tomorrow

Extended the Story finale with a running clock past zero, the reunited family at the quay, a peaceful park shot and credits. Free Exploration uses the existing player and vehicle controllers with no deadline. Civilian simulation carries positions and contacts across repeated signal cycles. Production build passed. Next up are campaign, reload, browser and regression checks.

## 5 · Verification

[Main menu](screenshots/phase-9/menu.jpg) · [Chapter 1](screenshots/phase-9/chapter-1.jpg) · [Chapter 5 Journal](screenshots/phase-9/journal.jpg) · [Objective and minimap](screenshots/phase-9/objective.jpg) · [Final briefing](screenshots/phase-9/chapter-7.jpg)

[![The city after the final launch](screenshots/phase-9/tomorrow.jpg)](screenshots/phase-9/tomorrow.jpg)

[Family at the quay](screenshots/phase-9/quay.jpg) · [Park](screenshots/phase-9/park.jpg) · [Credits](screenshots/phase-9/credits.jpg) · [Free Exploration](screenshots/phase-9/exploration.jpg)

### Campaign results

The [campaign test](../tests/phase-9/campaign.mjs) completed the prologue and all seven chapters in order using keyboard and mouse events, Rapier and the existing route drivers in Chrome. It advanced simulation at 60 Hz for traversal and stepped past idle waits. The times below measure active gameplay in the successful attempt up to the decisive interaction. Earlier attempts, introductions and ending cinematics are excluded.

| Chapter | Required discovery or action | Active seconds |
| --- | --- | ---: |
| Prologue · The First Impact | Witness impact and reversal | 60.00 |
| 1 · Beneath the City | Find 7304, enter the vault and obtain the schematic | 39.40 |
| 2 · The Last Family | Meet and escort Nora, Sam and Ellie into the vault | 46.02 |
| 3 · The Scientist | Recover the ID, reach B1 and read the personal log | 26.80 |
| 4 · Humanity Saved | Acquire 4917 and launch the interceptor | 51.52 |
| 5 · Second Chance | Record and compare across two loops, align and confirm | 31.77 |
| 6 · The Sacrifice | Charge, select manual stabilization and stay at the console | 36.37 |
| 7 · Break the Loop | Disable Chronos and launch on foot | 58.38 |

- The run reloaded in every chapter. Each introduction preserved the full 60 seconds. An extra failed bunker attempt and a missed launch with the anchor offline both preserved the current chapter. Shutdown was rejected before Chapter 7. This run took 12 loops including deliberate failures. Progress has no prescribed loop count.
- A title-screen replay of the first impact after a mid-victory save returned to the Journal without granting another attempt. Continue Story counted the next attempt once. The old unversioned Classic bunker unlock survived Story completion. Story started with zero endings.
- The Journal percentage weights the prologue and each chapter equally. Five of eight completed rounds to 63%. The ending collection tracks seven unlocks separately.
- Free Exploration was disabled before the final victory, worked directly from the credits and remained unlocked after reload. The test continued past 65 seconds without a countdown. During review, the street dialogue cutoff was adjusted so the first asteroid warning cannot play in the surviving city.
- Chrome 158.0.8127.36 and Firefox 162.0.1 passed the [production Story smoke test](../tests/phase-9/production.mjs). Both showed subtitles, held the clock during the opening card, resumed automatically and on Space, switched Journal collections and reloaded the saved prologue. The production build excluded development hooks.

### Regression coverage

The city suite passed 40/40 and the vehicle suite passed 56/56. The Comet GLB checks passed 29/29. The player, repairs, city life, Phase 4 gameplay, Phase 5 original endings and regression, browser inspection and Phase 7 checks passed. The latter cover braking, contacts, recovery, gestures, shadows, traffic obstruction, minimap and voice playback. The independent Phase 4 suite recorded 54 passes and two warnings with zero failures. A synthetic 75-second update crosses multiple clock phases, and the development F2 camera can fly through walls. Normal frame updates cap elapsed time at 250 ms. F2 is distinct from unlocked Free Exploration.

All seven Classic endings passed the controller routes. The Phase 8 story, choices, save, crossings and route checks passed, including all nine family departure times, the escort reset, failed alignment and manual hold. Both production browsers decoded the 100.641-second voice bank and passed the Classic selection, subtitle and memory checks. Blender reimport passed 10/10. The Comet source and exported mesh each have 18,870 triangles.

### Performance and stability

Chrome used ANGLE OpenGL on the NVIDIA GeForce RTX 3050 Laptop GPU with 4 GB VRAM. The live Classic production runs used High at 1440 × 900 and started with the prerequisite discoveries. The on-foot test replayed timed input. The Comet test steered from the visible HUD. Both earned Break the Loop before impact.

| Live production route | Time to launch | Mean FPS | P95 frame interval |
| --- | ---: | ---: | ---: |
| On foot | 58.25 s | 59.99 | 16.8 ms |
| Comet | 50.28 s | 60.00 | 16.8 ms |

The extended stress suite passed 20/20 reversals, 12/12 interrupted vehicle transitions and 10/10 victories. Warm-up and final counts matched at 251 geometries, 64 textures, two physics bodies, 1,107 colliders and 33 listeners. The geometry probe counted 238 before first displaying the interceptor, then 251 on each of four launches. All 13 additions belonged to the original interceptor. The program count went from 84 to 85 and the cumulative audio creation counter increased by 20. The audio buses ended silent. The [previous investigation](PHASE_8_PROGRESS.md#performance-and-resource-stability) traced those patterns to first vehicle use and transient voice sources.

The [Phase 9 profile](../tests/phase-9/profile.mjs) sampled 600 presentation intervals in each scene after 30 warm-up frames. The prologue and Free Exploration both averaged 60.00 FPS on High at 1440 × 900. P95 was 16.8 ms and 16.7 ms respectively. The exploration sample used a completed-save fixture. A separate accelerated check crossed 32 signal cycles over 576 simulated seconds. The maximum vehicle displacement across a boundary was 0.357 m in 1/30 second. At cycles 8, 16, 24 and 32 the same park view held 202 geometries, 61 textures and 78 programs. This view does not load all the assets used by the full stress route.

Production preset samples averaged 60 FPS on Low, Medium and High. Development samples of the last five seconds averaged 58.1, 59.5 and 59.5 FPS respectively. The extended stress and preset run reported zero console errors, warnings, page errors or failed requests. The measurements support the 60 FPS target on this laptop, with occasional longer frames. They do not establish a locked rate on every route or machine.

### Reproduction

Run `npm run build`, start Vite on 5173 and serve the preview on 4173. The browser tests require Chrome and the Playwright Firefox binary. Use a fresh browser context for each run.

```sh
node tests/phase-9/campaign.mjs
node tests/phase-9/production.mjs
node tests/phase-9/profile.mjs
SKIP_SESSION=1 node tests/gemini-phase4-qa/phase4-stress-perf.mjs
```

Set `OUT=docs/screenshots/phase-9` on the campaign command to refresh the gallery. The captures finish CSS entrance fades for readability. No gameplay recording was generated.

### Limits

- Save data is local to the browser and origin. Reload resumes the current chapter at the park, with knowledge retained. It does not restore a vehicle in motion or a partially completed escort. Without storage, progress lasts for the session.
- Full campaign traversal was tested in Chrome with controlled simulation steps. The production tests in both browsers cover a smaller set of live interactions. The final sprint leaves little margin on foot.
- Speech uses the existing synthesized voices, head poses and subtitles. No facial lip sync or new music was added. The peaceful city reuses existing street routes and character rigs.

See [architecture](ARCHITECTURE.md#phase-9-campaign) and [asset credits](ASSET_LICENSES.md#phase-9).
