# Phase 11 · Driving and collisions

[Watch the 14-second gameplay recording](recordings/phase-11-driving.mp4) · [Implementation notes](ARCHITECTURE.md#phase-11-street-collisions) · [Test scripts](../tests/phase-11/)

Branch `phase-11-driving-physics` began at `2e7a14a`. The Comet V2, city, opening, campaign, Classic, Free Exploration and 60-second deadline remain in place. No new third-party assets were added.

## Reproducing the reports

The comparison ran the same browser fixtures before and after the changes. Distances come from the physics collider or the traffic contact offset. The foot probe deliberately starts in contact to isolate the old response. Separate sprint tests approach from outside the car.

| Probe | Before | After |
| --- | --- | --- |
| Foot contact with a moving sedan, one street tick | 0.410 m sideways | 0.000 m |
| Comet starts 10 m behind a parked sedan at 20 m/s, throttle held for 1 s | [0.000 m parked displacement](screenshots/phase-11/before-parked.jpg) | [3.559 m parked displacement](screenshots/phase-11/after-parked.jpg) |
| E at 18 m/s, sampled 0.25 s later | [“Stop to exit” at 17.10 m/s](screenshots/phase-11/before-exit.jpg) | [“Stopping to exit” at 12.52 m/s](screenshots/phase-11/after-exit.jpg) |
| Same request after 3 s, no further input | Driving at 9.42 m/s | On foot, Comet at rest |

The video shows an off-centre parked impact and reverse from 0–4 s, a side impact with traffic from 4–8 s, then acceleration, E and the return to walking from 8–14 s. Each clip starts from a controlled pose and uses the game controller, WebGL scene and HUD at two simulation ticks per captured frame. The game's Web Audio graph rendered the stereo mix offline. The recording predates the last junction timing adjustment. It was reviewed and decoded through all 420 frames at 1280 × 720, 30 fps, with 48 kHz stereo AAC.

## What changed

- The old exit check discarded E above 0.65 m/s. The new request brakes automatically, then checks a standing position at or below 1.65 m/s. A second E or fresh W/S cancels. A held accelerator does not cancel. Both sides check people, traffic, solid objects and ground. The selected landing stays reserved during the 1.52 s exit. With no safe side, the driver remains seated.
- Parked sedans previously had fixed colliders and static instance transforms. A bounded planar impulse now moves each struck sedan, its existing collider, parts and contact shadow together. The response uses a 1,350 kg Comet, 1,520 kg sedans, yaw inertia, tyre resistance and damping. The street keeps the last valid pose when a proposed displacement is unsafe.
- Traffic previously treated a character overlap as a reason to push the sedan sideways. The character controller now slides along vehicle footprints. Drivers yield to approaching walkers and anticipate cross traffic. A displaced driver brakes, waits for clearance and recovers its lane.
- The old contact corrections could move actors into a second obstruction. The 60 Hz Comet sweeps translation and rotation against street actors, with Rapier CCD for solid geometry. The 30 Hz street checks proposed poses, swept paths, other vehicles, people and reserved landings. Pedestrians anticipate the Comet, try a clear shoulder or wait, and stumble and recover on contact. The family waits together and steers around the avenue trees.
- Progressive braking, reverse engagement, steering, traction, handbrake slip and suspension pitch were retuned. Collision feedback uses the existing sound graph and camera shake setting. Forward and reverse limits remain 24 and 8 m/s.
- Parked cars allocate a fixed 1,801-pose history on first impact. Reversal reads stored poses. Resets clear offsets, rotation, velocities, route and character state, exit requests, reservations and motor feedback.

## Collision and restoration results

All nine Phase 11 scenarios passed. The clearance values below measure the distance from the character centre to the vehicle footprint. The tests also check that the contact actually happened or that the approach came close enough to exercise avoidance.

| Scenario | Result |
| --- | --- |
| Sprint against stopped and moving traffic | Minimum clearance 0.405 and 0.373 m. No vehicle contact offset. |
| Exit and cancellation | E at 20 m/s applied brakes. After cancellation and re-request the door sequence started in 0.67 s. At 1.5 m/s it started immediately. A bystander blocked the driver landing. |
| Wall beside the Comet | The passenger exit landed on valid ground. |
| 24 m/s chain against a wall | First sedan moved 1.608 m, second 0.491 m. Neither passed through the other or the wall. |
| Head-on and side at 20 m/s | Peak offsets 3.902 and 3.528 m. After the Comet cleared, the cars advanced 41.26 and 40.33 m over 10 s and returned within 0.1 m of their lanes. |
| Nora, Sam and Ellie | Minimum clearances 0.433, 0.791 and 0.782 m. All three moved aside and recovered. |
| Repeated impacts and rewind | A glancing hit moved the parked sedan 3.559 m and turned it −0.159 rad. A second impact after reset also moved it. Starting poses, traffic headings, pedestrian positions, motion and interactions were restored. |
| Late turn through the crossing | The walker dodged, minimum clearance was 0.411 m and the Comet registered the vehicle impact. |

The obstruction suite sampled 5,400 ticks without overlap. The city-life suite checked three loops, including the return of wheel and crowd animation, shadows and route histories. The collision checks ended with the same **2 Rapier bodies and 1,107 colliders** each time.

## Campaign and Classic

Both modes passed all seven outcomes using the gameplay controllers. Times below are elapsed simulation seconds in the successful loop, excluding ending playback. Earlier loops supplied knowledge where required.

| Story chapter and corresponding Classic ending | Story | Classic |
| --- | ---: | ---: |
| Beneath the City / bunker | 39.48 | 39.48 |
| The Last Family | 46.27 | 46.27 |
| The Scientist | 26.80 | 26.80 |
| Humanity Saved | 51.60 | 51.60 |
| Second Chance | 31.77 | 31.77 |
| The Sacrifice | 36.37 | 36.37 |
| Break the Loop on foot | 58.50 | 58.50 |

Classic also passed Break the Loop by Comet in 49.30 simulated seconds. The first real-time production drive encountered cross traffic at the west junction. Extending the driver's lookahead cleared the delayed approach. The final production run used only the visible map, speedometer, prompts and keyboard/mouse events after loading previously earned clues. It completed in **49.83 s**, with **10.17 s left**. Nine family escort starts passed, including a 12 s delayed start that finished at 58.17 s.

## Performance

Chrome, 1440 × 900, High, ANGLE OpenGL on an NVIDIA GeForce RTX 3050 4 GB Laptop GPU. Frame intervals are measured browser frame times. The long simulation check advances fixed steps independently of wall time.

| Sample | FPS | p95 frame time | Additional measurement |
| --- | ---: | ---: | --- |
| Comet, 435 frames | 60.00 | 16.7 ms | p99 16.8 ms, mean drive step 0.157 ms, mean 255 draw calls |
| Production Break the Loop drive | 60.00 | 16.7 ms | 49.83 s to unlock |
| Prologue, 600 frames | 60.00 | 16.8 ms | Active city |
| Free Exploration, 600 frames | 60.00 | 16.7 ms | Includes the first signal change |

Across 32 signal cycles (576.02 simulated seconds), all four samples at the same park view reported 202 geometries, 61 textures and 78 programs. The largest traffic step was 0.357 m. These numbers describe the tested device, scenes and frame cap. They do not establish a worst-case rate for every collision or camera angle.

## Regression coverage

- Strict TypeScript and production build passed. The browser inspection passed with no warnings or errors. Gemini city QA passed 40/40, vehicle QA 56/56 and Comet V2 validation 29/29.
- Phase 4 gameplay, Phase 5 gameplay and regression, Phase 6 city life and Phase 7 brakes, contacts, obstructions, minimap and shadows passed. Phase 8 family, reset, deflection, sacrifice and crossing runs passed.
- Phase 9 covered all chapters, retry, reload, migration, save isolation and exploration. Chrome 158.0.8127.36 and Firefox 162.0.1 passed the production campaign checks. Phase 10 opening playback passed skip, natural finish, pause, captions, sound controls and save isolation.
- Two title checks assumed Enter always selected the fly-in. They now verify New Story opens the film with a hidden clock, skip to a full-minute prologue and retain both fly-in skip tests on Continue.
- The original 435-tick driving trace intersects a walker and sedan under the new contact rules. It remains a collision regression. The performance trace steers five ticks earlier for the same duration, keeps the original distance requirement and additionally requires zero impact. It finished at z = −109.53 m.

## Reproduction

Run `npm run build`, then start `npm run dev` on port 5173 and `npm run preview` on port 4173 in separate terminals. Run one GPU workload at a time. The [testing guide](TESTING.md) lists the earlier regressions.

```sh
node tests/phase-11/collisions.mjs
npm run test:browser
WITH_PREVIEW=1 node tests/gemini-qa/run-all.mjs
node tests/gemini-vehicle-qa/run-all.mjs
node tests/comet-v2/validate-comet-v2.mjs
node tests/phase-5/gameplay.mjs
node tests/phase-8/verify.mjs family reset second sacrifice
node tests/phase-8/crossings.mjs
node tests/phase-9/campaign.mjs
node tests/phase-9/production.mjs
node tests/phase-10/playback.mjs
node scripts/profile-vehicle.mjs
node tests/phase-9/profile.mjs
COMET=1 node tests/phase-5/production-route.mjs
```

The optional `node tests/phase-11/compare.mjs` refreshes only the after images by default. Preserve the before images from the original build. With Chrome and FFmpeg installed, `node tests/phase-11/record.mjs` replaces the three-clip MP4.

## Limits

Street collisions use oriented footprints and bounded yaw. The Comet stops at the safe contact fraction, so some glancing hits can feel abrupt. Mirrors, clothing and individual limbs have no independent collision shapes. Vehicles do not deform or roll over. A completely blocked street can still make a driver wait until a safe opening appears. The checks cover the listed fixtures and mission routes, with no exhaustive test of every pile-up or obstacle angle. The recording is a set of reproducible gameplay clips. The production run supplies the continuous real-time timing measurement.
