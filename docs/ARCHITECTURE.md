# Runtime architecture

## Start and update

`src/main.ts` binds the HTML controls and starts one animation loop. The renderer draws the actual city behind the title. The development-only `window.review` handle lets the browser suite set free-camera poses and read instrumented state. Vite removes the handle and gates F2 and F3 behind development mode. A failed WebGL2 probe stops before renderer creation.

The HTML starts anonymous fetch preloads for the character and both vehicle models. Keep their relative URLs and credentials aligned with the GLTFLoader requests. The sedan shares vertices only when all attribute bits match. The exporter retains the original triangle order, including hard edges and colour boundaries.

`core/Assets.ts` starts three GLBs, eight texture maps, two font loads and a dynamic import that initializes Rapier WASM. B1 separately loads three local gameplay photographs while the city is built. The original 14 completed jobs account for the first 70% of the loading indicator. Scene construction, batching and the first rendered frame drive the remaining milestones. Before the mode buttons appear, `Secrets.prepare` draws the two interiors into a temporary 4 × 4 half-float buffer. The GPU can compile the extra point-light shaders and upload monitor textures without stalling the first trip underground. The pass disposes its target and leaves the player camera in place. There are no runtime asset requests to third-party services.

`core/Explorer.ts` owns the title, intro, walk, free-camera, entering, driving and exiting modes. The eight-second fly-in samples a Catmull–Rom spline with GSAP easing and a changing field of view. The last key and skip path derive the resting eye from the same spawn, aim height, pitch and boom. During descent the idle clip is sampled backward from the final phase offset, advancing toward the reset pose. Locomotion uses a normalized camera-relative target, bounded acceleration and braking, a fixed-step accumulator and interpolated feet. Yaw follows movement at up to 12 rad/s. Aim changes alone leave the player facing in place. Free mode leaves the player where they were. The settings dialog freezes camera input and clears held keys.

`core/Physics.ts` owns one Rapier world and a 1.76 m kinematic capsule. Movement uses a 60 Hz timestep with gravity, ground snap, autostep, obstacle sliding and a grounded jump. A sphere sweep limits the boom immediately, then damping extends it when clear. The 0.17 m camera sphere excludes the capsule. The controller steps up 0.27 m, snaps down 0.24 m and treats slopes through 45° as climbable. A shallow downward probe prevents intermittent stalls against large flat paving slabs. Space initiates a 147 ms anticipation before a 5.8 m/s takeoff under 17.5 m/s² gravity.

`core/StreetGrid.ts` marks 1 m cells occupied by static obstacles at street sweep height. The 320 × 320 byte grid includes closed and open barrier locations. A swept sphere or oriented vehicle box with an entirely clear in-bounds footprint needs no static shape test. Otherwise the original Rapier overlap and cast both remain available. Dynamic vehicle footprints, player movement and camera casts are separate. Register any future street solids here when creating their colliders. The grid assumes static shapes stay at their original poses.

A surface fall below Y −4 or a B1 fall below Y −20 signals Explorer to end the frame and use the same reset as R. The player and camera query separate collision groups at rails, the fountain and locked gates. A short horizontal foot sweep against vehicle bodies prevents edge lift during jumps. See [Phase 2.7](PHASE_2_7.md) for the measured heights, gate switches and vehicle regeneration commands.

## Character and motion

`player/Character.ts` places one GLTFLoader scene at `physics.sample(alpha, out)` with a 9 mm sole correction for capsule clearance and the paving overlay. The asset faces +Z in bind space. A π rotation faces it north at spawn. A child Scene groups the same four skinned primitives for the directional depth pass. The character remains hidden during the title and visible through the fly-in.

