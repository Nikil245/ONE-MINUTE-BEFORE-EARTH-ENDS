# T−60 Phase 4 — Independent Bug Report

**Build Audited:** `v0.4.0` (`ab1b7ad`, branch `gemini-phase-4-qa`)  
**Methodology:** Static audit of all Phase 4 / core / vehicle modules + independent live browser verification in isolated Playwright Chrome contexts (`tests/gemini-phase4-qa/phase4-gameplay-qa.mjs`, `phase4-stress-perf.mjs`) across both Vite Dev (`5173`) and Production Preview (`4173`).

> **Headline Finding:** **Zero critical crashes, zero softlocks, zero console errors/warnings, and zero memory/resource leaks were found across Phase 4 gameplay.** Eight real functional, UX, timing, audio, and production-hardening bugs were confirmed with reproducible evidence.

---

## Summary Table

| Bug ID | Severity | Component | Title | Confirmed Live? |
| --- | :---: | --- | --- | :---: |
| **P4-BUG-01** | **High** | `Explorer.ts` / Settings | Pressing `R` while Settings modal is open silently resets player & Comet behind dialog | **Yes (`E2` FAIL)** |
| **P4-BUG-02** | **Medium** | `main.ts` / `Timeline.ts` | Unclamped single-frame `dt` spike jumps across multiple phases / skips entire loop | **Yes (`A10` WARN)** |
| **P4-BUG-03** | **Medium** | `Timeline.ts` | Refreshing browser during the 8-second victory cinematic loses first-time ending unlock | **Yes (`E10` WARN)** |
| **P4-BUG-04** | **Medium** | `Explorer.ts` / `main.ts` | `F2` Free-Camera (noclip 45 m/s flight) & `F3` Debug HUD remain active in production `dist/` and during live countdown | **Yes (`E3`, `E11` WARN)** |
| **P4-BUG-05** | **Medium** | `main.ts` / `Ambience.ts` | Ambient fountain spray & ocean surf audio continue playing while paused in Settings / blurred | **Yes (`C12` WARN)** |
| **P4-BUG-06** | **Low–Medium** | `Interceptor.ts` / `Aftermath.ts` | Victory cinematic never resets `camera.fov` (inherits sprint `~60°` or car-exit `~64°` FOV) | **Yes (`D9-FOV` WARN)** |
| **P4-BUG-07** | **Low** | `Loop.ts` / `Terminals.ts` | Meridian Research kiosk keeps showing `[E] Read tracking data` after discovery and re-triggers toast + `localStorage` write | **Yes (`E4` WARN, `03-authorization.jpg`)** |
| **P4-BUG-08** | **Low** | `main.ts` | Global `keydown` listener omits `{ signal: events.signal }` and leaks on `dispose()` / HMR | **Yes (Static Audit)** |
| **P4-BUG-09** | **Low (Visual)** | `Facilities.ts` / `Interceptor.ts` / `Horizon.ts` | Interceptor rocket passes through closed silo hatch; far-left horizon mountain ridge has vertical seam | **Yes (`13-launch.jpg`, `14-approach.jpg`, `phase-4.mp4` `00:59`)** |

---

## Detailed Bug Entries

### P4-BUG-01 — Pressing `R` Inside Settings Dialog Resets Player & Comet Behind Open Modal
- **Severity:** **High** (data/run disruption while paused; violates modal input isolation)
- **Affected Files:** `src/core/Explorer.ts:94-96`, `src/main.ts:84-93`
- **Reproduction Steps:**
  1. Start gameplay and walk or drive away from Central Park (e.g., to `(40, 0.171, -26)`).
  2. Press `Tab` to open the Settings modal (`dialog.open === true`, `loop.clock.paused === true`, `explorer.locked === true`).
  3. Press `R` while Settings is open.
- **Expected Behaviour:** All gameplay hotkeys (including `R` reset) are blocked while the Settings dialog is open and the game is paused.
- **Actual Behaviour:** `Explorer.reset()` executes immediately behind the open modal. Confirmed live in `phase4-gameplay-qa.mjs` (`E2`): protagonist teleports from `(40.0, -26.0)` back to `(0.0, 6.9)`, Comet teleports back to Central Park spawn, mode resets to `'walk'`, and `#hint` unhides behind the dialog.
- **Likely Root Cause:** In `src/core/Explorer.ts:94-96`, the `KeyR` check precedes `if (this.locked) return`:
  ```ts
  if (this.cinematic || this.inactive || this.mode === 'title') return
  if (e.code === 'KeyR' && this.mode !== 'intro' && !e.repeat) return this.reset()
  if (this.locked) return
  ```
