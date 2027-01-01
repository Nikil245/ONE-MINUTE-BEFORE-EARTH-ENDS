# Phase 10 — One minute before Earth ends

[Watch the 45-second opening with sound](recordings/phase-10-intro.mp4)

## Playing the opening

**New Story** plays the film before the first prologue card. **Watch Introduction** plays it without starting a story. **Continue Story**, **Classic Mode** and **Free Exploration** keep their original city fly-in. The countdown is held through the film and the chapter card. Reloading a Story save does not replay the film.

| Control | Action |
| --- | --- |
| Space, Escape or Skip | Go to the prologue or return to the menu when watching separately |
| P or Pause | Hold the current shot and stop both audio tracks |
| P or Resume | Continue picture and sound together |
| Tab or Settings | Adjust music, narration, sound, subtitles and accessibility preferences |

The music and narration controls apply to this opening. Character and street voices still use the existing voice slider. The two opening files total 992,265 bytes. They load on first request, independently of the MP4.

## Shot sequence

| Time | Picture and sound |
| --- | --- |
| 0–8 s | Cross the waterfront at bridge height, descend over the city and find the park. Piano and strings give way to street sounds. |
| 8–15 s | Approach Vale’s backpack, then move around to his face as he scans the square. |
| 15–23 s | A billboard changes to an emergency alert. A phone rings, a man looks up from a bench and the camera tilts to the asteroid. |
| 23–30 s | Pedestrians flee. The camera closes in behind Vale, then tracks the burning asteroid as the drums build. |
| 30–37 s | The impact reverses through the same destruction simulation. Traffic rolls back and Vale comes to beside the fountain. |
| 37–45 s | The vault, family, Earth display, anchor, interceptor and sprint appear in short cuts before the title. No mission outcomes are shown. |

## Production notes

The original Gemini video guided the bridge alignment, fountain framing, amber light and shift to a dark orange sky. The opening uses the existing game world and animation rigs. The idle pose includes a head turn and a downward glance. The wake-up reuses the hand and head animation with an eyelid-style transition. The character has no individual eyelid controls. High adds a depth-dependent background blur in selected shots. The color grade and title canvas are confined to the opening.

