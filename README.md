# T−60

**One Minute. Infinite Possibilities.**

[![T−60 live title screen](docs/screenshots/title.jpg)](docs/screenshots/title.jpg)

**Phase 14 • Performance and stability.** The city renders fewer off-camera vehicles and trees, and street traffic can skip collision queries on clear ground. [Gameplay with live counters](docs/recordings/phase-14-performance.mp4) · [Browser results and regression tests](docs/PHASE_14_PROGRESS.md) · [Measurements by scene and preset](docs/performance/phase-14.csv)

**Phase 13 • Cinematic interception.** Humanity Saved and Break the Loop now share a 12-second launch, impact, breakup and meteor shower. Press **Space** to skip. Replay unlocked endings in the Discovery Journal. [Gameplay with sound](docs/recordings/phase-13-asteroid-destruction.mp4) · [Before and after, performance and verification](docs/PHASE_13_PROGRESS.md)

**Phase 12 • Official gameplay trailer.** [Watch the 68-second trailer](docs/recordings/t60-official-trailer.mp4) · [Thumbnail](docs/recordings/t60-official-trailer-thumbnail.jpg) · [Production report](docs/PHASE_12_PROGRESS.md)

**Phase 11 • Driving and collisions.** Press **E** while driving to brake and exit. Press **E** again or make a fresh accelerator or reverse input to cancel. The driver checks both sides before opening a door. Parked cars can shift on impact and traffic yields to people on foot. [Gameplay comparison and tests](docs/PHASE_11_PROGRESS.md) · [Driving video](docs/recordings/phase-11-driving.mp4)

**Phase 10 • One minute before Earth ends.** Select **New Story** to watch the 45-second opening before the playable prologue. **Watch Introduction** plays it from the title screen and returns there without changing a save. Press **P** to pause or resume, **Space** or **Escape** to skip, and **Tab** for settings. Intro music and narration have their own volume sliders. The minute begins after the prologue card closes.

[Watch the opening with sound](docs/recordings/phase-10-intro.mp4) · [Opening gallery and verification](docs/PHASE_10_PROGRESS.md)

**Phase 9 • Story campaign.** Choose **New Story** for a prologue and seven connected chapters. The first impact is part of the story. Each new chapter opens with a short introduction. Press **Space** to skip it. You still have the full minute. **J** opens the chapter timeline, current requirements, memories and unlocked cinematics. The gold marker and minimap update as you make discoveries.

**Continue Story** starts the current chapter from the park with your knowledge intact. Failed attempts have no limit. After the credits, **Free Exploration** opens the surviving city without a countdown. **Classic Mode** keeps your previous saves and all seven nonlinear routes. You can switch between the two collections in the title-screen Journal. New Story replaces only Story progress after confirmation.

[Menu](docs/screenshots/phase-9/menu.jpg) · [Chapter introduction](docs/screenshots/phase-9/chapter-1.jpg) · [Campaign and verification • spoilers](docs/PHASE_9_PROGRESS.md)

**Phase 8 • Classic story and choices.** Someone at the park bench knows you. Talk to him early, follow the family’s call in Residential, or look for another way to save the city. Press **J** and choose a lead under **Possibilities**. The map and gold marker follow your choice. The minute pauses while you read. Voices share the existing subtitle and volume settings.

[Open the spoiler-free Journal](docs/screenshots/phase-8/choices.jpg) · [Rescue gameplay](docs/recordings/phase-8-family.mp4) · [Research gameplay](docs/recordings/phase-8-second.mp4) · [Secret route • spoilers](docs/recordings/phase-8-sacrifice.mp4) · [Routes, endings and results • spoilers](docs/PHASE_8_PROGRESS.md)

**Phase 7 adds voices, street broadcasts and a live minimap.** Stay near the fountain for the start of the minute to hear the same conversation recur. Press **J** to review what you overheard or **M** to see the city. The amber diamond follows your current objective. The red car marks the parked Comet.

[Watch 89 seconds of gameplay with stereo sound](docs/recordings/phase-7.mp4) · [Phase 7 gallery and test results](docs/PHASE_7_PROGRESS.md)

**Phase 6 brings the streets to life.** Watch the park and the crossings as the countdown changes. Graphics presets adjust the population from 25 pedestrians and 12 cars to 40 pedestrians and 18 cars.

[Watch the city and reversal](docs/recordings/phase-6.mp4) · [City life gallery and results](docs/PHASE_6_PROGRESS.md)

**Seven endings are playable, including the original four.** Press **J** to open the Discovery Journal, follow a lead or start a fresh adventure. Each discovery survives the next impact. Unseen endings stay hidden until you find them.

