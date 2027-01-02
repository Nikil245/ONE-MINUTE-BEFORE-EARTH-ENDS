# Asset ledger

## Local texture maps

Each row links to the original asset. I checked the [Poly Haven asset license](https://polyhaven.com/license) and the [texture catalog](https://api.polyhaven.com/assets?t=textures) for provenance. All five sets are covered by the [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/). Attribution is optional. The eight files are local 1024² JPEG maps in `public/textures/`. Base names below are diffuse maps. The suffixes `_nor_gl` and `_rough` identify OpenGL normals and roughness.

| Asset and source | Artist | Local file names | License |
| --- | --- | --- | --- |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | `asphalt_02.jpg`, `asphalt_02_nor_gl.jpg`, `asphalt_02_rough.jpg` | CC0 |
| [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) | Charlotte Baglioni | `concrete_pavement.jpg`, `concrete_pavement_nor_gl.jpg` | CC0 |
| [Grass Ground](https://polyhaven.com/a/grass_ground) | Charlotte Baglioni | `grass_ground.jpg` | CC0 |
| [Large Floor Tiles 02](https://polyhaven.com/a/large_floor_tiles_02) | Rob Tuytel | `large_floor_tiles_02.jpg` | CC0 |
| [White Plaster 02](https://polyhaven.com/a/white_plaster_02) | Rob Tuytel | `white_plaster_02.jpg` | CC0 |

## Typography

| Family and source | Author | Local delivery | License and requirement |
| --- | --- | --- | --- |
| [Manrope](https://github.com/googlefonts/manrope) | Manrope Project Authors | `node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2` | SIL OFL 1.1. Retain notices in `public/licenses/Manrope.txt`. |
| [Barlow Condensed](https://github.com/jpt/barlow) | Barlow Project Authors | `node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2` plus WOFF fallback | SIL OFL 1.1. Retain notices in `public/licenses/BarlowCondensed.txt`. |

Vite copies font binaries into hashed local build assets. No font CDN is used.

## Project originals and reference

- Phase 4 adds original project geometry, screen graphics, noise textures and effects in `src/loop/` and `src/shaders/asteroid.glsl`. The asteroid and plume use the installed Three.js `examples/jsm/math/SimplexNoise.js` addon under the existing MIT notice in `public/licenses/three.txt`. The alarm, heartbeat, rocket and impact sounds are synthesized locally in `src/loop/Warnings.ts`. The game captures in `docs/screenshots/phase-4/` and `docs/recordings/phase-4.mp4` use the same project assets. No separate license is granted for the project originals.

- Comet V2 is original T−60 artwork from [the Blender builders](../scripts/vehicles/build_comet.py) and `art/vehicles/comet.blend`. Production `public/models/vehicles/comet.glb` is a byte-for-byte copy of `art/vehicles/comet-v2.glb`. All geometry and 19 PBR materials are local and project-authored. No external textures or third-party vehicle assets. The driving poses and synthesized vehicle sounds follow the same project-original terms.
- [scripts/vehicles.mjs](../scripts/vehicles.mjs) builds the original background sedan (`npm run vehicles`, `public/models/vehicles/sedan.glb`). Its historical interim coupe is obsolete.
- The T−60 project also created the wordmark and icons in `index.html`, canvas advertisements, signs, environment map, water normals, vegetation, buildings, street props and remaining models in `src/world/`. The noise-based ambience is generated in `src/core/Ambience.ts`. These are project originals with no third-party asset attribution requirement. No standalone redistribution license is specified.
- The owner supplied the Gemini reference clip in `references/`. Its frames are study material. Ownership and external redistribution rights are unverified. Neither video nor frames ship in `dist/`.
- Screenshots in `docs/screenshots/` are captures of this WebGL prototype.

## Runtime software

The npm lockfile pins library versions. [Three.js and its addons](https://github.com/mrdoob/three.js) use MIT and [Rapier](https://github.com/dimforge/rapier.js) uses Apache 2.0. Copies are in `public/licenses/three.txt` and `public/licenses/Apache-2.0.txt`. [GSAP](https://gsap.com/standard-license/) ships under its own standard license. Preserve package notices and review the applicable terms before distribution.

## Phase 2 character

Both inputs came directly from Grab3D. The [Grab3D license](https://grab3d.com/license/) identifies its models as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), permitting modification and commercial reuse without mandatory credit. Preserve this provenance for future edits. No Mixamo assets or commercial game files are used.

| Source and author | Original file | Included work in `public/models/characters/meridian.glb` |
| --- | --- | --- |
| [Man Base Mesh, Grab3D](https://grab3d.com/models/characters/man-base-character/) | [Rigged GLB](https://grab3d.com/dl/man-base-character-rigged/man-base-character-rigged.glb) | Adapted adult head, face, hair, ears, neck, skin and hair textures. CC0. |
| [Hoodie Teen, Grab3D](https://grab3d.com/models/characters/hoodie-teen/) | [Rigged GLB](https://grab3d.com/dl/hoodie-teen-rigged/hoodie-teen-rigged.glb) | Reshaped clothed body, hands, footwear, hood and bag, normal and color maps, transferred skin influences and partial walk/run arm motion. CC0. |

The runtime uses one locally built derivative. The model's 23-joint hierarchy, fitted proportions, dye masks, custom tailoring, bag spring and clip authoring code are in this project. The exporter samples source shoulder and elbow rotations for WALK, RUN and SPRINT. All root and leg paths, contact timing, blending, idle, turns, jump, flight, landing and upward gaze are authored here. The footstep, takeoff and landing effects are original Web Audio synthesis. No third-party audio samples or music are embedded. These additions follow the same project-original terms described above.

The workshop uses the downloads named `man.glb` and `outfit.glb` in a separate input folder. Their SHA-256 digests are recorded below for repeatable builds.

```text
3038f56e1225d0ef9692189ed19ff688f1424e669281148a4cc6995fed568496  man.glb
19a4e86810479ce1586b8447b97f8de2186341534795b22305e904c70e2527f9  outfit.glb
a26ae9c0769df35b03943509e9a481965f6f8d0749563de28b8aa1ff33551128  public/models/characters/meridian.glb
```

## Phase 5

The blast doors, shelter, research equipment, orbit display, continent outlines, badge layout, signs, rooftop and effects are original project work in `src/world/{Architecture,Facilities,Lab,Sublevel,Vault}.ts` and `src/loop/`. Audio additions are synthesized by the existing Web Audio graph. These carry the same project-original terms as Phase 4. No new external model, texture, music, font or sound library was added.

I inspected the three existing project game captures used in `src/world/Lab.ts`. The ID portrait uses `docs/screenshots/phase-2/03-front.jpg`. The desk prints use `docs/screenshots/central-park.jpg` and `docs/screenshots/research-facility.jpg`. They depict the original city and the protagonist documented above. Vite emits hashed local copies. The gallery originals are unchanged. The new captures in `docs/screenshots/phase-5/` and `docs/recordings/phase-5-*.mp4` are also project gameplay. No Gemini frame or video is used in the runtime.

## Phase 6

- `src/life/Wardrobe.ts` and `Crowd.ts` adapt the existing `public/models/characters/meridian.glb` at load time. The verified SHA-256 still matches the Phase 2 derivative above. The face and clothing use the same two Grab3D CC0 sources. The civilian fitting, hat, hair, dyes, seated pose and animation shader in `src/shaders/crowd.glsl` are project originals. Skeleton cloning uses the installed Three.js SkeletonUtils addon under the existing MIT notice.
- `src/life/Traffic.ts` instances the original `public/models/vehicles/sedan.glb` built by `scripts/vehicles.mjs`. The wheel pivots and radius follow that builder. The player car remains the original Comet V2. Neither GLB changed.
- `src/life/StreetSound.ts` synthesizes motors, horns and sirens with Web Audio. The added storefront geometry, wind, atmospheric motes, flame and dust use the project's existing materials and particle system. These additions follow the same project-original terms as Phase 5. There are no new downloads in the runtime or new third-party assets.
- `docs/screenshots/phase-6/` and `docs/recordings/phase-6.mp4` contain gameplay captured from this project. The recording uses the game's own sound graph. No reference footage or external soundtrack is included.

## Phase 7

- `public/voices.ogg` contains 21 original English lines. The script, timing, voice IDs and bank offsets are in `src/life/dialogue.json`. All speech was synthesized locally on CPU with [Kokoro.js](https://github.com/hexgrad/kokoro/tree/main/kokoro.js) 1.2.1 using the [Kokoro 82M v1.0 ONNX conversion](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) of [Hexgrad's Kokoro](https://huggingface.co/hexgrad/Kokoro-82M). The package license and model card identify Apache 2.0. A copy is in [public/licenses/Apache-2.0.txt](../public/licenses/Apache-2.0.txt). The CPU model file `onnx/model_quantized.onnx` had SHA-256 `fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478`.
- The stock voice presets were `am_michael`, `am_puck`, `bm_george`, `am_fenrir` and `bf_emma`. FFmpeg trimmed silence, normalized each line toward −17 LUFS and encoded the joined 24 kHz mono mix as Opus. Only the rendered speech and its cue data ship. The synthesis package, weights and voice presets are absent from the build.
- `src/world/prints/{portrait,central-park,research-facility}.jpg` are small derivatives of the three project screenshots credited under Phase 5. The portrait is cropped to the badge. The gallery originals are unchanged.
- The handset geometry, loudspeakers, contact sounds, road shader changes, tyre trails, dashboard map and dialogue are original project work. The handsets use the existing Three.js addons under the MIT notice. The new [stills](screenshots/phase-7/) and [recording](recordings/phase-7.mp4) use the game's renderer and sound. No reference footage, soundtrack or remote voice service is used.

## Phase 8

- `public/story.ogg` originally contained 24 lines (67.045 seconds including separators) for Vale, Milo, Dr. Chen, Nora and Sam. [Cue sheet](../src/story/lines.json) records the script, cast, voice presets, speeds, durations and offsets. This uses the same local [Kokoro.js 1.2.1](https://github.com/hexgrad/kokoro/tree/main/kokoro.js) and [Kokoro 82M ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) pipeline credited above under [Apache 2.0](../public/licenses/Apache-2.0.txt). The quantized CPU model checksum matches Phase 7. Presets are `bm_daniel`, `am_michael`, `af_alloy`, `af_heart` and `am_liam`. FFmpeg trimmed and normalized each line toward −17 LUFS, then packed 24 kHz mono PCM with 250 ms separators into Opus. Only the rendered bank and cue sheet ship.
- The family reuses the [Phase 6](#phase-6) crowd mesh, rig and animation clips with project-authored wardrobe, proportions, movement and hand poses. The B1 console, trajectory display and control sounds are original project work.
- `src/story/echo.jpg` is a crop of the project's Phase 5 anchor shot. `src/ui/prints/` uses crops of the Phase 5 intercept, radio, identity and tomorrow frames and the Phase 8 [vault](screenshots/phase-8/thanks.jpg), [deflection](screenshots/phase-8/arc.jpg) and [manual hold](screenshots/phase-8/promise.jpg) frames. The [stills](screenshots/phase-8/) and the [family](recordings/phase-8-family.mp4), [research](recordings/phase-8-second.mp4) and [secret route](recordings/phase-8-sacrifice.mp4) videos are local game captures. The recordings use the game's Web Audio mix. No external footage or music is included.

## Phase 9

The [cue sheet](../src/story/lines.json) and `public/story.ogg` now contain 32 original lines (100.647 seconds including separators and encoder padding). The eight new chapter cues use Vale’s existing `bm_daniel` preset and the same local Apache 2.0 Kokoro pipeline described above. The first 24 clips were repacked from cached audio. The [screenshots](screenshots/phase-9/) are local gameplay captures. No music, reference footage or third-party game assets were added.

## Phase 10

- `public/opening-voice.ogg` contains the ten [narration cues](../src/opening/cues.json) from the supplied opening script. The existing local Kokoro.js and Kokoro 82M ONNX pipeline credited under Phase 7 rendered the `am_onyx` narrator. Vale retains `bm_daniel`. The [Apache 2.0 notice](../public/licenses/Apache-2.0.txt) remains bundled. FFmpeg trimmed pauses, adjusted pacing and normalized the speech before assembly at 48 kHz.
- `public/opening-score.ogg` is an original instrumental cue generated for T−60 with OpenAI Sound. The stereo mix includes locally synthesized fountain and wind noise, phone alerts, pulses, impact and launch effects. Gain automation lowers the accompaniment under the spoken lines. No external recording or music sample was imported.
- [Opening film](recordings/phase-10-intro.mp4) and [stills](screenshots/phase-10/) use the local game renderer, existing assets and fonts. The Gemini video informed composition only. The runtime downloads the two Opus tracks on first playback. The exported film stays outside the production bundle.

## Phase 12

- [Official gameplay trailer](recordings/t60-official-trailer.mp4) and [cover frame](recordings/t60-official-trailer-thumbnail.jpg) use new renders from T−60. The city, Vale, vehicles, effects, rigging and photographic props retain the sources and terms above. The cover comes from a separate in-engine camera angle. No reference video, third-party footage or generated gameplay imagery appears in either file.
- The typography uses the existing Barlow Condensed 800 and Manrope variable font files under SIL OFL 1.1. See [Barlow](../public/licenses/BarlowCondensed.txt) and [Manrope](../public/licenses/Manrope.txt). FontTools makes temporary local render copies. Only rasterized lettering appears in the exports.
- OpenAI Sound generated an original 68-second orchestral instrumental for this trailer. The local stereo master is in the private production workspace under `.phase12/music-68s-*.wav`, SHA-256 `971266317c4fe4507624c60bad64220645556e1c1993ec9bbf9460f5b342f05a`. This is generated project audio subject to the applicable OpenAI terms. No commercial recording or external sample was imported. The heartbeat, engine, siren, impact, skid, launch and other effects are original synthesis in [mix.py](../scripts/phase12/mix.py).
- The narration uses the existing Phase 7 and 10 Apache 2.0 Kokoro.js 1.2.1 pipeline with the stock `am_onyx` voice. The locally verified quantized model hash matches Phase 7. Vale and Nora use the project’s existing `badge`, `family` and `run` recordings from `public/story.ogg` under the Phase 8 credits. Only the mixed AAC stream is distributed here.

## Phase 13

- [Gameplay recording](recordings/phase-13-asteroid-destruction.mp4) and [comparison frames](screenshots/phase-13/) come from T−60. Existing city, character, prop, dialogue and font credits above apply. The fracture mesh, instanced debris, shock front, lighting, shaders and camera paths are original project work. No reference footage or additional third-party models or textures were imported.
- `public/interception.ogg` is an original stereo effects cue for T−60. OpenAI Sound generated the source effects under the applicable OpenAI terms. The private 17-second source WAV has SHA-256 `980a4a1173f5907b964897cf15b947b44452b2a08a57e7444bd5dd457a43affa`. [The local mix script](../tests/phase-13/sound.py) layers original synthesized sub-bass, harmonics, noise, fracture transients, passing debris and echoes. FFmpeg encoded the runtime Opus file, SHA-256 `f410df86a2664c1b437602c699d94b8a5e12de6e013189867f4195122ddd8053`. No commercial music or third-party samples were added.
- [Ignition detail](screenshots/phase-13/ignition.jpg) is the unaltered source frame at 3.20 seconds from the recorded Classic run. The export uses the game's existing warning and Vale dialogue alongside the new effects. See the [Phase 13 report](PHASE_13_PROGRESS.md#recording-verification) for the finished file hash and audio checks.

## Phase 14

- `public/models/vehicles/sedan.glb` remains the original T−60 background sedan from [the vehicle builder](../scripts/vehicles.mjs). Indexing identical vertices changes its binary representation. The source, authorship and existing project terms remain unchanged. The resulting file has 182,844 bytes and SHA-256 `121aa129dfc49058d3637f2ad4e0e721ed92a78015865e8b59ee42721388d630`.
- The [performance recording](recordings/phase-14-performance.mp4) uses local T−60 gameplay, the existing Web Audio mix and a live measurement overlay. Existing character, city, sound and vehicle credits apply. No external media or new runtime dependencies were added.