`player/Animation.ts` keeps ten paused actions on one Three.js mixer. Each update sets their sample times and normalized crossfade weights, then evaluates the mixer at zero extra elapsed time. This gives the physics clock control of foot contact. Speed after collision drives the shared stride phase. Left and right contacts occur at phase 0 and 0.5. The three stride lengths derive from clip duration times nominal gait speed. The jump and landing clips retain some of the gait at speed. A damped spring rotates the backpack joint with substeps capped at 1/120 s. Air transitions ignore transient curb gaps and footstep events always require ground contact.

The default vertical FOV is 56° and grows to 60° at sprint speed. A 3.73 m boom points down 0.105 radians toward a target 1.476 m above the capsule foot point. Pitch stays between −1.14 and +0.34 radians. Damping constants for orbit, horizontal translation, vertical translation and boom extension are 19, 26, 13 and 8 per second. Obstruction pulls the eye in immediately. Below 0.51 m the near model is hidden to avoid seeing its interior. F2 freezes the player pose and detaches the camera. The settings dialog also suspends control updates.

See [the character workshop](PHASE_2.md) for authoring and reproduction details.

## Comet V2

- `core/Interactions.ts` ranks nearby world anchors, checks grounded eligibility and casts from the chest through the walking collision groups. Explorer sends one non-repeat E press. While occupied, the active interaction owns focus until exit or reset. Settings freeze the transition clock.
- `vehicle/Comet.ts` attaches one GLB after batching. `Vehicle.ts` switches between the walking capsule and one CCD chassis. Entry takes 1.95 s and exit takes 1.52 s. `Driver.ts` samples the walk mixer during approach, then poses the existing bones with joint rotations and two-link reach targets. The right hand follows the driver handle. For the left hand, the solver mirrors the handle in hinge coordinates and transforms it through Door_R. The seat and steering rim move with ChassisBody. The pose restores the saved bone transforms before releasing the mixer.
- `Drive.ts` advances the shared world at 60 Hz while driving. The dynamic body permits XZ translation and yaw. Four road probes control kerb height independently of impacts. The bottom of the 4.69 × 1.076 × 2.056 m collider clears the road by 0.18 m. The car shares continuous rail, gate and basin guards with the player. Signed travel drives tyre spin. `Chase.ts` uses a 5–5.4 m boom with swept obstruction checks and a 60–68° field of view.
- Exit tests both door volumes, ground support, playable bounds and capsule overlap. A second candidate on each side accounts for pavement edges. A forced passenger exit enables return through that door until a clear driver exit or reset. Driver entry also retries the exact exit position at kerbs. If both sides are blocked, the driver stays seated and can move the car. `Explorer.reset()` restores both actors, camera, controls, interaction and sound. `MotorSound.ts` uses persistent nodes on the existing Ambience context.

## The 60-second loop

`loop/Timeline.ts` owns the clock. A single requestAnimationFrame in `main.ts` passes elapsed seconds through `Loop.update`. Explorer continues to own walking, free camera and Comet modes. The introduction ends when Explorer gives the player control. Settings, the journal, blur and hidden tabs pause the clock, suspend enabled audio and clear held input. Resuming rebases the frame timestamp. Pausing preserves the current phase and the elapsed fraction of that phase.

| Phase | Duration | Transition |
| --- | ---: | --- |
| Intro | Menu + 8 s or skip | First transfer to walking starts the minute |
| Playing | 60 active seconds | Zero starts impact once. A successful launch, vault entry, personal log, confirmed deflection or manual stabilization starts its ending immediately |
| Impact | 3.6 s | Freeze gameplay, cut to the northern avenue, collapse six buildings. With the anchor disabled, hold on failure until retry |
| Rewinding | 6.4 s | Hold briefly, reverse the same impact samples, then reverse the approach. Space skips from the second rewind |
| Respawning | 2 s | Increment the loop, restore Explorer and sample the hands and sky pose before releasing control |
| Victory | 9–28.55 s then hold | Save the ending at entry, play its shots and wait for replay |

