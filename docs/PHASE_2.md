# Phase 2 · The protagonist

[Play the 26-second gameplay recording](recordings/phase-2-gameplay.mp4) · [Build and performance results](TESTING.md) · [Reference comparison](VISUAL_REFERENCE.md#phase-2-comparison)

[![Central Park at spawn](screenshots/phase-2/01-fountain.jpg)](screenshots/phase-2/01-fountain.jpg)

The introduction descends behind the protagonist. Try a stationary orbit, then walk a couple of metres toward the fountain, circle either side and sprint out through the north gate. The coupe remains parked. The city, lighting, loading sequence and main menu retain the approved Phase 1 presentation.

## Controls

| Input | Behavior |
| --- | --- |
| Enter | Start or skip the introduction |
| WASD | Camera-relative jog at 3.8 m/s |
| Ctrl + WASD | Walk at 1.8 m/s. Hold C instead of Ctrl in browsers that reserve Ctrl+W for closing a tab. |
| Shift + WASD | Sprint at 6.8 m/s |
| Space | Skip the introduction or jump approximately 0.91 m when grounded |
| Mouse or drag | Orbit with adjustable sensitivity. Click to recapture after Escape. |
| L | Hold while stationary for the upward look test |
| R | Reset to Central Park |
| Tab | Graphics, mouse sensitivity and sound |
| F2 | Free camera. Use E or Space to rise, Q to descend and Shift to accelerate. |
| F3 | Render counters, animation state, strongest clip, speed, ground contact, camera distance and coordinates |

## Visual review

| Character | Motion | City |
| --- | --- | --- |
| [Fountain](screenshots/phase-2/01-fountain.jpg) | [Walk](screenshots/phase-2/05-walk.jpg) | [Comet coupe](screenshots/phase-2/09-comet.jpg) |
| [Backpack](screenshots/phase-2/02-rear.jpg) | [Jog](screenshots/phase-2/06-run.jpg) | [Bridge](screenshots/phase-2/10-bridge.jpg) |
| [Front](screenshots/phase-2/03-front.jpg) | [Sprint](screenshots/phase-2/07-sprint.jpg) | [Look up](screenshots/phase-2/11-look-up.jpg) |
| [Side](screenshots/phase-2/04-profile.jpg) | [Airborne](screenshots/phase-2/08-jump.jpg) | [Performance overlay](screenshots/phase-2/12-performance.jpg) |

The stills use the live WebGL scene, including close free-camera views of paused poses. The recording uses gameplay controls throughout the descent, orbit, walk, jog, sprint, jump and run to the car. Playwright steps the game at 60 Hz and sends the rendered canvas to FFmpeg. The recording omits HTML hints. Its AAC track uses the game's own synthesis graph in an OfflineAudioContext with the recorded frame timing. See [Testing](TESTING.md) for real-time performance.

## Character workshop

**Meridian** is the local name for the customized GLB. The figure stands approximately 1.78 m in the idle pose. It uses an adult head fitted to a reshaped clothed body, with a mustard fleece hoodie, tapered dark cargo trousers, white sneakers and a compact dark canvas pack. The asset has 48,913 triangles, four material groups, one shared 23-joint skin, at most four influences per vertex and ten embedded animations. It occupies 4,388,292 bytes. The game needs no further external downloads.

I compared the [Quaternius base characters](https://quaternius.com/packs/universalbasecharacters.html) and [animation library](https://quaternius.com/packs/universalanimationlibrary.html) with the two [Grab3D sources](ASSET_LICENSES.md#phase-2-character). I inspected both downloaded GLBs in motion, including the source rigs and embedded clips. Grab3D supplied a close match for the layered hoodie and pack as well as a separately usable adult face. The source outfit had a younger silhouette. The workshop changes the head, leg length, shoulder width, pack volume, fit, colors and details. The final rig is a custom adaptation. The source models' authorship process is not certified as professional hand rigging.

| Component | Triangles |
| --- | ---: |
| Fleece and twill | 19,964 |
| Canvas, shoes and hands | 13,852 |
| Head and hair | 11,899 |
| Drawcords, eyelets, laces, cargo pockets, zip and trim | 3,198 |

The skeleton runs from hips through three spine joints, neck and head. Paired branches include shoulder, upper arm, forearm, hand, thigh, shin, foot and toe. A separate pack joint inherits the upper spine. The exporter simplifies welded geometry with Blender, restores UV seams, computes tangent frames and transfers skin weights. It samples partial arm motion from the two CC0 gait clips and uses a two-bone leg solver, heel and toe pivots and torso counter-rotation to author in-place motion. See [asset provenance](ASSET_LICENSES.md#phase-2-character).

| State | Clip duration | Trigger |
| --- | ---: | --- |
| IDLE | 5.4 s | Standing, with breathing, weight shift and occasional glances |
| WALK | 0.89 s | Precision movement and low speed |
| RUN | 0.675 s | Jogging |
| SPRINT | 0.548 s | Fast movement |
| JUMP_START | 0.147 s | Grounded Space, with compression before launch |
| AIRBORNE | 0.637 s | Flight and sustained falls |
| LAND | 0.269 s | Ground contact, then recovery into the current gait |
| TURN_LEFT / TURN_RIGHT | 0.34 s each | Large movement direction changes |
| LOOK_UP | 4.4 s | Stationary L, with neck and spine extension |

The follow camera uses a 3.73 m boom, a 1.476 m aim height and a 56° vertical FOV that eases to 60° in a sprint. The resting eye is about 1.88 m above the path. The slightly raised aim keeps the full body low in the frame. See [runtime architecture](ARCHITECTURE.md#character-and-motion).

### Rebuilding the GLB

The included GLB is ready to run. To edit the mesh or authored motion, download the two linked rigged source files under the names in the asset ledger and check their hashes. Use a separate Python 3.11 environment. The commands below assume the input directory is stored in `INPUTS` and run from the project root. The last command overwrites only the generated protagonist.

```sh
uv venv --python 3.11 /tmp/t60-character
uv pip install --python /tmp/t60-character/bin/python bpy==4.3.0 numpy==1.26.4 scipy==1.17.1 pillow==13.0.0
/tmp/t60-character/bin/python scripts/character/build.py "$INPUTS"
```

The two 24-joint source files have specific node orders, textures, scales and UVs. Recheck masks and channel mappings before substituting other files. The runtime has no Python or Blender dependency.

## Change inventory

| Area | Files |
| --- | --- |
| New character and authoring | `public/models/characters/meridian.glb`, `scripts/character/build.py`, `motion.py`, `tailoring.py` |
| New player modules | `src/player/Character.ts`, `src/player/Animation.ts` |
| Integration | `src/main.ts`, `src/config.ts`, `src/core/Assets.ts`, `Explorer.ts`, `Physics.ts`, `Ambience.ts`, `Renderer.ts`, `src/shaders/contact.glsl`, `src/world/Fountain.ts` (collision only), `index.html` (settings controls) |
| QA | `scripts/inspect.mjs`, `scripts/phase2.mjs`, `scripts/profile.mjs`, `scripts/record.mjs`, `package.json`, `.gitignore` |
| Review | `README.md`, `AGENTS.md`, `docs/PHASE_2.md`, `ARCHITECTURE.md`, `ASSET_LICENSES.md`, `VISUAL_REFERENCE.md`, `TESTING.md`, `DEVELOPMENT_ROADMAP.md`, `docs/screenshots/phase-2/`, `docs/recordings/phase-2-gameplay.mp4` |

## Remaining limits

The face and fingers have fixed expressions and poses. The arms, hood and bag can show small intersections in extreme poses. Foot contact is authored for level ground. There is no runtime foot placement solver for stairs, grass edges or inclined surfaces, so brief slip or penetration can occur on uneven ground and sharp reversals. The collision camera can crop the feet near obstacles. Very short booms hide the model. The city uses simplified static collision volumes. Other desktop GPUs, browsers and speaker setups still need review.
