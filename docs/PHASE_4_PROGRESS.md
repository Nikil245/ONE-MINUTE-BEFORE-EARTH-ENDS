# Phase 4 · Time loop

- [x] Inspect approved build, reference, route measurements and regression requirements on `phase-4-time-loop`.
- [x] Connect the active clock, pause, reset, persistent discovery, terminals and ending.
- [x] Add the asteroid, environmental progression, reversible damage and cinematic cameras.
- [x] Add sound, accessibility settings and respawn animation.
- [x] Verify failure, retries, replay, both mission routes, performance and earlier suites.
- [x] Review footage, stills and documentation.

## Play

Run north around the fountain and past the Comet. Follow Park North east to Meridian Research. Press **E** at the tracking kiosk to learn the code, then follow the marker west to Coastal Defense and press **E** at Launch Control. The code survives a failed loop. Both terminals are on the public pavement. If driving, stop and get out to use them.

The first full sprint took 21.03 s to reach Meridian and 51.58 s for both kiosks. With the code already known the retry reached Coastal in 20.93 s. These times use guided inputs on the live walking controller. A walking-speed route will take longer.

**R** restores the player and car within the current minute. **Space** skips repeated rewinds. **Enter** or **Play again** starts a new run after the ending. Settings include separate options for shake and flashes.

## Gallery

[Watch the 67-second gameplay recording with sound](recordings/phase-4.mp4)

Chrome captured the WebGL view and live HUD at 1280 × 720. The route uses scripted movement, camera and E inputs. The footage omits three stretches of street travel. The last countdown, impact, reversal, wake sequence and interception play at normal speed. The same Web Audio code renders the sound offline against the captured frames.

| | |
| --- | --- |
| [![Park](screenshots/phase-4/01-park.jpg)](screenshots/phase-4/01-park.jpg) | [![Research](screenshots/phase-4/02-research.jpg)](screenshots/phase-4/02-research.jpg) |
| [![Authorization](screenshots/phase-4/03-authorization.jpg)](screenshots/phase-4/03-authorization.jpg) | [![Asteroid](screenshots/phase-4/04-asteroid.jpg)](screenshots/phase-4/04-asteroid.jpg) |
| [![Countdown](screenshots/phase-4/05-countdown.jpg)](screenshots/phase-4/05-countdown.jpg) | [![Shockwave](screenshots/phase-4/06-shockwave.jpg)](screenshots/phase-4/06-shockwave.jpg) |
| [![Collapse](screenshots/phase-4/07-collapse.jpg)](screenshots/phase-4/07-collapse.jpg) | [![Rewind](screenshots/phase-4/08-rewind.jpg)](screenshots/phase-4/08-rewind.jpg) |
| [![Restoration](screenshots/phase-4/09-restoration.jpg)](screenshots/phase-4/09-restoration.jpg) | [![Memory](screenshots/phase-4/10-memory.jpg)](screenshots/phase-4/10-memory.jpg) |
| [![Retry](screenshots/phase-4/11-retry.jpg)](screenshots/phase-4/11-retry.jpg) | [![Defense](screenshots/phase-4/12-defense.jpg)](screenshots/phase-4/12-defense.jpg) |
| [![Launch](screenshots/phase-4/13-launch.jpg)](screenshots/phase-4/13-launch.jpg) | [![Approach](screenshots/phase-4/14-approach.jpg)](screenshots/phase-4/14-approach.jpg) |
| [![Interception](screenshots/phase-4/15-interception.jpg)](screenshots/phase-4/15-interception.jpg) | [![Saved](screenshots/phase-4/16-saved.jpg)](screenshots/phase-4/16-saved.jpg) |

## Measurements

Chrome on the RTX 3050 4 GB Laptop GPU, High preset, 1440 × 900, 60 Hz display clock. Fixed-input playback sampled 1,830 animation frame intervals. The camera moves between shots, so the draw counts are scene totals. Capture and profiling ran separately.

| Segment | Frames | FPS | p95 | Mean draw calls |
| --- | ---: | ---: | ---: | ---: |
| Fountain | 150 | 60.0 | 16.8 ms | 280 |
| Smoke and asteroid | 180 | 60.0 | 16.8 ms | 283 |
| Last five seconds | 300 | 60.0 | 16.7 ms | 284 |
| Impact | 216 | 60.0 | 16.8 ms | 284 |
| Reversal | 384 | 60.0 | 16.7 ms | 278 |
| Wake | 120 | 60.0 | 16.8 ms | 214 |
| Interception | 480 | 60.0 | 16.7 ms | 263 |

Each segment measured 16.8 ms at p99. After warm-up the repeated interruption test held steady at two bodies, 1,094 colliders, 45 textures and 54 shader programs, with no growth in geometry count or sound graphs. The video decodes to 2,010 H.264 frames with 48 kHz AAC. Its audio peaks at −5.4 dBFS.

## Scope and limits

- The impact camera cuts to the same section of downtown from any location. Six tower assemblies tilt and compress on timed tracks. Their collision volumes stay in place while control is suspended. The player and Comet reset after the world reverses.
- Smoke uses layered billboards. Glass and debris use approximate paths. The interceptor launch uses a cinematic flight path and the existing exterior silo.
- The city can occlude the asteroid. Hold L while standing still or look north along Bridge Avenue. The directional alert covers off-screen directions.
- Timing and resource measurements cover short local Chrome runs. Long sessions, other browsers and other GPUs remain unverified. If browser storage is disabled, discoveries last for the current session.

## Verification log

- The first Phase 4 pass verified clock boundaries at 30, 60 and 144 Hz, pause and resume, interrupted entry, driving, exit, running and jumping, reversible window transforms, loop memory, two winning routes, replay, audio cleanup and stable resource counts. No live warnings or errors were observed.
- Strict TypeScript and Vite production build passed. Development and preview browser tests, Phase 2 player checks, Phase 2.7 repairs including 180 jump timings, and all 56 independent vehicle tests passed. The approved Comet export and production model compare byte for byte.
- Independent city QA passed 40/40 with the preview enabled. The expanded Phase 4 suite logged 78 passing assertions. It accepted an authorized launch with 1 ms remaining, rejected launch at zero, reloaded saved progress and checked muted audio, reduced flashes, reduced shake and 50/100/150 ash instances on Low/Medium/High. Browser, preview, city, vehicle and loop runs reported no console errors or warnings.
- Reproduction commands are in [Testing](TESTING.md). See [architecture](ARCHITECTURE.md#the-60-second-loop) for time sampling, audio and damage restoration. No additional ending or interior is included.
- The separate 60-second free-camera traversal passed with 60 FPS and 16.7 ms p95 on all three laps. The first two laps used 181 geometries and 51 programs. The final lap included the late effects and reached 184 geometries and 53 programs. Textures held at 45. The warmed ten-cycle test held at 193 geometries throughout its measurement window.
