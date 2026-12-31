# T−60 — Final QA Bug & Risk Register

**Date:** 31 December 2026  
**Branch:** `gemini-final-qa` (commit `1f9e459`)  
**Submission Blockers:** **0**  
**Non-Blocking Confirmed Findings:** 3 Medium, 4 Low

---

## Summary Table

| ID | Severity | Area | Summary | Blocks Submission? |
| --- | --- | --- | --- | --- |
| `FQA-01` | **Medium** | Vehicle Fixed-Step / Replay | Detached `Vehicle.elapsed` resets to `0` on boarding/exiting, causing `0/2`-step steering phase beats on non-60 Hz / jittered `rAF` and failing `COMET=1 production-route.mjs` | **No** (human closed-loop driving unaffected; verified 4/4 live endings) |
| `FQA-02` | **Medium** | Vehicle Interaction (`Vehicle.ts`) | Comet entry prompt dead zones: rear-left quarter (`local.z <= 1.0`), permanent `side = -1` driver-door lockout after forced passenger exit, and `|local.y| >= 0.30 m` cutoff | **No** (normal door approaches work reliably) |
| `FQA-03` | **Medium** | Responsive UI (`style.css`) | Settings `<dialog>` overflows `1280×720` vertically (`scrollHeight 743–748 px > 676.8 px`), pushing the `Done` button below the fold on 720p displays | **No** (`×` button, scrolling, and `Escape` all close Settings) |
| `FQA-04` | **Low** | City Life Shadows (`Traffic.ts`) | Pedestrian ground shadow stays rendered when the Comet overlaps and culls the pedestrian mesh | **No** (brief visual artifact only when driving directly into pedestrians) |
| `FQA-05` | **Low** | Frame Pacing (`Renderer.ts`) | Single-frame `49.9 ms` stutter on High preset when crossing 17 m static shadow-map anchor boundaries during active sprint/driving | **No** (`p95 = 16.8 ms`, `59.5–60.0 FPS` sustained) |
| `FQA-06` | **Low** | Bundle Size (`Lab.ts`) | Three unresized full-resolution project screenshots (`1.39 MB` total) bundled for tiny in-world B1 lab photo frames | **No** (`dist/` is 17 MiB; loads in `~2.2 s`) |
| `FQA-07` | **Low** | City Life Collisions (`Traffic.ts`) | Ambient traffic sedans visually pop out and back in if the player drives directly into them from the side/rear (documented Phase 6 design limit) | **No** (documented lightweight ambient traffic behavior) |

---

## Detailed Bug Entries

### `FQA-01` — Vehicle Fixed-Step Accumulator Reset & Sub-Frame Steering Phase Drift