Elapsed time crossing a boundary is split, with spare time passed to the next phase. Live frames cap at 250 ms. Tests and recordings can supply longer deterministic intervals. Explorer receives at most 100 ms per update and retains its fixed Rapier step. No delayed callback schedules impact. R and fall recovery reset actors within the current minute. They cannot add time or cancel a cinematic.

### Knowledge and interactions

The two kiosks in `loop/Terminals.ts` stand outside the locked compounds at (±95, −33.6). Each screen has an independent interaction anchor in front of its collider. The existing grounded, range and line-of-sight checks apply. The HUD follows the next destination using a projected world marker with edge arrows. On foot, E reads the tracking data or launches the interceptor. The Meridian code is applied automatically at Coastal Defense.

The key remains `t60.progress.v1`. Timeline validates and migrates the legacy loop number and the `clues` and `endings` arrays and adds `version: 2` and cumulative `total`. A legacy record has no prior replay history, so total starts at the saved loop number. Storage failure leaves a playable in-memory session. Replay starts Loop 01 and keeps discoveries. Restart mission after Humanity Saved clears active launch authorization, which the journal can recall. Continue with memories increments the current run counter. After confirmation, Fresh adventure clears all seven endings, clues, research observations, memories and overheard notes and resets the counters. Preferences are separate. A reload restarts the minute with the saved knowledge. Door poses, final-attempt state, waypoint pins and destruction are transient.

### Story and sublevels

- `loop/Endings.ts` stores IDs, text and durations. `Timeline` checks prerequisites, owns the final-attempt flag, and saves each outcome before entering victory. The failure hold is the end of impact and awards no ending. The final attempt never enters rewind. The lift is an immediate cut. Walking, entering and leaving the car all cost time.
- `loop/Secrets.ts` registers the notice, briefcase, keypads, readers, lift and consoles using the same grounded sight checks as the kiosks. A reset clears opening timestamps, re-enables the real gate collider and restores the surface floor limit. `Explorer.lift` clears velocity, updates the capsule, resets interpolation and aligns the boom to face the destination. The player can return via the rear lift from B1.
- `world/Sublevel.ts` batches repeated components by geometry and finish. `world/Vault.ts` and `world/Lab.ts` share these builders. Only the current underground set and its lights are visible. The lab has a floor, solid equipment banks, console and containment walls. Vault entry cuts directly to a sealed cinematic set. The same animated protagonist is framed in the room and on the rooftop. Replaying restores the normal controller pose.
- `ui/Journal.ts` renders known clues, masked endings, progress and optional waypoints. The journal shares the Settings modal and pause path. No route in the production build needs a development control.

### Reversible rendering

- `loop/Aftermath.ts` samples the current playhead for the light, fog, sky alarm, camera, falling ash, smoke and impact. Camera shake and procedural arm rotations are restored after rendering. The walking and driving camera controllers retain their own poses. Two settings independently reduce flashes and remove shake.
- `loop/Asteroid.ts` displaces a subdivided icosahedron with seeded 3D simplex noise. `shaders/asteroid.glsl` combines warped cell boundaries, grain, glowing seams and rim heating in local coordinates. `loop/Particles.ts` uses two reusable billboard batches, a baked cloud density map and additive light. Presets vary emitted counts. The existing shadow atlas and detail ranges still follow the preset.
- `world/Kit.ts` retains original matrices and instance indices only for six towers. `loop/Damage.ts` applies a delayed tilt and compression around each foundation, hides shattered panes and samples airborne glass, rubble, dust and a translucent, vertex-displaced blast dome. Reversing the playhead restores the exact instance matrices. Colliders remain intact while input is frozen. No dynamic pile or city rebuild is required.
- `loop/Interception.ts` defines the shared shot timings. At launch, `Asteroid.target` rotates the displaced body to its contact pose and raycasts the final tangent of the interceptor curve. `loop/Interceptor.ts` moves the tip along that curve. The rock stops rotating at the strike and a wave spreads in local coordinates. At the split, `loop/Fragments.ts` replaces the body with the same outer triangles, grouped into 68 closed pieces in one draw. The vertex shaders sample motion, cooling and atmospheric burnout from elapsed time. No new Rapier bodies participate.
- `loop/Detonation.ts` feeds the existing smoke and light batches. The contact pass samples a local heat and pressure offset. The main light, sky, fog, exposure and bloom follow the same clock. Reduced shake disables screen distortion and reduced flashes attenuates the light pulse. The impact and rewind path still uses the city damage system.
- `loop/Warnings.ts` drives six persistent sources from the shared audio context and noise buffer. Successful launches use one seekable stereo cue, decoded after the audio gesture. Pause, mute, skip and returning to the Journal stop that source. Resuming starts from the sampled offset. If decoding fails the procedural buses provide a simpler fallback.
- `Timeline.sceneTime` offsets only Break the Loop by the extra 5.55 seconds before its original epilogue. The lab, captions, terrace, family and street simulation share this offset. Mission completion and save writes still happen at launch.