- **Recommended Minimal Correction:** Move `if (this.locked) return` **above** the `KeyR` line (one-line reorder in `src/core/Explorer.ts`).
- **Regression Test Recommendation:** Keep `E2` in `tests/gemini-phase4-qa/phase4-gameplay-qa.mjs` (assert position, vehicle position, and `#hint.hidden` remain unchanged when pressing `R` with `dialog.open === true`).

---

### P4-BUG-02 — Unclamped Single-Frame `dt` Spike Skips Entire Countdown & Multiple Phases
- **Severity:** **Medium**
- **Affected Files:** `src/main.ts:153-157`, `src/loop/Timeline.ts:112-128`, `src/loop/Loop.ts:16-22`
- **Reproduction Steps:**
  1. Enter `playing` phase (`01:00` remaining).
  2. Trigger a long browser/GPU stall or laptop wake event where `requestAnimationFrame` resumes with a large `(now - then) / 1000` delta before `blur`/`visibilitychange` pauses the clock (simulated in `A10` with `clock.advance(75, ...)`).
- **Expected Behaviour:** Single-frame active simulation `dt` in `frame(now)` is capped (e.g., `Math.min(dt, 0.25)`) so a system stutter never vaporizes the 60-second clock or spins `Loop.play` hundreds of iterations in one frame.
- **Actual Behaviour:** `main.ts:154` passes unbounded `(now - then) / 1000` straight into `Timeline.advance()`. Confirmed in `A10`: a single `dt = 75 s` frame jumped across `[playing -> impact -> rewinding -> respawning -> playing]` directly to Loop 2 in one tick (and in live `Loop.play`, `while (dt > 1e-10)` executes `600` sequential `Explorer.update(0.1)` steps in one blocking JS turn!).
- **Likely Root Cause:** `Explorer.update` clamps `dt = Math.min(dt, 0.1)`, but `main.ts:154` deliberately left `frame()`'s `dt` uncapped so test suites can step time via `render(10)`.
- **Recommended Minimal Correction:** Clamp `dt` inside `frame(now)` (`const dt = document.hidden ? 0 : Math.min(0.25, Math.max(0, (now - then) / 1000))`) while keeping `review.render(dt)` and `review.advance(dt)` unclamped so existing automated tests remain 100% compatible!
- **Regression Test Recommendation:** Add a test verifying `frame()` clamps a synthetic `+5 s` timestamp jump to `<= 0.25 s` of active countdown while preserving `review.advance()` deterministic stepping.

---

### P4-BUG-03 — Refreshing Browser During 8-Second Victory Cinematic Loses Ending Unlock
- **Severity:** **Medium**
- **Affected Files:** `src/loop/Timeline.ts:99-103, 120-124`
- **Reproduction Steps:**
  1. Start on a fresh browser profile (`localStorage` clear).
  2. Acquire Meridian authorization (`4917`) and press `E` at Coastal Defense to launch the interceptor (`phase === 'victory'`).
  3. Reload the page (`F5`) at `t = 3.0 s` (during the rocket flight, before `t = 8.0 s`).
- **Expected Behaviour:** Once the interceptor launch succeeds, `endings.add('humanity')` is persisted immediately so an accidental refresh or tab close during the celebratory cinematic never forfeits victory. Additionally, once an ending finishes, reloading should not drop the player back into an active Step 02 countdown with no completion badge.
- **Actual Behaviour:** Confirmed in `E10`: at `t = 3.0 s`, `localStorage['t60.progress.v1']` contains `{"number":1,"clues":["4917"],"endings":[]}`. After reload, `endings` is empty (`[]`).
- **Likely Root Cause:** `Timeline.ts:122` only calls `this.endings.add('humanity'); this.save()` inside `advance()` after `this.elapsed >= lengths.victory` (`8.0 s`), rather than inside `launch()`.
- **Recommended Minimal Correction:** Persist `this.endings.add('humanity'); this.save()` inside `Timeline.launch()` immediately upon valid launch (and optionally clear active run `clues` / reset `number` to `1` once `finished` triggers or expose a Title Screen `"New Run"` vs `"Continue"` state).
- **Regression Test Recommendation:** Keep `E10` fresh-profile mid-victory reload assertion in `phase4-gameplay-qa.mjs` expecting `endings.includes('humanity')` at `t = 1.0 s`.

---

