# Phase 3B · Playable Comet V2

[Watch the 21-second drive with sound](recordings/phase-3b.mp4) · [Controls](../README.md#run-locally) · [Runtime](ARCHITECTURE.md#comet-v2)

## Completed

1. Verified the editable Blender source and GLB. Promoted the unchanged candidate, removed the old static placement and collider and kept sedan instancing.
2. Added the interaction registry, anchor-based approach, hinged doors, seated skeleton, chase camera and shared 60 Hz Rapier driving. The driver capsule clears the kerb using a second checked position. A blocked driver door allows a passenger exit and re-entry.
3. Added the driving HUD, lamps, original Web Audio synthesis and full reset. Activated all 46 pending checks and recorded the route. The changes remain local on `phase-3-gameplay`.
4. Verified the return trip on 30 December 2026. Fixed the passenger hand target, adjusted the step down to the actual kerb height and reused the safe driver exit position when the entry anchor falls too close to the kerb. Added EXT-09 for a post in the door swing.

## Access and driving

- Walk to the red coupe at the north park gate. The prompt appears within 2.6 m with clear sight and drops beyond 2.85 m. Press **E** to board in 1.95 s. Stop at or below 0.65 m/s and press **E** to leave in 1.65 s. The car stays parked.
- A building, sedan, waterfront rail and post each forced a passenger exit. Only the clear door opened. After walking away and returning, the player could board on that side, drive clear and use the driver door again without resetting. When neither door cleared, the player stayed seated with a message to move the car.
- At 0.50 s into entry, the nearest animated hand and chrome handle vertices were 1.02 cm apart on the driver side and 1.15–2.15 cm apart on the passenger side. The driver's wrist was 10.69 cm from the handle anchor. The test checks visible geometry within 4 cm. It does not measure finger grip.
- The Comet reached 10.84 m/s after one second, capped at 24 m/s forward and 8 m/s in reverse, and braked to zero before reversing. The same inputs at 30, 60 and 144 Hz produced identical final positions. A facade, parked sedan, both locked gates and all four waterfront boundaries stopped the chassis.

## Gameplay

Chrome captured the game and DOM HUD with scripted controls, from fountain spawn to walking again, without moving the car or character between shots. The recorder advances two 60 Hz ticks per output frame and schedules the same sounds offline. Run `node scripts/record-vehicle.mjs` with Vite and FFmpeg available.

| | |
| --- | --- |
| [![Approach](screenshots/phase-3b/01-approach.jpg)](screenshots/phase-3b/01-approach.jpg) | [![Interaction](screenshots/phase-3b/02-prompt.jpg)](screenshots/phase-3b/02-prompt.jpg) |
| [![Open door](screenshots/phase-3b/03-opening.jpg)](screenshots/phase-3b/03-opening.jpg) | [![Entry](screenshots/phase-3b/04-entering.jpg)](screenshots/phase-3b/04-entering.jpg) |
| [![Seated](screenshots/phase-3b/05-seated.jpg)](screenshots/phase-3b/05-seated.jpg) | [![Chase camera](screenshots/phase-3b/06-chase.jpg)](screenshots/phase-3b/06-chase.jpg) |
| [![Turn](screenshots/phase-3b/07-turning.jpg)](screenshots/phase-3b/07-turning.jpg) | [![Downtown](screenshots/phase-3b/08-downtown.jpg)](screenshots/phase-3b/08-downtown.jpg) |
| [![Exit](screenshots/phase-3b/09-exiting.jpg)](screenshots/phase-3b/09-exiting.jpg) | [![On foot](screenshots/phase-3b/10-walking.jpg)](screenshots/phase-3b/10-walking.jpg) |

The existing footage and stills were reviewed and retained. They show the driver-side route. The passenger-side regression is covered in the live suite.

## Verification and limits

- TypeScript, the production build, development and preview browser checks, the player suite and Phase 2.7 repairs passed. Independent city QA passed 40/40 and vehicle QA passed 56/56 with zero pending. No console warnings or errors were observed in the vehicle, city or browser checks. The unchanged candidate passed 29/29 Node and 10/10 Blender checks. Both production vehicle files passed Blender import checks.
- Ten driving cycles and repeated resets left the same 2 bodies, 1,092 colliders, 176 geometries, 42 textures and 48 shader programs. The engine used one audio graph. Checks covered horn, mute, lights, D/N/R, speed, camera and resets during entry, driving, exit and settings.
- An additional live check on Bridge Avenue observed both door cue pairs, ignition settling to idle, engine pitch rising under load and falling while coasting, skid gain reaching 0.115 in a handbrake turn and engine gain returning to zero after exit. It also confirmed that the camera recentered and the tail lamps followed the headlight switch.
- Chrome on the RTX 3050 Laptop GPU ran each 435-frame drive at 1440 × 900 on High. The latest run was on battery and missed some 60 Hz frames.

| Run | FPS | Mean frame | p95 | Fixed step | Draw calls | CPU submission | GPU time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Earlier | 60.0 | 16.67 ms | 16.8 ms | 0.134 ms | 193 → 257 | 1.219 → 1.721 ms | 2.696 → 2.816 ms |
| 30 Dec | 57.9 | 17.28 ms | 16.8 ms | 0.679 ms | 201 → 265 | 8.597 → 10.771 ms | 3.810 → 5.322 ms |

The latest p99 was 33.4 ms. `node scripts/profile-vehicle.mjs` measures the last three columns by alternating between a hidden and visible Comet with the driver retained in the same chase view. Glass, contact and moving shadow passes contribute to the 64 additional calls.

The chassis approximates level roads and kerbs. Mirror tips and trim extend past the collision box. Hands and feet use procedural targets, with occasional sliding during transfer, especially across the passenger seat. Headlights change emissive intensity without casting a road beam. The intact streets have parked traffic only.