## City plan

Each unit represents one metre. Y is up, negative Z faces the bridge, and X increases east. Walkable land extends roughly 150 m each way from the fountain. Streets lie on a 52 m pitch, with a 12 m carriageway between 40 m parcels. Bridge Avenue divides two northern parcels. The bridge extends beyond the nominal footprint.

| Landmark | Approximate X, Z in metres |
| --- | --- |
| Fountain and starting walk | 0, 0 and 0, 6.9 |
| Comet coupe | 0, −21.62 |
| Downtown shopfronts and towers | 0, −40 to −120 |
| Meridian research site | 104, −52 |
| Coastal Defense compound | −104, −52 |
| Residential streets | Around ±104, 52 to 104 |
| North promenade and bridge entry | 0, −150 |
| Downtown notice | 35.45, −85.4 |
| Quay blast doors | 78, −142.2 |
| Lost property | 99, 71 |
| Meridian gate and B1 readers | 107.89, −35.49 and 107.72, −43.72 |
| Lab and vault floors at Y −18 | 111, −51 and 78, −144 |

The research shutter and gate arm animate on access, and the eastern silo opens ahead of ignition. The far skyline and mountains form a backdrop.

## World construction

- `world/Kit.ts` composes nested transforms, collects seeded placements, rasterizes a sign atlas and uploads geometry and instance colors. Keep new colliders in the same coordinate system as their meshes. `obstacle()` applies the local frame. Use `at()` before passing local coordinates directly to Rapier.
- `world/Surfaces.ts` projects tiling maps in world units. `Roads.ts` handles parcels, parking, junctions, traffic lights and street furniture. `Architecture.ts` builds modular facades, glazing, awnings, signs, roof details, porches and shopfronts.
- `world/Park.ts`, `Planting.ts` and `Fountain.ts` create the park, vegetation, lathed masonry, merged parabolic jets, animated water and spray. `Facilities.ts` builds the secured sites and uses an AnimationMixer for the radar sweep.
- `world/Horizon.ts` builds the harbor, suspension bridge, piers, ridges, distant skyline, sky dome and environmental lighting. The billboard warning starts at T−45. Sky alarm builds from T−40.
- `scripts/vehicles.mjs` generates the background sedan offline. Its parts are instanced by material. The wheel detail group drops out beyond nearby tiles.

## Rendering and performance

`core/Renderer.ts` applies ACES Filmic and sRGB output to a half-float color buffer. A warm key and cooler hemisphere are supplemented by an equirectangular environment. Exponential fog, procedural clouds and animated water carry depth to the horizon. High uses a depth-based 16-sample contact pass. All presets use grounding decals, PCF soft shadows and FXAA. Medium and High add reduced-resolution bloom. City shadows refresh as the camera crosses spatial cells or changes altitude band. Within 65 m the renderer draws the animated skin and any occupied Comet silhouette into a 512² orthographic depth texture aligned to the same sun. Parked cars cast into the cached map. Boarding, exiting and resetting invalidate that cache. The contact pass reconstructs positions from camera depth, compares a 3 × 3 neighborhood in light space and adds two small occlusion patches from the foot bones. This keeps the moving silhouette out of the cached city map. All presets retain this pass. The contact column below refers to additional scene-wide ambient occlusion. Ocean reflections update every other frame near the coast or aloft, and every fifth frame there on Low. The low street-level inland camera reuses the last reflection.

