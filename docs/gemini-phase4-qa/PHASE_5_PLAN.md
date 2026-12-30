# T−60 — Phase 5 Implementation Roadmap & Execution Plan

**Target Milestone:** `v0.5.0` — Submission-Ready Multi-Ending Mystery, High-Impact Visual Polish & Production Hardening  
**Guiding Principle:** Preserve 100% of verified Phase 1–4 stability (`60 FPS` High preset on RTX 3050, `0` leaks, deterministic fixed-step physics) while delivering the highest possible jump in replay value, emotional payoff, and visual craft before submission.

---

## Stage 5.0 — Phase 4 Bug Fixes & Production Hardening *(Priority: P0 · Effort: ~0.5 day)*

Fix all confirmed bugs from `docs/gemini-phase4-qa/BUG_REPORT.md` before adding new features:

1. **`P4-BUG-01` (High):** Move `if (this.locked) return` above `KeyR` in `src/core/Explorer.ts:95` so `R` cannot reset actors behind an open Settings modal.
2. **`P4-BUG-02` (Medium):** Clamp `dt = Math.min(0.25, ...)` inside `frame(now)` in `src/main.ts:154` (leaving `review.render()` / `review.advance()` uncapped for deterministic tests).
3. **`P4-BUG-03` (Medium):** Persist `endings.add('humanity'); this.save()` inside `Timeline.launch()` immediately on valid launch so a mid-cinematic refresh cannot lose an ending unlock.
4. **`P4-BUG-05` (Medium):** Mute/fade `Ambience` spray & surf buses (or suspend `AudioContext`) while `loop.clock.paused === true` in `src/core/Ambience.ts` + `src/main.ts`.
5. **`P4-BUG-06` (Low–Med):** Lock `c.fov = 56; c.updateProjectionMatrix()` during `victory` in `src/loop/Interceptor.ts` / `Aftermath.ts`.
6. **`P4-BUG-07` (Low):** Hide or update Meridian Research kiosk's `[E] Read tracking data` prompt once `authorized === true` (`src/loop/Loop.ts:35`).
7. **`P4-BUG-08` (Low):** Bind `main.ts:95` `keydown` listener with `events.signal` for clean HMR/dispose hygiene.
8. **`P4-BUG-04` (Medium — Production Gate):** Gate `F2` Free-Camera behind `import.meta.env.DEV` (or unlock it only after winning an ending as Photo Mode) and add a crisp WebGL2 + Desktop Keyboard check in `src/main.ts`.

---

## Stage 5.1 — First-Time Player Experience & Top Visual Polish *(Priority: P1 · Effort: ~1 day)*

Delivers the 5 highest-impact upgrades from `VISUAL_REVIEW.md` and `PLAYER_EXPERIENCE.md`:

1. **Red Emergency Billboards at `T−45 s`:** Cross-fade downtown billboard atlas to flashing crimson `"EMERGENCY · COLLISION IMMINENT"` signs as `alarm` rises (`Kit.ts` / `Aftermath.ts`).
2. **Animated Silo Hatch + Radome & Horizon Ridge Seam Fix:** Split the Coastal Defense eastern silo cap into two hinged doors that slide open at `t = 0..0.4 s`, smooth the foreground radome sphere (`detail=3`), seal the left mountain ridge slit in `Horizon.ts`, and lerp the asteroid smoothly from its live trajectory into the intercept point.
3. **Soft Shader Shockwave Front:** Upgrade `Damage.ts`'s rigid torus hoop to a soft fresnel-faded blast dome + denser ground dust wall.
4. **FTUE Micro-Polish:**
   - Show subtle Comet V2 proximity icon within `35 m` on Loops 01–02 so new players don't miss the driveable hero car.
   - Include `E Interact / Drive` & `L Look Up` in Loop 01's opening hint, and stop re-showing the basic controls hint after Loop 01.
   - Add a compact persistent memory badge strip under `#objective` (e.g., `CODE 4917`) and an `ENDINGS: X / 3` counter on Title & Victory screens.
   - Group Settings keybinds cleanly (`On Foot` / `Vehicle`) and switch Meridian's kiosk screen to green once authorized.

---

## Stage 5.2 — Multi-Ending Architecture & Ending 2: `BENEATH THE CITY` *(Priority: P1 · Effort: ~1–1.5 days)*

