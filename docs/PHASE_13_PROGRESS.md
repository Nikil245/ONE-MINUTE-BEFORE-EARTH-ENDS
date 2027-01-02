# T−60 · Phase 13 · Cinematic asteroid destruction

[Watch the gameplay recording with sound](recordings/phase-13-asteroid-destruction.mp4) · [Full gallery](screenshots/phase-13/) · [Asset credits](ASSET_LICENSES.md#phase-13) · [Reproduction steps](TESTING.md#phase-13-interception)

The 16-second capture follows Vale from the street to Coastal Defense in Classic Mode. He launches at 51.60 seconds of play, with 8.40 seconds remaining. The HUD reads **00:09** because it rounds up. Launch saves the outcome and stops the countdown. The complete 12-second interception starts at 00:02.60 in the video, followed by the Humanity Saved panel.

## Before and after

These pairs show equivalent moments from the original and revised sequences. Both use the same 36-second launch fixture and the High preset. The timing of each shot changed. Select a frame to see it at 1920 × 1080.

| Moment | Original | Phase 13 |
| --- | --- | --- |
| Launch | [![Original launch](screenshots/phase-13/before-launch.jpg)](screenshots/phase-13/before-launch.jpg) | [![Revised launch](screenshots/phase-13/launch.jpg)](screenshots/phase-13/launch.jpg) |
| Approach | [![Original approach](screenshots/phase-13/before-approach.jpg)](screenshots/phase-13/before-approach.jpg) | [![Revised approach](screenshots/phase-13/approach.jpg)](screenshots/phase-13/approach.jpg) |
| Impact | [![Original impact](screenshots/phase-13/before-impact.jpg)](screenshots/phase-13/before-impact.jpg) | [![Revised impact](screenshots/phase-13/impact.jpg)](screenshots/phase-13/impact.jpg) |
| Breakup | [![Original breakup](screenshots/phase-13/before-breakup.jpg)](screenshots/phase-13/before-breakup.jpg) | [![Revised breakup](screenshots/phase-13/breakup.jpg)](screenshots/phase-13/breakup.jpg) |
| Shower | [![Original shower](screenshots/phase-13/before-shower.jpg)](screenshots/phase-13/before-shower.jpg) | [![Revised shower](screenshots/phase-13/shower.jpg)](screenshots/phase-13/shower.jpg) |
| Relief | [![Original relief](screenshots/phase-13/before-relief.jpg)](screenshots/phase-13/before-relief.jpg) | [![Revised relief](screenshots/phase-13/relief.jpg)](screenshots/phase-13/relief.jpg) |

[Ignition in the recorded run](screenshots/phase-13/ignition.jpg) · [Missile at the surface](screenshots/phase-13/contact.jpg) · [Fracture front](screenshots/phase-13/fracture.jpg)

## Sequence

| Seconds after authorization | Picture and sound |
| --- | --- |
| 0–2 | Doors retract. Fifteen small ignition glows sit above the pad. Filtered engine noise, rising smoke, heat shimmer and a slight shake follow the launch. |
| 2–5.2 | The camera follows the interceptor, then cuts to the side as the missile slows. The roar falls away before contact. |
| 5.2–6 | The nose reaches a point raycast against the rotated, displaced mesh. A sharp crack accompanies the surface jet. Bright seams spread from the strike into the still-visible rock. |
| 6–8 | A deeper blast with a 42 Hz foundation and upper harmonics accompanies the separation of 68 irregular pieces. Hot interior faces cool as a pressure front crosses the dust. |
| 8–10 | Sparks and burning trails pass above the skyline. The particles fade in the air and never apply damage or collisions. |
| 10–12 | The light returns to gold. Vale watches the city from the terrace as the surf returns. |

The original outer triangles remain on the separated pieces. One batched mesh carries their motion and rotation. A second instanced draw carries 4,096 trails on High, 2,304 on Medium and 1,024 on Low. Smoke and fire reuse the existing particle pools. Smoke uses textured billboards. The shockwave and localized blur use screen-space effects.

Humanity Saved ends at 12 seconds. Break the Loop continues into the existing lab and terrace sequence, with the Story epilogue intact. Its total is 20.55 seconds in Classic and 28.55 in Story. Space skips to the result or returns to the Journal during a screening. Second Chance and The Sacrifice keep their deflection paths. No prerequisites, saves or playable time limits changed.

## Recording verification

The background capture completed after the ignition correction. The [recorder](../tests/phase-13/record.mjs) drove the existing game controllers, advanced one 1/60-second tick per image and rendered the game audio graph offline. The final hold is the game's result panel. The recording rate is independent of real-time browser performance.

- H.264, 1920 × 1080, 60 fps, 960 frames, 24.56 Mb/s. AAC stereo, 48 kHz, 254 kb/s. Both streams start at zero and last 16.000 seconds. File size is 49,656,434 bytes.
- Decoded the entire MP4 and inspected eight consecutive sheets containing every frame. Checked enlarged ignition and contact frames separately. The earlier straight edge through the glow is gone. The nose stays visible through contact, the split exposes irregular inner faces, the trails fade and the city remains intact. The first 876 source frames, through the start of the result panel, have distinct hashes.
- Listened to the full export and a band-limited mono check of the explosion. Vale's line is intelligible over the ignition. The pause, strike, secondary blast and wind return are distinct. The first transient above −24 dBFS after the pause occurs at 7.784 seconds, within one frame of the flash at 7.800. The deeper blast starts around 8.58 seconds. Integrated loudness is −18.7 LUFS and true peak is −1.9 dBTP. The mono check approximates smaller speakers. Physical headphone and laptop playback were not tested.
- MP4 SHA-256 is `7a7be3c9c551868922081358363a8105521905ce746b312a7f195a713a9e059d`.

## Performance

The Journal reuses the current street positions during the interception. This removes a 1,080-tick traffic simulation jump on opening a title-screen replay. The renderer prepares the asteroid shaders for its linear render target before the shot. A returning player can load the sound while choosing a screening.

Measured on an RTX 3050 4 GB Laptop GPU at 1920 × 1080, High preset. The production test records browser animation-frame intervals during the shared 12 seconds, starting when the skip prompt becomes visible. The two passes used the same implementation. Chrome reported the GPU through ANGLE. Firefox masks the model name.

| Browser and Journal screening | Earlier FPS | Resumed FPS | Resumed p95 frame | Longest frame |
| --- | ---: | ---: | ---: | ---: |
| Chrome 158 · Humanity Saved | 59.8 | 59.7 | 16.8 ms | 50.1 ms |
| Chrome 158 · Break the Loop | 60.0 | 60.0 | 16.8 ms | 16.8 ms |
| Firefox 162 · Humanity Saved | 59.3 | 57.7 | 17.2 ms | 83.5 ms |
| Firefox 162 · Break the Loop | 59.7 | 56.2 | 33.2 ms | 83.5 ms |

**Remaining performance limit.** Chrome reached the 60 FPS target on the warm replay. Firefox varied between runs. The slower Break the Loop run averaged 51.5 FPS during seconds 6–8 and 59.5 FPS during the shower. The same interval reached 60 FPS in the earlier run. The timing probes do not isolate the cause. A locked 60 FPS across browsers remains unverified.

## Verification

| Check | Result |
| --- | --- |
| Production build | Passed strict TypeScript checking and Vite bundling. |
| Phase 13 renderer and audio | Passed at five launch times from zero to 59.999 seconds. Maximum tip-to-triangle gap was below 0.00001 m. Verified cue peaks, pre-impact silence, pause, mute, offset resume, reduced flashes and shake, three debris budgets, skip, replay, reset and rewind. |
| Resource stability | Seven passes. After warm-up, the sampled counts held at 244 geometries, 63 textures, 82 programs, two physics bodies and 1,107 colliders. Flash opacity at contact fell from 0.31 to 0.0134 with reduced flashes. |
| Phase 4 gameplay and city browser test | Passed. The minute expires at exactly 60 seconds at 30, 60 and 144 simulation steps per second. Launch at zero was rejected. Impact, reversal and restoration passed. |
| Phase 5 gameplay and regression | Passed. Classic launches completed at 51.60 seconds for Humanity Saved and at 58.50 on foot or 49.30 via Comet for Break the Loop. Checked locked routes, interrupted doors, terminal failure, save migration and audio cleanup. |
| Phases 7 and 8 | Passed geometry reuse, family rescue and reset, Second Chance and The Sacrifice. |
| Phase 9 campaign | Passed all seven endings, failed final attempt and retry, chapter progression, reload, save isolation and free exploration. The other two endings are Beneath the City and The Scientist. |
| Phases 9, 10 and 13 production | Chrome and Firefox passed campaign startup, opening playback and both interception screenings. Journal return and skip preserved the stored Classic progress. |
| Phase 11 collisions | Passed the existing pedestrian, driving, impact, crossing, escort and rewind probes. |

The resumed session reran the build, Phase 5 gameplay and regression, Phase 13 verification and production screenings. Other results above come from the completed runs in this phase. Earlier missing-browser and replay sampling failures were resolved by using the local Playwright Firefox installation and measuring from visible UI. The last combined timing command was interrupted after Chrome. Firefox was rerun separately.

## Workspace

Branch `phase-13-asteroid-destruction` retains the uncommitted Phase 12 trailer, thumbnail, scripts and report. Phase 13 changes cover the game, shaders, audio cue, tests, documentation, screenshots and recording. Private capture files remain ignored. No commit, push, merge or deployment was performed.