| Preset | Pixel ratio cap | Shadow atlas | Detail range setting | Contact pass | Bloom |
| --- | ---: | ---: | ---: | --- | --- |
| Low | 0.78 | 1024 | 85 | Off | Off |
| Medium | 1.0 | 2048 | 125 | Off | On |
| High | 1.5 | 4096 | 190 | On | On |

The longer buffer axis is also capped at 2160 pixels. Fine detail is culled relative to batch bounds and the preset range. Three.js frustum-culls batches. Draw statistics include postprocessing and, on refresh frames, the reflection pass. Repeating static geometry shares buffers and materials. On teardown, release the mixers, skeleton, character depth target, physics world, Web Audio context, GPU resources, passes and renderer.

Phase 14 shares the current camera frustum between pedestrians, traffic and the ocean plane. The traffic bound includes the projected shadow and mirror image. Visible car instances keep their original actor IDs and wheel angles. Signs use per-instance UV offsets in a single atlas batch. Static batch transforms stay at identity while damage and parking write individual matrices. The renderer prepares hidden impact materials against the linear composer target, allocates bloom intermediates without depth and sizes postprocessing in physical pixels. Particle uploads cover the active prefix. Only the fully transparent corners of radial additive sprites are trimmed. See [Phase 14 measurements](PHASE_14_PROGRESS.md).

`core/Ambience.ts` mixes filtered surf and spray noise based on camera distance after a user gesture. Contact, launch and landing cues use short filtered samples of the same local noise buffer and the same sound toggle. `config.ts` contains control tuning and quality settings. Only preferences are stored in `t60.settings`. Private browsing falls back to in-memory state. Run knowledge and completed endings live in a separate record, `t60.progress.v1`.

## Phase 6 street simulation

`life/Simulation.ts` advances a 30 Hz fixed step independently of the 60 Hz Rapier controller. Each agent has one preallocated track for distance, speed and either gait phase or lateral vehicle clearance. An eight-second lead-in is shared between the opening and the skip. Timeline.approach interpolates the tracks during play and reads them backwards during reversal. The next loop reuses the storage. Preset changes select a prefix of each pool. Simulation keeps the full set synchronized so changing quality cannot introduce a car at an unoccupied point on its route.

`life/Lanes.ts` describes concentric routes with paired one-way lanes. It supplies the signal state to `world/Roads.ts` and both sets of agents. `life/Walks.ts` projects crossings onto the lanes, including the far side of turns. Drivers check distance along their lane, the queue ahead, crossings, the player and the Comet. Only the outer coastal lane is eligible for abandonment. Street actors never write player transforms, mission state, saves or physics bodies.

`life/Crowd.ts` samples a separate copy of the rig. A floating-point texture holds joint matrices and clothing colours, indexed by a stable actor number. Two instanced batches use the same bind attributes and separate index buffers. `life/Traffic.ts` uses one dynamic batch per sedan material, with per-instance wheel angle and steering on the two wheel-bearing meshes. Moving contact and directional shadows share one more batch to avoid refreshing the city shadow atlas every frame. `life/StreetSound.ts` uses the same AudioContext and mute and pause handling as the existing game.

## Street contact and sound in Phase 7

