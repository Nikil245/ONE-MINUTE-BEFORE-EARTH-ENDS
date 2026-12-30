# T−60 Phase 4 → Phase 5 — Codex Engineering Handoff

**Current Verified Base:** `v0.4.0` (`ab1b7ad`, branch `gemini-phase-4-qa`)  
**Health Verdict:** **Strong / Submission-Ready Core.** All existing suites (`40/40` city QA, `56/56` vehicle QA, `78/78` Phase 4 assertions, `profile-loop` `60.0 FPS`) independently verified; extended stress (`20/20` loops, `12/12` vehicle interruptions, `10/10` victory/replays) and a real **15-minute (`54,092`-frame) continuous High-preset soak (`59.96 FPS`, `16.7 ms` p95, `0` leaks, `0` errors)** all passed on the RTX 3050 Laptop GPU.

---

## 1. Priority 0 — Immediate Bug Fixes Before Feature Work

Fix these 8 confirmed items from `docs/gemini-phase4-qa/BUG_REPORT.md` first (most are 1–5 line minimal edits):

1. **`P4-BUG-01` (High — `src/core/Explorer.ts:95`):** Move `if (this.locked) return` **above** `if (e.code === 'KeyR' ...)` so pressing `R` inside an open Settings modal cannot reset player/Comet behind the dialog.
2. **`P4-BUG-02` (Medium — `src/main.ts:154`):** Cap single-frame live rAF delta inside `frame(now)`: `const dt = document.hidden ? 0 : Math.min(0.25, Math.max(0, (now - then) / 1000))`. Keep `review.render(dt)` and `review.advance(dt)` uncapped so all deterministic tests continue passing unchanged.
3. **`P4-BUG-03` (Medium — `src/loop/Timeline.ts:99-103`):** Move `this.endings.add('humanity'); this.save()` into `Timeline.launch()` immediately upon valid launch so reloading during the 8-second victory cinematic never forfeits the ending unlock. Also decide whether post-ending reload should start fresh at Loop 01 while retaining `endings`.
4. **`P4-BUG-04` (Medium — `src/core/Explorer.ts:116`, `src/main.ts:97`, `index.html:122`):** Gate `F2` Free-Camera behind `import.meta.env.DEV` (or unlock only as post-victory Photo Mode) so players cannot noclip-fly at `45 m/s` through locked compounds during live countdowns in `dist/`.
5. **`P4-BUG-05` (Medium — `src/core/Ambience.ts` + `src/main.ts:34-43`):** Silence `spray` & `surf` ambient buses (or suspend `AudioContext` when `loop.clock.paused`) so Settings/blur pauses all sound cleanly.
6. **`P4-BUG-06` (Low–Med — `src/loop/Interceptor.ts` / `Aftermath.ts`):** Reset `c.fov = 56; c.updateProjectionMatrix()` during `victory` so sprinting/driving exits don't distort the 8-second victory cinematic at `~60–64°` FOV.
7. **`P4-BUG-07` (Low — `src/loop/Loop.ts:35`):** Hide Meridian Research kiosk's `[E] Read tracking data` prompt once `l.authorized === true` (and guard `discover()` against redundant `localStorage` writes).
8. **`P4-BUG-08` (Low — `src/main.ts:95`):** Register the top-level `keydown` listener with `{ signal: events.signal }` so `dispose()` / HMR leaks zero listeners.

---

## 2. Priority 1 — High-Impact Visual & FTUE Polish (`VISUAL_REVIEW.md` & `PLAYER_EXPERIENCE.md`)

1. **Red Emergency Billboards (`T−45 s`):** Cross-fade downtown billboards to flashing red `"EMERGENCY · COLLISION IMMINENT"` signs matching `references/gameplay-reference.mp4` (`00:06–00:14`).
2. **Silo Hatch + Radome + Mountain Ridge Seam (`P4-BUG-09`):** Animate the eastern Coastal Defense silo cap opening (`0–0.4 s`), smooth the foreground radome sphere (`IcosahedronGeometry(1, 3)`), close the left-skyline mountain seam in `Horizon.ts`, and lerp the asteroid smoothly from its live trajectory into the intercept point.
3. **Soft Shader Shockwave Front:** Upgrade `Damage.ts`'s uniform torus hoop to a soft fresnel-faded blast dome + denser low ground dust wall.
4. **FTUE Micro-Fixes:**
   - Subtle Comet V2 proximity marker on Loops 01–02 so new players don't walk past the driveable car.
   - Include `E Interact / Drive` and `L Look Up` in Loop 01's opening hint; suppress basic hint from Loop 02 onward.
   - Show unlocked memory pills (`CODE 4917`) under `#objective` and `ENDINGS UNLOCKED: X / 3` on `#title` and `#ending`.
   - Add an explicit WebGL2 + Desktop Keyboard check in `src/main.ts` before initializing `Renderer`.

---

## 3. Priority 2 — Next Two Recommended Endings (`ENDING_DESIGN.md` & `PHASE_5_PLAN.md`)

Implement in this order (lowest risk, zero external character/vehicle GLBs needed, maximum mystery & replay value):

1. **Ending 2 — `BENEATH THE CITY` (Hidden Continuity Vault at Northeast Quay `(78, -144)`):**
   - Clue kiosk in Downtown (`(26, -78)`): code `7304` + vault location hint.
   - Procedural concrete blast hatch + animated steel doors + compact stairwell alcove (`< 600` tris).
   - Survive the muffled underground shockwave; interior note hints at Meridian `B1`.
2. **Ending 3 — `THE SCIENTIST` (Meridian Research `B1 / SUBLEVEL ACCESS` at `(111.4, -44.2)`):**
   - Dropped Meridian ID badge in Residential SE (`(95, 78)` — `25.3 s` sprint, `~17 s` Comet).
   - Reuses the **existing** `gates.get('research')` toggleable Rapier barrier (`Facilities.ts:68`), existing courtyard, existing `B1 / SUBLEVEL ACCESS` shutter, and existing glowing orange badge reader (`Facilities.ts:86-90`)!
   - Remember to re-lock `gates.get('research')(true)` and close animated shutters/hatch doors cleanly inside `Explorer.reset()` / rewind!
3. **Optional Stretch Ending 4 — `BREAK THE LOOP`:** Once Ending 3 is wired, disabling the Chrono-Anchor at `B1` (`FINAL LOOP · NO REWIND`) and racing west in Comet V2 to launch at Coastal Defense (`~38–44 s` total) delivers the true golden-sunrise climax with zero new 3D art!

---

## 4. Verification Commands After Phase 5 Changes

```bash
npm run typecheck && npm run build
T60_STILLS=/tmp/t60-city npm run test:browser
PREVIEW=1 T60_URL=http://127.0.0.1:4173/ T60_STILLS=/tmp/t60-prev npm run test:browser
npm run test:player
WITH_PREVIEW=1 node tests/gemini-qa/run-all.mjs
node tests/gemini-vehicle-qa/run-all.mjs
node tests/phase-4/gameplay.mjs
node tests/gemini-phase4-qa/phase4-gameplay-qa.mjs
SKIP_SESSION=1 node tests/gemini-phase4-qa/phase4-stress-perf.mjs
```

All independent QA scripts in `tests/gemini-phase4-qa/` expect zero modifications to existing Phase 1–4 assets and run in isolated browser contexts.