1. **Generalize `Timeline` & `Loop` Ending Registry (`src/loop/Timeline.ts`, `src/loop/Loop.ts`):**
   - Extend `t60.progress.v1` schema (backward-compatible!) with generic `clues: string[]` (`'4917'`, `'7304'`, `'vale-id'`, `'chronos-shutdown'`) and `endings: string[]` (`'humanity'`, `'bunker'`, `'scientist'`, optional `'break-loop'`).
   - Parameterize `victory` phase with an `endingId` so each ending drives its own 6–8 s camera/audio/HUD epilogue cleanly.
2. **Build `BENEATH THE CITY` (Hidden Continuity Vault):**
   - Add a Civil-Defense Emergency Notice Board in Downtown (`(26, -78)` or Park Maintenance kiosk) revealing Vault Code `7304` and a cryptic hint (`"Northeast Quay — Continuity Hatch"`).
   - Add a procedural concrete bunker hatch + animated steel blast doors + small enclosed stairwell alcove (`~450` tris) tucked into the Northeast Quay seawall (`(78, -144)`).
   - Unlocking & entering triggers a 6-second descent & muffled underground shockwave cinematic (`BENEATH THE CITY` ending) + drops a physical **Chronos Blueprint Note** pointing to Meridian `B1`!

---

## Stage 5.3 — Ending 3: `THE SCIENTIST` *(Priority: P1 · Effort: ~1.5–2 days)*

Reuses Meridian Research's **already-modeled** `B1 / SUBLEVEL ACCESS` shutter, glowing badge reader, and toggleable Rapier gate (`Facilities.ts:68, 86-90`):

1. **Personal Identity Clue in Residential District:**
   - Place a dropped Meridian briefcase / laminated ID badge on a Residential SE front porch (`(95, 78)`, measured `25.27 s` sprint from spawn!) belonging to **Dr. Adrian Vale — Lead Temporal Physicist (Meridian B1)**.
2. **Unlock Existing Meridian Security Gate & B1 Access:**
   - Add an interaction anchor at Meridian's gate badge reader `(108.5, -36)` that triggers `gates.get('research')(false)` + smoothly pivots the existing red-and-white barrier arm upward (remember to re-lock & lower arm cleanly in `Explorer.reset()`!).
   - Animate the existing `B1 / SUBLEVEL ACCESS` steel shutter rolling open when scanned at `(107.7, -44.2)`, revealing a compact illuminated `6 × 6 m` Chronos Observation Vestibule (`< 1,500` tris) with a glowing diagnostic wall screen.
3. **`THE SCIENTIST` Reveal Cinematic:**
   - Interacting with the Chronos Console reveals that the protagonist built the 60-second Chrono-Anchor and initiated the loop manually at `T−60` to give Earth infinite attempts—unlocking Ending 3 (`THE SCIENTIST`) and granting the `'chronos-shutdown'` knowledge clue.

---

## Stage 5.4 — Optional Stretch Climax: `BREAK THE LOOP` (True Ending) *(Priority: P2 · Effort: ~0.5 day)*

Only requires state-machine + HUD layering once Stages 5.2 and 5.3 exist:
- With both `'4917'` and `'chronos-shutdown'` known, activating the **Chrono-Anchor Shutdown** at Meridian `B1` switches the HUD to **`FINAL LOOP · REWIND DISABLED`**, challenging the player to drive the Comet V2 west to Coastal Defense (`~38–44 s` total!) and launch the interceptor with no safety net for the true golden-sunrise epilogue (`TIMELINE RESTORED`).

---

## Stage 5.5 — Verification & Release Sign-Off Gate *(Priority: P0 · Effort: ~0.5 day)*

Before tagging `v0.5.0`:
1. `npm run typecheck && npm run build` passes cleanly; `dist/` stays `< 18 MiB`.
2. Re-run all existing suites (`test:browser` dev & preview, `test:player`, `gemini-qa` 40/40, `gemini-vehicle-qa` 56/56, `phase-4/gameplay.mjs` 78/78).
3. Re-run `tests/gemini-phase4-qa/phase4-gameplay-qa.mjs` expecting **0 FAIL** and **0 unresolved HIGH/MEDIUM warnings**.
4. Add Phase 5 regression assertions covering all 3+ endings, Meridian gate lock/unlock reset parity, bunker & B1 collision integrity, and 20-loop memory/resource parity.
5. Verify cross-browser smoke test (Firefox + Chromium) and sustained `60 FPS` on RTX 3050 High preset.