[Phase 5 routes, gameplay recordings and tests • spoilers](docs/PHASE_5_PROGRESS.md) · [Preview the journal](docs/screenshots/phase-5/unexplored.jpg)

**Your first Classic loop**

You have 60 seconds from the moment you take control. Pass the fountain, turn east at Park North and use **E** at the Meridian Research kiosk. The defense code stays with you when time reverses. Reach Coastal Defense to the west and press **E** at the launch kiosk before impact.

[Watch failure, reversal and victory](docs/recordings/phase-4.mp4) · [Phase 4 gallery, routes and results](docs/PHASE_4_PROGRESS.md)

The red Comet V2 is parked by the north gate. Press **E** beside the driver door, then press **E** again near the destination to brake and get out before using the terminal. Both objectives are also reachable on foot.

[Watch the continuous drive](docs/recordings/phase-3b.mp4) · [Gameplay gallery and measurements](docs/PHASE_3B_PROGRESS.md)

[Watch the 26-second gameplay capture](docs/recordings/phase-2-gameplay.mp4) · [Character and animation review](docs/PHASE_2.md)

[![The player at Central Park](docs/screenshots/phase-2/01-fountain.jpg)](docs/screenshots/phase-2/01-fountain.jpg)

[Phase 2.7 repairs and gallery](docs/PHASE_2_7.md) · [Watch the collision checks](docs/recordings/phase-2-7.mp4)

## Run locally

Use a modern WebGL2 desktop browser. The development tools were tested with Node 20.20.2 and npm 10.8.2. Dependencies are installed in the current workspace. From a fresh checkout run `npm ci` once.

```sh
npm run dev
```

