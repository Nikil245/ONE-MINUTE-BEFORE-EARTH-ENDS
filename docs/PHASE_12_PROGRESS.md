# T−60 — Official gameplay trailer

**One Minute Before Earth Ends** · Developed by Nikil S Suvarna · [Play now](https://t-60.onrender.com/)

[![Official gameplay trailer cover](recordings/t60-official-trailer-thumbnail.jpg)](recordings/t60-official-trailer.mp4)

[Watch the 68-second MP4](recordings/t60-official-trailer.mp4) · [Full-resolution JPEG thumbnail](recordings/t60-official-trailer-thumbnail.jpg) · [Asset credits](ASSET_LICENSES.md#phase-12)

## Master

| Property | Measured result |
| --- | --- |
| Duration | Video and audio both start at zero and run 68.000 seconds |
| Picture | 1920 × 1080 progressive, 60/1 fps, 4,080 frames, Rec. 709, 8-bit YUV 4:2:0 |
| Encoding | H.264 High, level 4.2, 18.63 Mb/s average video, two-second maximum keyframe interval |
| Audio | AAC-LC stereo, 48 kHz, 257 kb/s, −15.7 LUFS integrated, 7.7 LU range, −1.8 dBTP |
| Container | MP4, 160,621,542 bytes, metadata before media for fast start |
| Cover | 1920 × 1080 JPEG, a separate capture of Vale at the north gate with the Comet and approaching asteroid |

## Edit and sound

| Time | Picture | Sound and type |
| --- | --- | --- |
| 00–06 | Three seconds to impact. The camera pulls back as the towers collapse. | “What if you had only sixty seconds left?” Heartbeats, clock pulses and the impact at 03.00. |
| 06–15 | Debris returns, towers rise, the asteroid recedes and Vale wakes beside the fountain. | “And what if those sixty seconds never ended?” The reversed blast leads into piano and the fountain. |
| 15–27 | City flyover, park sprint, Comet entry, handbrake turn, cross traffic, a side impact and the street warning. | **EXPLORE A LIVING CITY**. Strings and percussion enter on the aerial cut. Door, engine, skid, collision and siren cues follow. |
| 27–40 | Meridian Research, B1 shutter, Earth projection, instruments, a desk photo, Vale’s badge and the Chrono-Anchor. | **DISCOVER THE TRUTH**. Vale asks “That’s me. I worked here?” |
| 40–50 | The family calls for help. Vale leads them across the street. A crowd flees and the closed bunker comes into view. | Nora’s request and Vale’s reply play over cello. **EVERY CHOICE MATTERS**. |
| 50–62 | Countdown, approach over the bridge, Comet chase, defense terminal, silo, interceptor, airborne flash and a rooftop view. | “Seven chapters. Seven destinies. One minute to change everything.” The last heartbeat falls away before the title. |
| 62–68 | Animated clock and title, **ONE MINUTE BEFORE EARTH ENDS**, **PLAY NOW**, **t-60.onrender.com** and **Developed by Nikil S Suvarna**. | The final orchestral hit lands at 62.00. Piano decays under the call to action. |

## Capture and editorial choices

All scenes were rendered afresh from the local Phase 11 game at revision `5c76f56` in Chrome on High with an RTX 3050 Laptop GPU. The earlier recordings and Gemini frames guided shot selection and the warm city palette. The cool laboratory lighting comes from the game. The trailer uses a subtle contrast curve, cooler shadows, edge shading and a clock motif in the project fonts. The thumbnail uses one in-engine frame beneath the lettering and dial.

[Capture](../scripts/phase12/capture.mjs) uses the Phase 10 camera and effects code with additional camera paths in an isolated browser. It renders 3,675 scene samples. The remaining 405 frames cover the black hold and animated title. The offline render gives every output frame its own timestamp. The editor varies cinematic time during the impact, rewind and launch. Playable motion uses the original 1/60-second controller steps. There is no frame interpolation or frame doubling. Export speed is independent of monitor refresh and real-time game performance.

The edit combines separate takes. The sprint and escort use the existing Phase 8 input route. Vehicle shots use staged initial positions and velocities, then the current vehicle controller and traffic simulation. The selected drift reached 6 m/s lateral slip with zero impact. The separate sedan collision registered an impact of 1.0. The northbound chase reached 24 m/s. The defense take starts with authorization, approaches the kiosk and triggers the actual launch interaction. The cinematic camera, trailer countdown and enlarged launch prompt are editorial presentation. The standard map, debug UI and transport controls are omitted.

OpenAI Sound generated the original instrumental. The local Kokoro.js pipeline rendered five narration cues with the Phase 10 narrator. The mix adds three short game dialogue clips, synthesized effects, gain automation and peak limiting. All speech has burned-in English captions in 60 px Manrope. The existing character rigs do not provide dialogue lip sync.

## Verification

- FFprobe verified all 4,080 presentation timestamps at exactly 1/60 second intervals. FFmpeg decoded both streams to completion. A comparison of consecutive 320 × 180 luma frames found identical samples only within the intentional pre-title blackout. The other brief dip to black is the wake-up transition at 12 seconds.
- Review covered the full timeline at half-second picture intervals and the entire encoded audio in overlapping windows. Closer checks included the traffic collision, passing pedestrian, defense prompt, launch, title and credit. The crash sound at 23.23 seconds accompanies visible contact. Silence below −65 dB lasted from 60.947 to 62.000 seconds. The AAC true peak leaves headroom.
- The narration and captions match the requested English copy. The title card was checked against the supplied developer name and domain. No debug overlays or unintended blank cuts were seen. The montage shows the badge, launch and flash, then cuts before any mission result, ending text or rescue confirmation.
- Strict TypeScript, the production build and the city browser test passed. The browser reported no warnings or errors. At 1440 × 900 the High sample measured 60 fps with a 16.8 ms p95 frame interval. Downtown measured 58.6 fps. These are local test results under concurrent encoding load.
- Gameplay, runtime assets, saves and the approved gallery are unchanged. The deliverables remain local. LinkedIn recompression and playback on physical phones have not been evaluated.

### Local playback

[Chrome playback test](../scripts/phase12/playback.mjs) ran the MP4 from start to finish at normal speed in 68.085 seconds. Chrome reported 4,080 video frames and zero dropped frames. The last observed media timestamp was 67.983333 seconds. Across 3,145 compositor callbacks, the 95th percentile difference between the browser media clock and the sampled video timestamp was 27.7 ms. This measures browser scheduling. Audio was reviewed separately from the exported file.

## Production files

The [offline scripts](../scripts/phase12/) are separate from the Vite application. The ignored local folder `.phase12/` retains the original Sound master, local Kokoro renders, stereo mix and selected cover capture. A checkout alone lacks these private production sources. The intermediate frame sequence can be regenerated. Use Chrome, FFmpeg, FFprobe, Python 3 with OpenCV, Pillow, NumPy, SciPy, FontTools and Brotli, and the existing Node dependencies.

To verify the existing export from the project root, run the following commands.

```sh
python3 scripts/phase12/check.py
node scripts/phase12/playback.mjs
```

To recapture, run Vite at `127.0.0.1:5173` and execute the following commands separately. The last two replace their corresponding deliverables. Allow about 4 GB for temporary frames. The stored `.phase12/mix.m4a` supplies the audio.

```sh
node scripts/phase12/capture.mjs
node scripts/phase12/poster.mjs
THUMB=1 python3 scripts/phase12/finish.py
python3 scripts/phase12/finish.py
```

For audio revisions, [narrate.mjs](../scripts/phase12/narrate.mjs) runs from `.phase12/` with Kokoro.js 1.2.1 installed locally and the Phase 7 model and tokenizer in `models/`. The existing `vo0.wav` through `vo4.wav` can be reused. [Mix](../scripts/phase12/mix.py) expects those five renders and the original Sound WAV in the same working folder.

```sh
cd .phase12
ffmpeg -y -i ../public/story.ogg -ar 48000 -ac 1 story.wav
python3 ../scripts/phase12/mix.py
ffmpeg -y -i mix.wav -af 'alimiter=level=0:latency=1:limit=0.8:attack=5:release=70' -c:a aac -b:a 256k mix.m4a
```

The MP4 SHA-256 is `ea8da26b6b3634b1cb1199971ac3140c0fc3dab1de820f21fa64dd6dfb6d6ba1`. The JPEG SHA-256 is `9091b144e827e1c5f17edd02273b78295599e39d31e0618b6d0a50dc81e1bd6e`.
