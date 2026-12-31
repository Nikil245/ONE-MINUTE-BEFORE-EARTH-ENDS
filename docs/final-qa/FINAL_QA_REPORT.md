# T−60 — Final Independent QA Report (Submission Day)

**Date:** 31 December 2026  
**Branch:** `gemini-final-qa` (base commit `1f9e459`, clean production tree)  
**Test Environment:** Linux Zorin OS, Node `v20.20.2`, NVIDIA GeForce RTX 3050 4 GB Laptop GPU, Chrome `158.0.8127.36` (ANGLE OpenGL 4.5), Firefox `162.0.1` (Playwright build, hardware WebGL2)

---

## Executive Submission Verdict: **GO (Zero Submission Blockers)**

T−60 is **ready for competition submission and static deployment**.

- **Zero submission-blocking bugs** were found in production gameplay, builds, asset loading, licensing, or cross-browser compatibility.
- **All four endings** (`Humanity Saved`, `Beneath the City`, `The Scientist`, and `Break the Loop` via live Comet V2 driving) were **independently verified end-to-end on live unpaused `requestAnimationFrame`**, reaching `100%` (`4 OF 4 ENDINGS`) in the Discovery Journal with zero console, page, or network errors.
- **Both Chrome 158 and Firefox 162.0.1** loaded and ran the production `dist/` preview cleanly at **~60 FPS** (`Chrome: 60.00 FPS / 16.8 ms p95`, `Firefox: 59.95 FPS / 17.22 ms p95`) with zero failed requests, zero third-party network calls, all four license texts reachable over HTTP 200, and `window.review` / `F2` / `F3` fully stripped.
- **Root cause of the Phase 6 missed Comet prompts (`COMET=1 production-route.mjs`) is solved** (see [`COMET_PROMPT_ROOT_CAUSE.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/final-qa/COMET_PROMPT_ROOT_CAUSE.md)): it is primarily an open-loop wall-clock replay sensitivity triggered by `0-step`/`2-step` accumulator phase beats in [`src/vehicle/Vehicle.ts:101-132`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L101-L132) — **not** a human driving failure — alongside three minor real-player prompt edge cases in `Vehicle.available()` that have straightforward 5-line fixes.
- **Non-blocking polish findings** (detailed in [`BUG_REPORT.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/final-qa/BUG_REPORT.md) and [`CODEX_HANDOFF.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/final-qa/CODEX_HANDOFF.md)):
  1. `FQA-01` (Medium): Detached `Vehicle.elapsed` reset (`this.elapsed = 0`) causes sub-frame phase beats on variable/non-60 Hz clocks and breaks open-loop `COMET=1` replays.
  2. `FQA-02` (Medium): Real player Comet entry dead zones (`local.z * side > 1` at rear-left quarter panel, permanent `this.side = -1` driver-door lockout after forced passenger exit, and `|local.y| >= 0.30 m` cutoff).
  3. `FQA-03` (Medium): Settings modal (`dialog`) overflows `1280×720` vertically (`scrollHeight 743–748 px > 676.8 px max-height: 94vh`), pushing the `Done` button below the fold on 720p screens.
  4. `FQA-04` (Low): Orphaned pedestrian cast shadow when Comet drives over a culled pedestrian (`Crowd.ts:155` culls body, `Traffic.ts:106-112` keeps shadow).
  5. `FQA-05` (Low): Occasional single-frame `49.9 ms` stutter on High preset when crossing 17 m static shadow-map refresh boundaries (`Renderer.ts:138`).
  6. `FQA-06` (Low): `1.39 MB` of unresized Phase 1/2 screenshots bundled via `src/world/Lab.ts` (non-blocking; `dist/` is 17 MiB total).
  7. `FQA-07` (Low): Direct Comet incursion makes ambient traffic sedans visually pop out and back in (documented Phase 6 design limit).

---

## 1. Existing Regression Suite Verification (All Run Sequentially on Idle GPU)

| # | Suite / Command | Result | Key Measured Evidence |
| --- | --- | --- | --- |
| 1 | `npm run typecheck && npm run build` | **PASS** | `tsc --noEmit` clean; Vite built `dist/` (`17 MiB`) in `1.31 s` |
| 2 | `node tests/comet-v2/validate-comet-v2.mjs` | **PASS (29/29)** | `600,300` bytes, `18,870` tris, `0` NaN/Inf, all 19 nodes & 10 anchors valid |
| 3 | `T60_STILLS=/tmp/t60-fqa-dev npm run test:browser` | **PASS** | High/Med/Low/Downtown/Waterfront all `60 FPS` (`16.7–16.8 ms` p95), `0` errors |
| 4 | `PREVIEW=1 T60_URL=http://127.0.0.1:4173/ ... npm run test:browser` | **PASS** | Ready in `2,174 ms`, `0` warnings, `0` errors |
| 5 | `npm run test:player` | **PASS** | 23 joints, 48,913 tris, 10 states, 30/60/144 Hz identical (`1.795/3.801/6.800 m/s`, `0.913 m` jump), `0` air/blocked steps |
| 6 | `WITH_PREVIEW=1 node tests/gemini-qa/run-all.mjs` | **PASS (40/40)** | Groups A–E all passed (`8+9+7+9+7`), including production `A8` |
| 7 | `node tests/gemini-vehicle-qa/run-all.mjs` | **PASS (56/56)** | `0` failed, `0` pending; all entry/exit/driving/collision/reset/audio checks pass |
| 8 | `node tests/phase-4/gameplay.mjs` | **PASS** | All interruption/restoration/boundary/audio/preset checks pass; `0` warnings/errors |
| 9 | `node tests/phase-5/gameplay.mjs` | **PASS** | All 4 endings + Comet route completed cleanly (`humanity`, `bunker`, `scientist`, `break-loop`, `car`) |
| 10 | `node tests/phase-5/regression.mjs` | **PASS** | Migration, 75 s live frame clamp (`0.25 s`), journal pause, 20 lab/reset cycles, failed timeline, fresh start, teardown |
| 11 | `node tests/phase-5/preview.mjs` (Chrome) | **PASS** | Chrome `158.0.8127.36`, live clock `00:59`, `F2`/`F3` blocked, Journal clean |
| 12 | `FIREFOX=1 node tests/phase-5/preview.mjs` (Firefox) | **PASS** | Firefox `162.0.1` (`PLAYWRIGHT_BROWSERS_PATH=/home/nikil/.local/share/Trash/files/.phase6/browsers`), live clock `00:59` |
| 13 | `node tests/phase-6/city-life.mjs` | **PASS** | `look: 40, run: 36, parked: 3, crossings: 28, turned: 18, stopped: 18, bodies: 2, colliders: 1106, loops: 3, clearance: 0.65` |
| 14 | `node tests/gemini-phase4-qa/phase4-gameplay-qa.mjs` | **PASS (54/56, 2 expected WARNs)** | `0` failures, `0` console/page/network errors; 2 expected dev-only WARNs (manual uncapped `Timeline.advance(75)` and dev `F2`) |
| 15 | `node tests/phase-5/production-route.mjs` (Sprint) | **PASS** | `58.25 s`, `60.00 FPS`, `16.8 ms` p95, `break-loop` unlocked |
| 16 | `COMET=1 node tests/phase-5/production-route.mjs` | **FAIL (Reproduced!)** | `59.99 FPS`, `16.8 ms` p95; missed `1525 Scan Meridian ID` & all subsequent prompts (root-caused in [`COMET_PROMPT_ROOT_CAUSE.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/final-qa/COMET_PROMPT_ROOT_CAUSE.md)) |
| 17 | `node tests/phase-5/profile.mjs` | **PASS** | All 10 High scenes (`2,230` frames): `60.0 FPS`, `16.7–16.8 ms` p95, **`16.8 ms` max** |

---

## 2. Independent Final QA Verification Results (`tests/final-qa/`)

### 2.1 Real-Time Verification of All Four Endings (`verify-endings-and-life.mjs`)

All four endings were completed sequentially in one isolated browser session running strictly on **live unpaused `requestAnimationFrame`** (zero `review.pause`, zero teleporting, zero timer edits), using closed-loop keyboard & mouse events:

| # | Ending | Method | Real-Time Trigger | Verification Notes |
| --- | --- | --- | ---: | --- |
| 1 | **Humanity Saved** | Live sprint (`Park -> Meridian -> Coastal Defense`) | **51.73 s** (`4917` at `21.20 s`) | Loop 1; saved immediately to `localStorage` (`['humanity']`) |
| 2 | **Beneath the City** | Live sprint (`Downtown Notice -> Vault 07 Keypad -> Lift`) | **39.12 s** | Loop 2; blast doors opened, shelter & radio loss cinematic played; saved |
| 3 | **The Scientist** | Live sprint (`Lost Property Briefcase -> Meridian Gate -> Shutter -> B1 Lift -> Console`) | **56.46 s** | Loop 3; found `vale-id` AND reached playable B1 sublevel (`Y = -17.96 m`) in one live loop; saved |
| 4 | **Break the Loop** | **Live Comet V2 Driving** (`Park -> reverse east to Meridian (22.60 s) -> B1 Shutdown -> drive west to Coastal Defense (47.48 s) -> Launch`) | **50.10 s** | Loop 4 (`FINAL LOOP · NO REWIND`); Leg 1 parked `[100.99, 0, -26.02]`, Leg 2 parked `[-95.15, 0, -25.94]`; `4 OF 4 ENDINGS` (`100%`) verified in Journal |

**Console / page errors across all four live endings:** `0`.

### 2.2 Pedestrian & Traffic Behavior (Panic, Destruction, Rewind, Collisions)

Verified via `verify-endings-and-life.mjs` + `tests/phase-6/city-life.mjs`:

- **Preset Density Scaling:** `High = 40 people / 18 cars`, `Medium = 32 / 15`, `Low = 25 / 12` — switches cleanly live without restarting or leaking resources.
- **Behavioural Arc:**
  - `T = 0..10 s`: `4` seated bench patrons, walkers strolling (`avg 0.71–1.19 m/s`), traffic stopping cleanly at red signals (`18/18` cars stopped, zero red-light crossings).
  - `T = 23 s`: `39/40` pedestrians turned toward the northern sky (`look > 0.5`).
  - `T = 38 s`: `34/40` pedestrians sprinting away (`speed > 2.5 m/s`, seated patrons stood up and fled).
  - `T = 50 s`: `3` coastal-ring cars parked with hazard lights (`abandonedT50 = 3`), remaining traffic accelerating (`rush`), emergency sirens active in `StreetSound`.
  - `T = 61 s` (Impact) & `T = 65 s` (Rewind): `Simulation` plays recorded scalar tracks strictly backwards; exact Loop 2 `T = 0.00 s` restoration measured **`0.0000 m` car drift** and **`0.0000 m` pedestrian drift**.
- **Incursion / Overlap Findings:**
  - Drivers yield to both the protagonist (`3.6 m` margin) and Comet (`0.65 m` kerb clearance).
  - If the Comet drives directly into a pedestrian or sedan, the actor is visually culled (`pedCulled = true`, `trafficPoppedOut = true`) rather than physically colliding (documented lightweight design in `PHASE_6_PROGRESS.md`).
  - **Confirmed minor visual bug (`FQA-04`):** When the Comet overlaps a pedestrian, `Crowd.ts:155` hides the pedestrian mesh (`crowdVisibleTotal: 18 -> 17`), but `Traffic.ts:106-112` does **not** apply the Comet footprint check to pedestrian ground shadows (`shadowInstances: 98 -> 98`), leaving an orphaned dark shadow under/beside the Comet.

### 2.3 Collisions, Performance & 10-Loop Memory Stability

- **Phase 5/6 New World Colliders:** Sprint collision probes verified solid blocking and grounded behavior on Vault 07 exterior shell (`Z = -141.23`), Downtown notice board (`Z = -84.89`), Lost Property casework (`Z = 71.74`), closed Meridian gate (`Z = -35.54`), and Waterfront south seawall (`Z = 148.44`).
- **10-Loop Stability (Loops 2 -> 12, full impact + rewind every cycle):**
  - Geometries: `201 -> 201` (`Δ = 0`)
  - Textures: `60 -> 60` (`Δ = 0`)
  - Shader programs: `76 -> 76` (`Δ = 0`)
  - Rapier bodies / colliders: `2 / 1,106 -> 2 / 1,106` (`Δ = 0`)
  - JS Heap: `104.52 MB -> 102.40 MB` (no growth; GC stable)
- **RTX 3050 Hardware Performance (`1440×900`):** Full breakdown in [`PERFORMANCE_AND_HOSTING.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/final-qa/PERFORMANCE_AND_HOSTING.md). Summary: **60.00 FPS** (`16.7–16.8 ms` p95/max) across Park High/Medium/Low and Production Preview; **59.51 FPS** (`16.8 ms` p95, single `49.9 ms` shadow-anchor refresh spike) during active High Downtown sprint.

### 2.4 Cross-Browser Production Preview (`cross-browser-prod.mjs`)

Tested directly against compiled `dist/` served at `http://127.0.0.1:4173/`:

| Check | Chrome `158.0.8127.36` | Firefox `162.0.1` |
| --- | --- | --- |
| Cold Load to `Enter City` | `2,206 ms` | `2,257 ms` |
| WebGL2 Renderer | `NVIDIA GeForce RTX 3050 4GB` (ANGLE GL 4.5) | Hardware WebGL2 (`GTX 980` masked string) |
| Live Production Frame Pacing (Medium, 60 frames) | **`60.00 FPS`**, p95 `16.8 ms`, max `16.8 ms`, `0` >33 ms | **`59.95 FPS`**, p95 `17.22 ms`, max `17.28 ms`, `0` >33 ms |
| Failed Requests / Third-Party Requests / Console Errors | `0 / 0 / 0` | `0 / 0 / 0` |
| `window.review` Stripped & `F2`/`F3` Disabled | **PASS** | **PASS** |
| All 4 `licenses/*.txt` HTTP 200 | **PASS** | **PASS** |
| Live Countdown & Journal Pause | **PASS** (`01:00 -> 00:59`, pauses on `J`) | **PASS** (`01:00 -> 00:59`, pauses on `J`) |
| `1280×720` Settings Modal Layout (`FQA-03`) | `scrollHeight 743 > 676.8 px`; `Done` overflows bottom (`click` blocked without scroll; `Escape` closes) | `scrollHeight 748 > 676.8 px`; `Done` overflows bottom (Playwright scrolled/clicked ok) |

### 2.5 First-Time Player Experience (FTUE) Audit

Inspected from a clean browser profile (`localStorage` empty):
- **Title Screen:** Clean, atmospheric, zero clutter: `"TIME LOOP SURVIVAL · One Minute. Infinite Possibilities. · ENTER CITY · SETTINGS · SOUND ON · JOURNAL 0 / 4"`.
- **Clean Journal (`0%`):** Shows `1 LOOP / 0 OF 4 ENDINGS`, hides all 4 ending names and all 5 clue details (`Unidentified signal`), zero spoilers (`Vale|Scientist|Chronos|Beneath|7304|4917` regex = no match), and gives three non-spoiler trackable leads (`Main objective`, `Downtown notice`, `Lost property`).
- **Opening HUD:** Immediately displays `01:00` countdown, `01 / DISCOVER THE TRUTH — Meridian Research` with live distance waypoint, world-projected `COMET ▾` cue (`3–35 m` on Loops 1–2), and a clear 7-second control strip (`WASD Move · Shift Sprint · Space Jump · E Interact / Drive · L Look up · J Journal · Tab Settings`).
- **WebGL2 & Mobile Guards (`src/main.ts:144-149`):** Non-WebGL2 browsers display `"Enable WebGL2 and hardware acceleration, then reload."`; coarse-pointer touch devices display `"Keyboard and mouse required"`.
- **Minor UX observation:** While driving the Comet, the HUD shows the speedometer (`KM/H`, `D/R/N`, `LIGHTS`) and `#notice` (`"Stop to exit"`) if `E` is pressed while moving, but does not display a subtle `[E] Exit` cue when stopped — manageable because Settings (`Tab`) documents `"Interact · Enter · Exit when stopped: E"`.

### 2.6 Static Hosting Readiness & Asset Licenses

- **`dist/` Size & Structure:** `17 MiB` total, strictly relative asset paths (`./assets/...`, `./models/...`, `./textures/...`, `./licenses/...`) via `base: './'` (`vite.config.ts:4`) — compatible with root domains and subpath hosting (Vercel, Netlify, Render, Cloudflare Pages, GitHub Pages).
- **Zero Forbidden Leakage:** Verified zero `references/`, `docs/`, `localhost`, `127.0.0.1`, `.env`, or `window.review` strings in `dist/`.
- **Asset Provenance & Licenses:** All CC0 textures (Poly Haven), CC0 character base meshes (Grab3D), SIL OFL 1.1 fonts (`Barlow Condensed`, `Manrope` bundled locally — zero font CDN), MIT Three.js, Apache 2.0 Rapier, and Standard "no charge" GSAP 3.15.1 are verified and documented in [`docs/ASSET_LICENSES.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/ASSET_LICENSES.md). All four required notice files exist in `dist/licenses/` and return HTTP 200.