### P4-BUG-04 — `F2` Free-Camera Noclip & `F3` Debug HUD Remain Active in Production Builds
- **Severity:** **Medium** (gameplay scouting exploit during active countdown + developer tools exposed in public builds)
- **Affected Files:** `src/core/Explorer.ts:116-130`, `src/main.ts:97-100`, `index.html:122-125`
- **Reproduction Steps:**
  1. Build and serve production bundle (`npm run build && npm run preview`, `http://127.0.0.1:4173/`).
  2. Enter city, skip intro (`01:00` ticking).
  3. Press `F2` and fly with `Shift + W` (`45 m/s`) straight through fences and walls into Meridian Research or Coastal Defense; press `F3` to toggle debug telemetry.
- **Expected Behaviour:** In production builds (`!import.meta.env.DEV`), noclip free-flight `F2` should either be disabled during active countdown loops or gated behind dev/post-victory Photo Mode so players cannot fly through locked compounds. (`E` remote activation is safely blocked in `free` mode, and impact cleanly recovers to `walk`, so there is no hard skip—only unrestricted noclip scouting.)
- **Actual Behaviour:** Confirmed in `E3` and `E11`: `window.review` is cleanly stripped (`false`), but both `F2` (`Free camera`) and `F3` (`#debug` telemetry) work identically in production `dist/`.
- **Likely Root Cause:** Neither `F2` (`Explorer.ts:116`) nor `F3` (`main.ts:97`) checks `import.meta.env.DEV`.
- **Recommended Minimal Correction:** Guard `F2` with `import.meta.env.DEV` (or unlock as a post-ending Photo Mode), remove `F2`/`F3` from the production Settings keybind list (or hide behind a `"Show FPS"` toggle), and keep `F3` optional if desired for competition reviewers.
- **Regression Test Recommendation:** Update `E11` in `phase4-gameplay-qa.mjs` to assert `F2` is disabled in production preview during active countdown.

---

### P4-BUG-05 — Ambient Fountain Spray & Ocean Surf Noise Continue Playing While Game Is Paused
- **Severity:** **Medium** (audio polish & accessibility)
- **Affected Files:** `src/main.ts:34-43, 178-179`, `src/core/Ambience.ts:86-94`
- **Reproduction Steps:**
  1. Start gameplay with Sound On beside the Central Park fountain.
  2. Press `Tab` to open Settings (or blur the browser window while visible).
  3. Listen / inspect `audio.spray.gain.value` and `audio.surf.gain.value`.
- **Expected Behaviour:** Opening the pause Settings menu or losing window focus should fade/suspend ambient noise alongside warning sirens and motor sound.
- **Actual Behaviour:** Confirmed in `C12`: `audio.warnings` and `motor` silence cleanly, **but `AudioContext` stays `'running'` and `main.ts:179` keeps calling `audio.update(camera.position)` every frame**, keeping `spray.gain = 0.0253` and `surf.gain = 0.0142` audible indefinitely while paused.
- **Likely Root Cause:** `syncPause()` calls `audio.warnings?.stop()` and `explorer.clear()`, but never silences `spray`/`surf` or suspends the `AudioContext` while `loop.clock.paused === true`.
- **Recommended Minimal Correction:** In `Ambience.ts`, add `setPaused(paused: boolean)` (either suspending/resuming the `AudioContext` when `this.enabled` is true, or ramping `spray`/`surf` gains to `0` while paused) and invoke it from `syncPause()`.
- **Regression Test Recommendation:** Keep `C12` in `phase4-gameplay-qa.mjs` asserting `sprayGain < 0.001 && surfGain < 0.001` (or `ctxState === 'suspended'`) while Settings is open.

---

### P4-BUG-06 — Victory Cinematic Inherits Active Sprint / Driving Camera FOV Instead of `56°`
- **Severity:** **Low–Medium** (visual framing inconsistency)
- **Affected Files:** `src/loop/Interceptor.ts:103-117`, `src/loop/Aftermath.ts:178-189`
- **Reproduction Steps:**
  1. Hold `Shift + W` to sprint toward the Coastal Defense kiosk (vertical FOV ramps from `56°` toward `60°`).
  2. Press `E` to launch the interceptor without stopping first.
- **Expected Behaviour:** Just like `impact` and `rewinding` (`Aftermath.ts:186` sets `c.fov = 56; c.updateProjectionMatrix()`), the `victory` cinematic should lock a consistent `56°` FOV.
- **Actual Behaviour:** Confirmed in `D9-FOV`: launching while sprinting at `59.78°` leaves `camera.fov === 59.78°` throughout the entire 8-second launch, bay tracking shot, and `HUMANITY SAVED` skyline frame (wider/more distorted than intended).
- **Likely Root Cause:** `Aftermath.ts:186` only sets `c.fov = 56` inside `if (impact || back)`, omitting `win`.
- **Recommended Minimal Correction:** Set `if (c.fov !== 56) { c.fov = 56; c.updateProjectionMatrix() }` inside `Interceptor.sample()` (or for `impact || back || win` in `Aftermath.ts`).
- **Regression Test Recommendation:** Keep `D9-FOV` in `phase4-gameplay-qa.mjs` asserting `Math.abs(camera.fov - 56) < 0.05` during `victory`.