`life/Contact.ts` adds a bounded 1,801-sample history per actor for lateral and longitudinal motion, reaction strength, waiting and passing. The simulator samples the player capsule position and Comet heading at 30 Hz. Projected motion starts avoidance. Overlap tests separate the actor from the player, and the four horizontal separating axes resolve car contacts. After a stop the sedan resumes along its lane or passes when the opposing lane clears. The player retains control. No ambient body enters the mission physics world. Rewind reads the recorded corrections along with the route, without solving contacts a second time.

`life/Crowd.ts` blends stumble and recovery over the gait, then shares the visible actor set with the shadow pass. `life/Gestures.ts` uses the existing arm solver. Each wrist transform and phone share the rig's 60, 24 or 10 Hz sampling interval. Static street shadow cells are 22 m apart and tolerate 14 m of camera drift on either side of an anchor to avoid repeated rebuilds at the boundary.

The voice bus in `life/Voices.ts` loads the same-origin Opus file when entering the city. One bank, panner, two filters and a short delay serve the whole crowd. A temporary buffer source plays one slice and disconnects on completion. The camera transforms the sound into listener space. Ordinary speech fades out by 23 m. Alerts use the closest speaker with a reduced distance range to keep the broadcast audible on the surface. The timeline selects the cue and offset even after an interruption. Captions work when muted. The player must be within 14 m for over 70% of a marked line to record it. `life/Overheard.ts` saves only whitelisted hint IDs in `t60.overheard.v1`. These never authorize interactions. Fresh adventure clears them.

`ui/Minimap.ts` rasterizes street and building footprints once. The SVG overlays update the player heading, view cone, objective and car independently of the base image. Discovered locations use the same clue IDs as the Journal. B1 has a separate chart. `vehicle/TyreTrail.ts` reuses 256 strip segments and 96 smoke sprites. Marks fade within 5.5 s and clear on leaving play. Impact easing affects destruction sampling only.

## Story and missions in Phase 8

`loop/Timeline.ts` still owns the minute, the outcome and the save. `loop/Loop.ts` registers story and mission controllers on the same explorer and clock. `ui/Possibilities.ts` creates Journal buttons from current knowledge and uses the existing objective pin. The set of ending IDs comes from `loop/Endings.ts`. Unknown entries never receive their title, description, artwork or replay button. When walking or at an ending, Journal playback temporarily borrows the victory camera and suspends the current line. Finishing playback or pressing Space restores the original clock, camera and dialogue, then reopens the Journal. It never calls the award or new-loop paths.

`story/Story.ts` selects lines, advances the queue with simulation time, saves recognized memory IDs and restores the head pose after drawing. `story/Narration.ts` slices one same-origin Opus bank, including a filtered signal for recordings. The rescue uses `Story.respond` to queue the family’s lines behind Vale’s first reaction without delaying control. The opening controls hide while the shared subtitle is visible. When the queue empties, street speech regains the caption and voice channel. No synthesis engine ships.

`story/Family.ts` projects the leader onto a pavement corridor. The three actors use one scalar distance and speed history. The approach to the quay avoids the lamp at the north kerb. Each traffic lane tests its arc distance to the reserved crossing before acceleration. The shared crowd rig solves the hand poses and uploads rows 40–42 to the same pose texture. Contact shadows use a separate six-instance batch over the existing plane and material. The original ambient actor counts and collision histories are unchanged.

`story/Deflection.ts` manages the B1 screen, comparison, alignment and charge. The first observation stores the lifetime loop count. The next attempt must have a larger count. After the family and deflection endings are saved, X at the charged left screen selects or cancels the manual path. The central console still requires E to commit. This branch uses the same field and a separate B1 and quay sequence. `loop/Secrets.ts` owns the central-console interaction and samples the underground shots. `loop/Aftermath.ts` and `loop/Asteroid.ts` reuse the asteroid and particle pools for the flyby. The interceptor remains a separate timeline branch.

## Phase 9 campaign

