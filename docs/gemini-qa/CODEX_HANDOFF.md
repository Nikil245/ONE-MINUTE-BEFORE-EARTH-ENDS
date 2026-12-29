# Codex Handoff — T−60 Post-Phase-2.5 QA & Phase 3 Readiness

**Prepared by:** Independent QA & Technical Architecture Review  
**Audited Commit:** `778d67e` (`gemini-qa` branch — zero production files modified during QA)  
**Deliverables Created:**
- Independent regression suite: `tests/gemini-qa/` (`run-all.mjs`, `group-a-app.mjs` – `group-e-performance.mjs`, `time-loop-measure.mjs`, `harness.mjs`, `README.md`)
- QA & architecture docs: `docs/gemini-qa/QA_REPORT.md`, `BUG_REPORT.md`, `PHASE_3_PLAN.md`, `TIME_LOOP_ANALYSIS.md`, `VISUAL_REVIEW.md`, `CODEX_HANDOFF.md`

---

## 1. Current Project Health Snapshot

- **Strong Foundation:** TypeScript strict build (`npm run build`), existing dev/preview browser suites (`npm run test:browser`), and Phase 2 character suite (`npm run test:player`) all pass with **zero console errors, zero warnings, zero failed or third-party requests, and zero GPU resource leaks** across 30 resets and 30 preset switches (`134 geometries / 42 textures / 40 programs`).
- **Performance Headroom (RTX 3050 Laptop, ANGLE OpenGL 4.5, Headless 60 Hz):** Locked `60.0 FPS` (`16.7–16.8 ms p95`) across High/Medium/Low, Downtown, Waterfront (even on planar reflection frames jumping `111 → 205` calls), and active Bridge Ave sprinting (even on 17 m shadow-cell refresh frames spiking to `267` calls / `1.81M` triangles). Character overhead independently reproduced at **`+8` draw calls, `+97,826` triangles, `+0.17 ms` GPU** (`EXT_disjoint_timer_query_webgl2`).
- **What Broke Under Independent Stress Testing:** Groups A (`8/8`), B (`9/9`), C (`7/7`), and E (`7/7`) passed 100%, while **Group D (`3/9`, 6 failures)** uncovered **7 confirmed collision/boundary defects** (`BUG-001` – `BUG-007`), several of which directly impact Phase 3–6 gameplay integrity.

---

## 2. Recommended Priority Sequence Before Starting Phase 3

Fix the P0/P1 collision & reset defects first so Phase 3 builds on airtight world boundaries and clean Rapier collision groups:

### Priority 0 — Fix Immediately (Blockers for Gameplay Integrity)
1. **`BUG-001` (Critical — Waterfront Boundary Escape):** `src/world/Horizon.ts:253` railing top (`1.345 m`) is lower than player jump + airborne Rapier autostep (`1.359 m`), allowing players to sprint-jump over ANY of the 4 waterfront railings straight into the ocean void.
   - *Fix:* Raise waterfront railing collider height in `Horizon.ts:253` (`h = 2.8, y = 1.4`) — ideally using a player-only Rapier collision group so the camera boom isn't blocked from looking over the sea wall — AND disable Rapier autostep while `!grounded` in `src/core/Physics.ts`.
2. **`BUG-002` (High — Out-of-Bounds Respawn Desync):** `src/core/Physics.ts:62` calls `this.reset()` silently when `feet.y < -4` without resetting `Explorer` velocity, camera focus, airTime, or animation state (causing post-respawn sprint launch + 150 m camera whip-pan + false landing sound).
   - *Fix:* Return `fell: boolean` from `Physics.step()` and invoke `this.reset()` in `Explorer.step()` on fall recovery.
3. **`BUG-003` (High — Restricted Facility Gate Vaulting):** `src/world/Facilities.ts:29` closed gate boom collider (`top = 1.247 m`) can be vaulted cleanly into both **Meridian Research** (`104, -52`) and **Coastal Defense** (`-104, -52`), bypassing future badge/keycard progression.
   - *Fix:* Raise closed gate collider height to `2.6 m` (matching the perimeter fence) and store/return its collider handle for future unlocking.

### Priority 1 — Fix Before or Alongside Phase 3
4. **`BUG-004` (Medium — Fountain Basin Mounting):** `src/world/Fountain.ts:77` basin top (`1.1355 m`) lets players jump onto the fountain and stand floating `29 cm` above the turquoise pool. Disabling mid-air autostep in `Physics.ts` resolves this cleanly without obstructing camera sweeps around the fountain.
5. **`BUG-005` (Medium — South Central Park Exit Obstructed):** `src/world/Roads.ts:118–128` places a parked sedan at `(2.095, 21.31)` spanning `X ∈ [-0.205, +4.395]`, blocking the centerline of Central Park's South pedestrian gateway. Add a `|spot| < 4.5` exclusion for Central Park gateways on `|x| === 26, z === 0`.
6. **`BUG-006` (Medium — Sedan Collider Height Mismatch & Car Vaulting):** `src/world/Kit.ts:289` hardcodes `h = 1.22 m` for both the low `1.255 m` Comet and tall `1.482 m` sedans (causing 26 cm shin clipping when vaulted). Parameterize height (`sport ? 1.24 : 1.48`) and disable mid-air autostep.