The narrator uses Kokoro’s `am_onyx` voice. Vale keeps `bm_daniel`. Ten timed lines preserve the supplied text. The music track combines the original instrumental from Sound with synthesized effects and a volume envelope under narration. See [asset credits](ASSET_LICENSES.md#phase-10) and [implementation details](ARCHITECTURE.md#phase-10-opening).

## Reproducing the checks

Build with `npm run build`. Start Vite on port 5173 and the production preview on 4173. The production checks require Chrome and the Playwright Firefox binary.

```sh
node tests/phase-10/playback.mjs
node tests/phase-10/production.mjs
node tests/phase-9/campaign.mjs
node tests/phase-9/production.mjs
node tests/phase-9/profile.mjs
```

The [export script](../tests/phase-10/capture.mjs) samples the actual engine at 30 Hz, composites the same title and subtitle layer and mixes both tracks at their default levels. It omits the browser transport controls. Run `node tests/phase-10/capture.mjs` with FFmpeg installed to replace the MP4.

## Gallery

| Opening shots | | |
| --- | --- | --- |
| ![Bridge in the morning light](screenshots/phase-10/bridge.jpg) | ![The fountain](screenshots/phase-10/fountain.jpg) | ![Vale looks around](screenshots/phase-10/vale.jpg) |
| **The warning** | | |
| ![The emergency broadcast](screenshots/phase-10/alert.jpg) | ![Sixty seconds remain](screenshots/phase-10/countdown.jpg) | ![The incoming asteroid](screenshots/phase-10/asteroid.jpg) |
| **Impact and return** | | |
| ![Impact](screenshots/phase-10/impact.jpg) | ![The family](screenshots/phase-10/family.jpg) | ![Title](screenshots/phase-10/title.jpg) |

The [full set of 15 frames](screenshots/phase-10/) also shows the aerial view, park bench, awakening, laboratory, launch and run.

The 1280 × 720 production check also covered the menu, paused picture, volume controls and first playable frame. Escape from Watch Introduction returned to the menu. Escape from New Story led to the prologue.

![Menu, playback, settings and handoff](screenshots/phase-10/controls.jpg)

## Verification

- TypeScript checking and the Vite production build passed.
- The interactive browser test skipped at 1.40, 31.44, 39.81 and 41.22 seconds using Space, Escape and the visible button. It also checked normal completion, shot cleanup, pause and resume, subtitle timing and visibility, master mute, independent gains and reuse of both audio files across replays. Both save strings survived Watch Introduction unchanged. Continue resumed the seeded chapter with the full minute.
- The campaign regression followed all seven routes in sequence with a stepped clock. Bunker, family, scientist, humanity, second chance, sacrifice and break-loop all completed. Retry, reload, migration of a legacy Classic save, Story isolation and Free Exploration passed.
- Chrome and Firefox passed the production campaign smoke test at 1280 × 720. This covered skipping into the prologue, timed and skipped briefings, captions, Journal isolation, reload and Continue.

## Delivery and review

The [MP4](recordings/phase-10-intro.mp4) contains 1,350 frames of H.264 at 1920 × 1080, 30 fps, with 48 kHz stereo AAC. Duration is 45.000 seconds and file size is 73,960,660 bytes. FFmpeg decoded the entire file without errors. The reviewed mix measured −17.7 LUFS integrated, 8.6 LU loudness range and −2.3 dBTP. The final AAC stream matched the reviewed stream byte for byte.

Review covered the soundtrack from beginning to end and half-second frame samples across the film. The first export had a passerby crossing Vale’s face. Moving the portrait camera inside the pedestrian path kept him in view. The eyelid transition now invalidates the cached title layer while the captions remain unchanged. A frame check at 12 Hz and an automated opacity test cover that cut.

## Real-time performance

The production test measured animation-frame intervals at 1440 × 900 on High with an RTX 3050 4 GB Laptop GPU. Each browser ran separately with the laptop on external power and video encoding stopped. Timing starts on the New Story click, includes loading and decoding the tracks, and ends when the prologue card appears. Cue offsets compare the first observed subtitle frame with the Web Audio playhead. They exclude speaker and display latency.

| Browser | Click to card | Mean fps | p95 frame | Longest frame | Frames over 33.5 ms | Cue offset |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chrome 158.0.8127.36 | 45.175 s | 59.92 | 16.7 ms | 59.9 ms | 1 | −1 to +18 ms |
| Firefox 162.0.1 | 45.242 s | 59.64 | 17.14 ms | 41.72 ms | 2 | −4 to +16 ms |

Both full playthroughs displayed all ten captions in order. The timer stayed hidden throughout the opening and briefing. The first visible gameplay clock read **01:00**. Neither browser requested an MP4, exposed the development hooks, advanced the chapter or unlocked an ending. The production output contains the two audio files and no video.

These averages approach 60 fps. Some frames exceeded the 16.7 ms budget. Performance also varied under load. An earlier pass during video encoding averaged 49.01 fps in Chrome and 43.61 fps in Firefox. A separate Chrome pass on battery averaged 46.45 fps. The export samples the engine at fixed intervals, so its 30 fps cadence is independent of live playback.

## Gameplay and resource stability

After the opening, Chrome on High averaged 60.00 fps in each 600-frame development sample. The prologue’s p95 frame took 16.8 ms and Free Exploration’s took 16.7 ms. The exploration stress test advanced 32 traffic signal cycles over 576 simulated seconds. Four renderer samples each reported 202 geometries, 61 textures and 78 shader programs. The largest measured traffic step at a cycle boundary was 0.357 m. These counts cover the sampled renderer resources only.