- **Severity:** Medium (High for automated open-loop testing; Low for live human play)
- **Affected Files:** [`src/vehicle/Vehicle.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L101-L132), [`src/core/Explorer.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/core/Explorer.ts#L76), [`tests/phase-5/production-route.mjs`](file:///home/nikil/Documents/Projetcs/T-60/tests/phase-5/production-route.mjs#L52-L75)
- **Reproduction:** Run `COMET=1 node tests/phase-5/production-route.mjs` or `node tests/final-qa/repro-comet-prompts.mjs`.
- **Expected Behaviour:** Fixed-step driving physics should preserve accumulated sub-step remainders across `entering -> driving -> exiting -> walk` transitions without phase-beat jitter.
- **Actual Behaviour:** `COMET=1 production-route.mjs` failed at `59.99 FPS / 16.8 ms p95` (missed `1525 Scan Meridian ID`). In instrumented Dev Trial #2 (`0` dropped frames, `max 16.8 ms`), the westbound drive drifted **`ΔZ = +2.997 m` (`Δyaw = +0.0158 rad`)**, placing the player `4.61 m` from the launch terminal (`radius = 2.9 m` -> `prompt=HIDDEN`). Deterministic `50 Hz` failed (`ΔZ = +1.38 m`), and `144 Hz` crashed into the kerb at `X = 38.89`.
- **Root Cause:** `Vehicle.ts:132` executes `this.elapsed = 0` on state transitions, discarding overshoot and decoupling vehicle physics phase from `rAF`. Sub-millisecond `rAF` beats (`16.65 ms < 16.6667 ms`) produce `0-step`/`2-step` frames that shift `KeyA`/`KeyD` steering pulses by `±1` tick. Full forensic proof in [`COMET_PROMPT_ROOT_CAUSE.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/final-qa/COMET_PROMPT_ROOT_CAUSE.md).
- **Recommended Minimal Fix:** Replace `this.elapsed = 0` at `Vehicle.ts:132` with `this.elapsed = Math.max(0, this.elapsed - duration)` when entering `driving` (and carry remainder back on exit). For live vehicle CI verification, use closed-loop steering (`tests/final-qa/verify-endings-and-life.mjs`) instead of blind open-loop wall-clock replay.

---

### `FQA-02` — Real-Player Comet Entry Prompt Dead Zones

- **Severity:** Medium
- **Affected Files:** [`src/vehicle/Vehicle.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L38-L42), [`src/vehicle/Vehicle.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L75)
- **Reproduction:** Run `node tests/final-qa/repro-comet-prompts.mjs` (Part B) and `SKIP_ENDINGS=1 node tests/final-qa/verify-endings-and-life.mjs` (`groundedRoadDeadZones`).
- **Expected Behaviour:** Standing grounded and unobstructed within `2.6 m` of the driver side of the Comet should display `[E] Enter Vehicle`; exiting via the passenger side once should not permanently hide the driver-door prompt if the driver door is clear.
- **Actual Behaviour:**
  1. Grounded on flat asphalt at the rear-left quarter panel (`local = [2.152, 0.022, 0.980]`, `dist = 2.102 m <= 2.6 m`, `clearPath = true`), `available(1)` returns `false` and **hides `[E] Enter Vehicle`** because `local.z = 0.980 <= 1.0`.
  2. When `Vehicle.exit()` falls back to passenger side (`this.side = -1`), `if (side !== this.side) return false` (`Vehicle.ts:39`) permanently locks out driver-side boarding until the player enters via the passenger door — with no prompt or hint on the driver side.
  3. Standing at `|local.y| >= 0.30 m` (verified: `0.29 m -> true`, `0.31 m -> false`) silently suppresses the prompt.
- **Root Cause:** Overly strict geometric/state gates in `Vehicle.available(side)`:
  ```ts
  if (side !== this.side) return false
  const local = this.car.root.worldToLocal(this.physics.feet.clone())
  return local.z * side > 1 && Math.abs(local.y) < 0.3
  ```
- **Recommended Minimal Fix:** Relax thresholds to `local.z * side > 0.72 && Math.abs(local.y) < 0.55`, and allow boarding from either side whose `space(side, true)` (or `space(side, false)`) is clear instead of hard-locking to `this.side` (keeping `this.side` only as preference or displaying a `"Use other door"` notice when blocked).

---

### `FQA-03` — Settings Modal (`<dialog>`) Vertical Overflow on `1280×720` Viewports

- **Severity:** Medium
- **Affected Files:** [`src/ui/style.css`](file:///home/nikil/Documents/Projetcs/T-60/src/ui/style.css#L236-L270), [`index.html`](file:///home/nikil/Documents/Projetcs/T-60/index.html#L118-L162)
- **Reproduction:** Open the production preview at `1280×720`, press `Tab` to open Settings, or run `node tests/final-qa/cross-browser-prod.mjs`.
- **Expected Behaviour:** The Settings modal and its `Done` button should fit cleanly within a `1280×720` laptop viewport without clipping the primary confirm button below the fold.
- **Actual Behaviour:** Measured in both Chrome 158 and Firefox 162.0.1 at `1280×720`:
  - `dialog` box: `top: 21.6 px`, `bottom: 698.4 px`, `height: 676.8 px` (`max-height: 94vh`)
  - `dialog.scrollHeight`: **`743 px`** (Chrome) / **`748 px`** (Firefox)
  - `button.done`: `top: 695.6..739.6 px` (Chrome) / `top: 700.6..744.6 px` (Firefox) -> **`doneOverflowsDialog: true`**. In Chrome automated testing, direct click on `button.done` without manual scrolling timed out (`dialog` intercepts pointer events); `Escape` and scrolling work.
- **Root Cause:** `style.css:242-243` sets `padding: 28px 32px; max-height: 94vh;` while the combined controls table (`Exploration` + `Comet V2`) and 5 preference rows exceed `740 px`.
- **Recommended Minimal Fix:** Add a compact height rule in `src/ui/style.css` (e.g., `@media (max-height: 780px) { dialog { padding: 18px 26px; } dialog label { padding: 8px 0; } dialog h3 { margin-top: 14px; } }`) so the entire modal fits inside `660 px` with `button.done` visible above the fold.

---

### `FQA-04` — Orphaned Pedestrian Ground Shadow During Comet Overlap

- **Severity:** Low
- **Affected Files:** [`src/life/Crowd.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/life/Crowd.ts#L154-L156), [`src/life/Traffic.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/life/Traffic.ts#L106-L112)
- **Reproduction:** Run `SKIP_ENDINGS=1 node tests/final-qa/verify-endings-and-life.mjs` (inspect `cityLife.incursion`), or drive the Comet over a sidewalk/crossing pedestrian.
- **Expected Behaviour:** When `Crowd.draw()` hides a pedestrian intersecting the Comet footprint, `Traffic.draw()` should hide that pedestrian's projected ground shadows as well.
- **Actual Behaviour:** `Crowd.draw()` culls the pedestrian (`crowdVisibleTotal: 18 -> 17`), while `Traffic.draw()` continues emitting both shadow quads (`shadowInstances: 98 -> 98`), leaving an orphaned dark shadow beneath/beside the Comet.
- **Root Cause:** `Traffic.ts:106-112` checks `p.distanceToSquared(feet) < 0.34` (player on foot) but omits the Comet oriented-bounding-box check from `Crowd.ts:152-156`.
- **Recommended Minimal Fix:** Mirror the 4-line Comet OBB check from `Crowd.ts:152-156` inside the pedestrian shadow loop in `Traffic.ts:106-112` (or mark culled indices on a small `Uint8Array(40)` shared mask).

---

### `FQA-05` — Occasional Single-Frame `49.9 ms` Stutter on High Preset During Traversal

- **Severity:** Low
- **Affected Files:** [`src/core/Renderer.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/core/Renderer.ts#L136-L150)
- **Reproduction:** Run `SKIP_ENDINGS=1 node tests/final-qa/verify-endings-and-life.mjs` (benchmark row 3: `Downtown Traffic+Crowd (High, sprint)`).
- **Expected Behaviour:** Smooth 16.7 ms frame pacing during sprinting and driving across districts.
- **Actual Behaviour:** Static Park High/Medium/Low and Preview hold `16.8 ms` max (`0` spikes >20 ms), and `tests/phase-5/profile.mjs` held `16.8 ms` max across 2,230 frames; however, during active High-preset traversal across Downtown (`verify-endings-and-life.mjs`), 1 of 240 frames spiked to **`49.9 ms`** (`avg 59.51 FPS, p95 16.8 ms, p99 16.8 ms`).
- **Root Cause:** `Renderer.ts:138` snaps the `4096×4096` static directional shadow-map frustum to a `17 m` world grid (`Math.round(p.x / 17) * 17`). Crossing a `17 m` cell boundary triggers a full `4096×4096` PCFSoft city shadow-map re-render on the same frame as `1.2M+` main-pass triangles and dynamic LOD geometry swaps (`geoCount: 200 -> 225`), which on a 4 GB laptop GPU under Linux ANGLE/power management occasionally misses two 16.7 ms vsync intervals (`3 × 16.67 ms = 50.0 ms`).
- **Recommended Minimal Fix (Post-Submission / Optional):** Increase the street-level shadow snap step slightly (e.g., `17 m -> 22 m` with matching `size = 62`) or cap High shadow map at `2048` on mid-tier GPUs only if sustained spikes recur; no change is required before submission because `p99` remains `16.8 ms`.

---

### `FQA-06` — Unresized Full-Resolution Screenshots Bundled in `Lab.ts` (`1.39 MB`)

- **Severity:** Low (Optimization Only)
- **Affected Files:** [`src/world/Lab.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/world/Lab.ts#L5-L7)
- **Observed Evidence:** Vite bundles `03-front-kn39uXKo.jpg` (`623.19 kB`), `central-park-B_mbDJCX.jpg` (`452.27 kB`), and `research-facility-0CTMwNtu.jpg` (`320.99 kB`) — `1,396.45 kB` total — solely for two `0.73 m × 0.39 m` desk frames and a `205×256 px` ID card crop in Meridian B1.
- **Recommended Minimal Fix (Optional):** Downscale dedicated copies (`512×288` JPEG ~35 KB each) into `public/textures/` post-submission to save `~1.3 MB` of initial download and VRAM.

---

### `FQA-07` — Ambient Traffic Sedans Pop Out on Direct Side/Rear Comet Incursion

- **Severity:** Low (Known Phase 6 Design Trade-Off)
- **Affected Files:** [`src/life/Traffic.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/life/Traffic.ts#L75-L84)
- **Observed Evidence:** Verified in `verify-endings-and-life.mjs` (`trafficCountBeforeCometOverlap: 18 -> during: 17`). Directly driving the Comet into a moving sedan causes it to disappear until the Comet clears its bounding box. Already transparently documented in [`docs/PHASE_6_PROGRESS.md`](file:///home/nikil/Documents/Projetcs/T-60/docs/PHASE_6_PROGRESS.md#L96) so ambient traffic never shoves or blocks timed routes. No change needed for submission.