### Priority 2 — Low-Risk Polish
7. **`BUG-007` (Low):** Add colliders to residential front porch columns (`src/world/Architecture.ts:436`) and align Central Park grass elevation (`src/world/Park.ts:79`, currently visually `4.5 cm` above floor collider, clipping sneakers).
8. **High-Impact Quick Visual Wins (from `VISUAL_REVIEW.md`):**
   - `MeshPhysicalMaterial` clearcoat on hero Comet coupe (`paint`).
   - `1024²` player depth shadow target on High preset + slight `contact.glsl` shadow crispness tune.
   - Subtle sprint camera boom pull-in (`3.73 → 3.45 m`) + smaller FOV widen (`56° → 58.5°`).

---

## 3. Phase 3 Implementation Blueprint & Key Integration Risks

Follow `docs/gemini-qa/PHASE_3_PLAN.md` for full interfaces and file layout (`src/interaction/Interactable.ts`, `src/interaction/InteractionSystem.ts`, `src/ui/Prompt.ts`). Pay special attention to these **5 concrete integration risks**:

1. **`KeyE` Conflict Between `walk` (Interact) and `free` (Ascend):**
   - `Explorer.ts:198` binds `KeyE` to ascend in `F2` free camera mode. Gate interaction strictly on `control.mode === 'walk' && !control.locked && !modal.open`, and hide `#interact` whenever leaving `walk` mode.
2. **Comet Coupe Driver Door Orientation & Phase 4 Detachment:**
   - `Roads.ts:148` places the Comet at `(0, -21.62, yaw = 0.025)` with nose pointing `-X` (west) and **driver's door on `+Z` facing south toward Central Park** (`world anchor ≈ (0.024, 0.85, -20.64)`, outward normal `≈ (0.025, 0, 1)`).
   - `Kit.car()` currently bakes the Comet into static `InstancedMesh` batches during `k.seal()` and discards its Rapier collider handle. In Phase 3, return the collider handle for LOS self-exclusion. Plan ahead for Phase 4: the hero Comet will need to become a standalone `THREE.Group` + movable Rapier body so its mesh & collider can drive.
3. **Rapier `CollisionGroups` Architecture:**
   - Adding a clean 4-bit collision group convention in `Physics.ts` now (`WORLD`, `PLAYER_BARRIER`, `CAMERA_BLOCK`, `PLAYER`) pays off immediately:
     - Fixes `BUG-001` & `BUG-004` without hurting camera framing.
     - Lets `InteractionSystem`'s chest-to-anchor LOS raycast exclude the player capsule and target collider cleanly.
4. **60-Second Time-Loop Timing Reality (from `TIME_LOOP_ANALYSIS.md`):**
   - Empirical Rapier travel tests proved single-site foot sprints take `22.4–26.9 s` (Meridian Research `22.5 s`, Coastal Defense `22.4 s`, North Bridge `24.3 s`), while **multi-site foot runs fail** (Meridian → Coastal Defense = `56.2 s` pure sprint!).
   - Keep Phase 3 interaction animations snappy (`≤ 1.5 s`), make `InteractionSystem.reset()` 100% deterministic and separate from persistent loop knowledge (`t60.progress.v1`, never mixed into `t60.settings`), and treat Phase 4 Comet driving (`4.63 s` from spawn!) as essential to multi-landmark loops.
5. **Preserve Approved Galleries, Production Stripping & Strict Types:**
   - Keep `window.review` strictly behind `import.meta.env.DEV`.
   - Do not overwrite `docs/screenshots/` (Phase 1) unless explicitly requested; use `STILLS=1 npm run test:player` only when intentionally refreshing Phase 2 stills.
   - Maintain `strict: true`, `noUnusedLocals`, `noUnusedParameters`, metre units, and 60 Hz fixed-step physics.

---

## 4. Verification Commands for Codex After Making Fixes

Run with `npm run dev` on `:5173` and `npm run preview` on `:4173`:

```sh
# 1. Strict TypeScript & production build
npm run build

# 2. Existing project suites (dev + production preview)
npm run test:browser
PREVIEW=1 T60_URL=http://127.0.0.1:4173/ npm run test:browser
npm run test:player

# 3. Independent QA regression suite (all 40 tests should turn 40/40 PASS once BUG-001..007 are fixed)
WITH_PREVIEW=1 WITH_TIMELOOP=1 node tests/gemini-qa/run-all.mjs
```

> **Open Manual Matrix Still Pending Hardware Verification:** Sustained physical 144 Hz display smoothness, integrated Intel UHD GPU preset scaling, Firefox/Edge WebGL2 shader compatibility, and live speaker audio balance (procedures documented in `docs/gemini-qa/QA_REPORT.md` §4).