---

### P4-BUG-07 — Meridian Research Kiosk Retains Stale `[E] Read tracking data` Prompt After Discovery
- **Severity:** **Low** (UX confusion + redundant `localStorage` writes)
- **Affected Files:** `src/loop/Loop.ts:32-48`, `src/loop/Terminals.ts`
- **Reproduction Steps:**
  1. Approach Meridian Research kiosk `(95, -33.6)` and press `E` to acquire code `4917`.
  2. Stay in front of the kiosk or return to it in Loop 02.
- **Expected Behaviour:** Once code `4917` is already acquired, Meridian's interaction prompt should either hide (`available: () => l.state === 'playing' && (!l.authorized || i === 1)`) or switch to a subtle non-redundant status, avoiding repeated identical discovery toasts and repeated `localStorage.setItem` writes.
- **Actual Behaviour:** Confirmed in `E4` and visible in `docs/screenshots/phase-4/03-authorization.jpg`: `[E] Read tracking data` remains active right alongside the confirmation banner and fires `l.discover()` + `notify()` on every repeated press.
- **Likely Root Cause:** `Loop.ts:35` checks only `available: () => l.state === 'playing'` without checking `!l.authorized` for kiosk `i === 0`.
- **Recommended Minimal Correction:** Change Meridian's `available` callback to `() => l.state === 'playing' && (Boolean(i) || !l.authorized)` (or return early in `discover()` if `this.clues.has('4917')` already).
- **Regression Test Recommendation:** Assert `#interact.hidden === true` at Meridian Research immediately after code `4917` is acquired.

---

### P4-BUG-08 — Global `keydown` Listener in `main.ts` Omitted From `AbortController` Teardown
- **Severity:** **Low** (HMR / teardown hygiene; does not grow during normal play)
- **Affected Files:** `src/main.ts:95-110, 224-262`
- **Reproduction Steps:** Inspect `src/main.ts:95` vs. `224-239`. Trigger Vite HMR reload or `dispose()`.
- **Expected Behaviour:** Every `window` / `document` listener registered by the app should be aborted cleanly in `dispose()`.
- **Actual Behaviour:** `visibilitychange`, `blur`, and `focus` pass `{ signal: events.signal }`, whereas the top-level `addEventListener('keydown', ...)` on line 95 has no abort signal and is never removed on `dispose()`.
- **Likely Root Cause:** The `keydown` listener was registered at module scope before `main()` creates `const events = new AbortController()`.
- **Recommended Minimal Correction:** Move the `keydown` registration inside `main()` with `options` (`{ signal: events.signal }`), or create `events` at module scope and abort it in `dispose()`.
- **Regression Test Recommendation:** Verify `activeListeners` returns to baseline after simulated HMR/dispose.

---

### P4-BUG-09 — Visual Clipping & Horizon Seam in Victory Cinematic (`Interceptor` + `Horizon`)
- **Severity:** **Low** (visual polish)
- **Affected Files:** `src/world/Facilities.ts:110-120`, `src/loop/Interceptor.ts:40-44`, `src/world/Horizon.ts`
- **Reproduction Steps:** Launch interceptor at Coastal Defense and watch `0–6 s` (visible in `docs/screenshots/phase-4/13-launch.jpg`, `14-approach.jpg`, `15-interception.jpg`, and `docs/recordings/phase-4.mp4` at `00:59–01:03`).
- **Expected Behaviour:** Silo hatch opens cleanly before missile ignition; distant mountain ridge forms a continuous horizon silhouette.
- **Actual Behaviour:** (1) The missile rises straight through the solid grey circular silo lid at `(-99.06, 0.702, -47.717)`. (2) A vertical sky slit splits the far-left background mountain ridge in `14-approach.jpg` and `15-interception.jpg`.
- **Likely Root Cause:** The silo cap in `Facilities.ts` is baked statically into `Kit` batches, and two distant ridge segments in `Horizon.ts` leave a narrow azimuth gap on the northwestern skyline.
- **Recommended Minimal Correction:** Keep the eastern silo lid as two separate animated half-door meshes toggled by `Interceptor.sample()`, and overlap the ridge segment end angles in `Horizon.ts` by ~3°.
- **Regression Test Recommendation:** Visual inspection of `13-launch.jpg` and `14-approach.jpg` after fix.