`loop/Campaign.ts` defines each chapter’s objective, permitted interactions and required ending. `Timeline` owns the selected mode and checks the expected outcome independently of interaction availability. The prologue advances on the first respawn. Each subsequent victory persists before its cinematic starts. Loading reconstructs the longest ordered series of completed chapters. Continuing after a saved victory increments the attempt count once when play begins. Opening the title Journal never consumes that attempt. The final chapter requires shutdown and launch in the same attempt. Missing the launch clears shutdown on retry.

The Classic keys stay unchanged. Story uses `t60.campaign.v1`, `t60.story.memories.v1` and `t60.story.overheard.v1`. Settings are shared. New Story clears only the Story keys. An in-progress attempt saves discoveries and starts again at the park on reload. Temporary positions, the field charge and the escort are local to a minute.

`Loop` advances the chapter cue separately while the gameplay clock is held. `Secrets` resolves the current step into the shared HUD and map pin. `Journal` shows a timeline in Story and keeps manual lead selection in Classic. Replay borrows the camera and suspends active narration. Impact playback stops before respawn to avoid granting a loop.

The Story finale reuses the shutdown, terrace, family and crowd rigs. Free Exploration keeps the gameplay controllers running with zero asteroid approach. `life/Simulation.ts` carries the latest path, gait and contact samples into the start of each 18-second traffic signal cycle, bounding history without restarting the routes.

## Phase 10 opening

`opening/Opening.ts` samples a separate, storage-free Timeline. The campaign remains at intro throughout the film. The same crowd, traffic, character, destruction, laboratory, sky and interceptor renderers serve gameplay and cinematic shots. Selected street shots sample a shorter span of the existing movement history to keep walking speeds independent from the accelerated asteroid approach. A depth-dependent blur uses the contact pass depth texture for selected close shots on High. The film restores the original postprocessing settings on exit.

`opening/Mix.ts` loads two same-origin Opus tracks when playback is requested and schedules them on the existing audio context. Both start at the same offset. Pause, mute and seeking stop the current sources. Resume creates fresh sources at the presentation time. `opening/Titles.ts` draws the letterbox, titles and captions on a transparent canvas. The capture script composites that layer with the actual WebGL frames before encoding. Playback controls stay in the browser DOM.

New Story resets only the Story save, then plays the opening. Finish and skip both call the existing player reset and prologue briefing. Watch Introduction returns to the menu without starting a loop. Continue, Classic and exploration keep their original fly-in.

## Phase 11 street collisions

`Vehicle` owns the exit request. `Drive` decelerates at 60 Hz until the planar speed is at most 1.65 m/s. An explicit pedal input or another E press cancels the request. The final chassis pose determines both landing candidates. The chosen point is reserved through the door animation. Entering, leaving, resetting and interrupting a trip release or replace that reservation.

`life/Street.ts` connects the Rapier character and Comet controller to street actors. A character move projects onto the side of a traffic footprint before the character controller sweeps the static world. A second check covers sliding. People never supply a vehicle impulse. The Comet tests its predicted translation and yaw against visible population slots and all parked cars in increments of at most 5 cm of corner travel. Rapier CCD remains responsible for permanent world geometry.

`life/Footprint.ts` implements planar separating axes and a damped impulse with an off-centre moment arm. `life/Parking.ts` updates the existing Rapier collider and the original instance slots, including the contact shadow. The chassis can rock while the ground shadow stays level. A struck car allocates a bounded 1,801-sample pose history on first use. Traffic retains path distance and adds yaw to the existing contact history. The street clock samples movement at 30 Hz and tests proposed motion against static colliders, people, the Comet, other sedans and reserved landings. A blocked proposal keeps the last valid pose. Drivers can wait for clearance or pass a displaced parked vehicle.

The crowd and family share the same contact and stumble poses. The family samples its corridor at 30 Hz and waits as a group if one member would enter an obstruction. The three-person formation bends inland around the avenue trees. Reversal reads contact and placement history. Reset clears motion, braking requests and door reservations without rebuilding meshes or the physics world.