Open [localhost on port 5173](http://localhost:5173/) and choose **New Story**, **Continue Story** or **Classic Mode**. The browser loads every game asset from the local origin. There are no sign-ins or paid services. If another process uses 5173, follow the URL printed by Vite.

| Control | Action |
| --- | --- |
| Enter | Start the highlighted mode or skip the city fly-in |
| Space | Skip intro or jump when grounded |
| W A S D | Jog relative to the camera |
| Ctrl or C + W A S D | Hold for a precision walk. Use C if your browser reserves Ctrl+W to close the tab. |
| L | Hold while standing to look up |
| Shift | Sprint or fly faster |
| Mouse | Rotate. Click to recapture after Escape, or drag if pointer lock is unavailable. |
| F2 in development | Toggle flight and return to the player position |
| E | Use a terminal, enter the Comet, brake to exit or cancel an exit request. If the driver door is blocked, use the passenger side for the return trip. |
| Q / F at the trajectory screen | Adjust the phase. Use E to check, activate and confirm. |
| X when prompted in B1 | Select or cancel manual stabilization. The central console asks for a separate confirmation. |
| Watch again | Replay the current ending. On foot or after an ending, Journal → Watch plays any unlocked ending. Space returns to the Journal. |
| W / S in car | Accelerate / brake, then hold to reverse |
| A / D · Space in car | Steer · Handbrake |
| Mouse · F · H in car | Orbit · Toggle headlights · Hold horn |
| E or Space / Q | Ascend / descend in flight |
| F3 in development | Show rendering stats, animation state and clip, speed, ground contact, distances and positions |
| R | Return the player and Comet to their Central Park spawns without extending the clock |
| Space during a successful interception | Skip to the result. During a Journal replay, return to the Journal. |
| Space during a repeat rewind | Skip to the fountain |
| Enter after an ending | Advance the Story or retry. In Classic Mode, replay from Loop 01. Restart mission resets launch authorization after Humanity Saved. Continue with memories keeps the current discoveries and increments the loop. |
| J | Pause to review Story chapters or Classic leads. Clearing Classic progress requires confirmation. |
| M | Switch between local map and city overview. You can also click the map with the pointer unlocked. |
| Tab | Adjust graphics, sensitivity, sound, voice volume, subtitles, minimap, camera shake and flashes. |

Follow the north walk past the coupe to Bridge Avenue. Go east on Park North for Meridian Research or west for Coastal Defense. Find houses in the south and the promenade around the perimeter. Look for a way into the secured research facility. The far shore is scenery, and the playable bridge ends at a road closure.

## Build and verify

```sh
npm run typecheck
npm run build
npm run preview
```

Preview serves `dist/` at [port 4173](http://localhost:4173/). Use an HTTP server for modules and assets. The game needs no browser extension or installation. Production excludes Gemini reference media, debug controls and QA hooks. The lab photographs, flashbacks and Journal artwork use local gameplay captures.

With the dev server running, the following commands use Playwright Core and a local Chrome binary. Set `CHROME` to your browser path if it differs from `/usr/bin/google-chrome`. The default QA URL is `http://127.0.0.1:5173/`. Use `STILLS=1 npm run test:player` to refresh the Phase 2 gallery. `T60_STILLS=/tmp/city npm run test:browser` sends the wider city checks to a separate directory and preserves the Phase 1 gallery.

```sh
npm run test:browser
npm run test:player
node tests/gemini-vehicle-qa/run-all.mjs
WITH_PREVIEW=1 node tests/gemini-qa/run-all.mjs
node tests/phase-4/gameplay.mjs
node tests/phase-6/city-life.mjs
node tests/final-qa/verify-endings-and-life.mjs  # Original four routes in real time, both servers
node tests/final-qa/cross-browser-prod.mjs
SESSION_SECONDS=100 node tests/gemini-phase4-qa/phase4-stress-perf.mjs  # Both servers, idle GPU
node tests/phase-8/story.mjs
node tests/phase-8/choices.mjs
node tests/phase-8/save.mjs
node tests/phase-8/crossings.mjs
node tests/phase-8/production.mjs # Production preview on 4173 with Chrome and Playwright Firefox
node tests/phase-8/profile.mjs # High preset, idle GPU
node tests/phase-8/verify.mjs family reset second sacrifice witness
LIVE=1 node tests/phase-8/verify.mjs second family sacrifice
node scripts/record-story.mjs family second sacrifice  # Refresh Phase 8 media with FFmpeg
node scripts/record-city.mjs  # Refresh Phase 6 media only
node tests/phase-5/gameplay.mjs
node tests/phase-5/regression.mjs
node tests/phase-5/preview.mjs  # Preview on 4173
node tests/phase-5/production-route.mjs  # Both servers, steady 60 Hz
node tests/phase-5/profile.mjs  # Scene timings with an idle GPU
node scripts/record-endings.mjs  # Replaces Phase 5 recordings only
node scripts/profile-loop.mjs
node scripts/record-loop.mjs  # Replaces Phase 4 capture and gallery
node scripts/profile-vehicle.mjs
node scripts/record-vehicle.mjs  # Requires FFmpeg
npm run profile:player
npm run test:traverse
npm run record:player  # Requires FFmpeg with libx264 and AAC
```

With the production preview running, use `PREVIEW=1 T60_URL=http://127.0.0.1:4173/ npm run test:browser` for a smoke test. `npm run vehicles` regenerates the background sedan only. The legacy generator writes its optional coupe to `interim-comet.glb`. Promote Comet V2 by copying `art/vehicles/comet-v2.glb` to `public/models/vehicles/comet.glb`.

## Review gallery

See [Phase 2](docs/PHASE_2.md) for the protagonist and movement. The following captures preserve the approved Phase 1 city.

| Opening | Exploration | Districts |
| --- | --- | --- |
| [Aerial city](docs/screenshots/aerial-city.jpg) | [Fountain at spawn](docs/screenshots/central-park.jpg) | [Meridian Research](docs/screenshots/research-facility.jpg) |
| [Park descent](docs/screenshots/park-descent.jpg) | [Street and coupe](docs/screenshots/street-level.jpg) | [Coastal Defense](docs/screenshots/military.jpg) |
| [Golden-hour skyline](docs/screenshots/golden-hour-skyline.jpg) | [Downtown](docs/screenshots/downtown.jpg) | [Residential](docs/screenshots/residential.jpg) |
| [Title](docs/screenshots/title.jpg) | [Waterfront and bridge](docs/screenshots/waterfront-bridge.jpg) | [Reference comparison](docs/VISUAL_REFERENCE.md) |

## Project guide

- [Architecture and coordinates](docs/ARCHITECTURE.md)
- [Frame study and visual revisions](docs/VISUAL_REFERENCE.md)
- [Local assets, authors and licenses](docs/ASSET_LICENSES.md)
- [Verification and measurements](docs/TESTING.md)
- [Open review items and future milestones](docs/DEVELOPMENT_ROADMAP.md)
- [Contributor instructions](AGENTS.md)

The runtime uses Three.js 0.180.0, Rapier 0.20.0, GSAP 3.15.1 and local Fontsource packages for Manrope and Barlow Condensed. Vite 7.3.8, TypeScript 5.9.3 in strict mode, Three.js type definitions and Playwright Core 1.66.1 support development. The lockfile records exact versions.
