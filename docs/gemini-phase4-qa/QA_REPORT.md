# T−60 Phase 4 — Independent Quality Assurance Report

**Build Under Test:** `v0.4.0` (`ab1b7ad`, branch `gemini-phase-4-qa`)  
**Hardware / Environment:** Linux (Zorin OS), NVIDIA GeForce RTX 3050 4 GB Laptop GPU (`driver 595.99.02`), Chrome 158 headless WebGL2 (ANGLE OpenGL 4.5.0, **hardware-rendered**), `1440×900`, isolated Playwright browser contexts (`localStorage` isolated).  
**Production Isolation:** Zero production source files, assets, dependencies, or existing tests were modified.

---

## 1. Independent Verification of Previously Reported Codex Suites

Every existing suite claimed for `v0.4.0` was independently re-executed sequentially on an idle RTX 3050 GPU against both Vite Dev (`http://127.0.0.1:5173/`) and Production Preview (`http://127.0.0.1:4173/`):

| Suite / Command | Codex Claim | Independently Verified Result | Errors / Warnings |
| --- | --- | --- | :---: |
| `npm run typecheck` (`tsc --noEmit`) | Pass | **PASS** (strict mode, 0 errors) | 0 / 0 |
| `npm run build` (`vite build`) | Pass | **PASS** (`1.35 s`, `16 MiB` `dist/`) | 0 / 0 |
| `T60_STILLS=/tmp/... npm run test:browser` (Dev) | Pass | **PASS** (`Ready 1,446 ms`, `60.0 FPS` across all presets/views) | 0 / 0 |
| `PREVIEW=1 T60_URL=http://127.0.0.1:4173/ npm run test:browser` | Pass | **PASS** (`Ready 1,331 ms`, `window.review` absent) | 0 / 0 |
| `npm run test:player` (Phase 2 protagonist) | Pass | **PASS** (23 joints, 48,913 tris, 10 states, 30/60/144 Hz exact, 68 steps, 0 air/blocked) | 0 / 0 |
| `WITH_PREVIEW=1 node tests/gemini-qa/run-all.mjs` | 40 / 40 | **40 / 40 PASS** (Groups A–E incl. preview & 9/9 collisions) | 0 / 0 |
| `node tests/gemini-vehicle-qa/run-all.mjs` | 56 / 56 | **56 / 56 PASS**, 0 failed, 0 pending | 0 / 0 |
| `node tests/phase-4/gameplay.mjs` | 78 / 78 | **78 / 78 PASS** (post-warmup `2` bodies, `1,094` colliders, `193` geoms, `45` tex, `54` progs) | 0 / 0 |
| `node scripts/profile-loop.mjs` | ~60 FPS | **PASS — 60.00 FPS**, `16.7–16.8 ms` p95, `16.8 ms` p99 across all 7 segments | 0 / 0 |

**Verdict on Baseline Claims:** All reported baseline test counts and 60 FPS High-preset claims are **100% independently verified and reproducible**.

---

## 2. Independent Phase 4 Gameplay, Edge-Case & Exploit Suite (`tests/gemini-phase4-qa/phase4-gameplay-qa.mjs`)

**Summary:** `56` independent checks executed across 4 isolated browser sessions (Dev + Production Preview):
- **PASS:** `48`
- **WARN (Confirmed Medium/Low Findings):** `7`
- **FAIL (Confirmed High Bug):** `1` (`E2`: `R` reset executes behind open Settings dialog!)
- **Console Errors:** `0` · **Console Warnings:** `0` · **Page Errors:** `0` · **Failed Network Requests:** `0`

### Group A — Countdown & Timing (`10` Checks)

| ID | Check | Status | Measured Evidence |
| --- | --- | :---: | --- |
| A1 | Initial countdown starts at `01:00` only after intro skips/ends | **PASS** | `midIntro=intro/intro`, `postSkip=playing`, `rem=59.92 s`, clock `01:00` |
| A2 | Real-time wall-clock duration accuracy (~4 s live rAF) | **PASS** | `wall=4.003 s`, `game=4.016 s`, drift **`13.0 ms`** (`< 100 ms` threshold) |
| A3 | 30 / 60 / 144 Hz deterministic `Timeline` simulation | **PASS** | `30Hz`, `60Hz`, `144Hz` all summed `60.000000 s` exact, `1` impact each |
| A4 | Settings (`Tab`) pause & resume | **PASS** | `before=55.900`, `paused=55.900`, `after0.5s=55.400` |
| A5 | Window focus loss (`blur` / `focus`) pause & key clear | **PASS** | `keysCleared=true`, `remBlur=55.400`, `remFocus=55.150` |
| A6 | Hidden browser tab (`visibilitychange`) pause & resume | **PASS** | `remHidden=55.150`, `remVis=54.900` |
| A7 | Repeated pause/resume (15× Settings + 10× blur/focus) | **PASS** | `expected=2.00 s`, `actual=2.000000 s`, drift `7.55e-15 s` |
| A8 | Zero-time boundary (`1 ms` playable, `0 ms` impact & launch rejected) | **PASS** | `at1ms=true`, `atZeroImpact=true`, `launchBlockedAtZero=true` |
| A9 | Duplicate impact prevention | **PASS** | `impactEvents=1`, `clock.impacts=1` after extra impact frames |
| A10 | Large single-frame `dt` stall handling (`dt = 75 s` probe) | **WARN** | **P4-BUG-02:** `unclamped=true`; jumped `[playing->impact->rewinding->respawning->playing]` to Loop 2 in 1 tick |

### Group B — Asteroid & Destruction (`11` Checks)

| ID | Check | Status | Measured Evidence |
| --- | --- | :---: | --- |
| B1 | Asteroid visibility & off-screen `#bearing` across 6 districts | **PASS** | On-screen in Park, Bridge Ave, Meridian, Coastal, Waterfront, Residential; `#bearing` triggers facing south |
| B2 | Asteroid visibility/bearing while driving Comet north | **PASS** | `mode=driving`, `rockVis=true`, `bearing=true` |
| B3 | Progressive countdown visuals (alarm, gold, red, ash, scale) | **PASS** | `t25(alarm=0.04)`, `t35(gold)`, `t51(red, ash=11, rockR=23.5 m)` |
| B4 | Impact during walking (`Ctrl/C + W`, `1.80 m/s`) | **PASS** | Clean freeze, UI clear, full restoration |
| B5 | Impact during sprinting (`Shift + W`, `6.78 m/s`) | **PASS** | Clean freeze, UI clear, full restoration |
| B6 | Impact during jumping (airborne `grounded=false`) | **PASS** | Clean freeze, grounded fountain restoration |
| B7 | Impact during driving (`mode=driving`, headlights + horn) | **PASS** | Motor silenced, Comet & player cleanly restored |
| B8 | Impact during vehicle entry (`mode=entering`) | **PASS** | Capsule re-enabled, door closed, `comet.root.parent === scene` |
| B9 | Impact during vehicle exit (`mode=exiting`) | **PASS** | Full restoration to `walk` at fountain |
| B10 | Impact during terminal interaction (`#discovery` visible) | **PASS** | `#interact` & `#discovery` hidden during impact, code `4917` persisted |
| B11 | All 6 collapsing towers exact instance-matrix restoration | **PASS** | Every part matrix of all 6 towers matched pre-impact exact after both full & early-skipped rewinds |

### Group C — Time Reversal (`12` Checks)

| ID | Check | Status | Measured Evidence |
| --- | --- | :---: | --- |
| C1 | First rewind (`Loop 1`) blocks `Space` skip | **PASS** | `#shorten` hidden, `Space` ignored, advances to `respawning` Loop 2 |
| C2 | Repeated rewinds (`Loop 2+`) allow early `Space` skip | **PASS** | `#shorten` visible; skipping at `t=0.15 s` restores all 6 collapsed towers cleanly |
| C3 | Character restoration (pos, heading, `IDLE`, `Pack` scale) | **PASS** | `feet=(0.00, 6.90)`, `IDLE`, `Pack.scale=1`, visible |
| C4 | Vehicle restoration (pos, vel, doors, wheels, lights, parent) | **PASS** | `cometPos=(0.00, -21.62)`, doors `0`, lights `false`, `parent=scene` |
| C5 | Camera restoration (`walk`, `56°` FOV, arrival position) | **PASS** | `mode=walk`, `fov=56`, `camZ=10.61` |
| C6 | Physics restoration (capsule enabled, grounded, zero speed) | **PASS** | `capsule=true`, `grounded=true`, `speed=0` |
| C7 | Audio restoration (warnings & motor gains silent) | **PASS** | `warnMax=0.00009`, `motor=0.00000` |
| C8 | Lighting, fog, sky alarm, asteroid & ash restoration | **PASS** | `sun=5.26`, `fog=0.00339`, `alarm=0`, `rock=false`, `ash=false` |
| C9 | Interaction restoration (`busy=false`, `#interact` hidden) | **PASS** | `busy=false`, `promptHidden=true` |
| C10 | Persistent discoveries survive time reversal | **PASS** | `authorized=true` retained across Loops 2–8 |
| C11 | Loop counter increments monotonically | **PASS** | `loopNumber=8`, `impacts=7` exact |
| C12 | Ambient spray/surf audio during Settings pause | **WARN** | **P4-BUG-05:** `ctx=running`, `spray=0.0253`, `surf=0.0142` keep playing while paused |

### Group D — Mission & Victory (`12` Checks)

| ID | Check | Status | Measured Evidence |
| --- | --- | :---: | --- |
| D1 | Meridian Research authorization via `E` | **PASS** | `authorized=true`, objective flips to `02 / SAVE EARTH · Coastal Defense` |
| D2 | Coastal Defense denied without authorization | **PASS** | `ACCESS DENIED — Find the authorization code at Meridian Research.` |
| D3 | Coastal Defense launches interceptor with authorization | **PASS** | `phase=victory`, `finished=true`, `"Earth survived in 3 loops."` |
| D4 | Same-loop Loop 01 victory (live sprint Park → Meridian → Coastal) | **PASS** | `tMeridian=20.85 s`, `tLaunch=51.25 s`, `8.75 s` remaining, `impacts=0` |
| D5 | Multiple-loop victory | **PASS** | Completed cleanly on Loop 3 |
| D6 | Authorization persistence across 3 failed loops | **PASS** | `loop=3`, `authorized=true` |
| D7 | Tight boundary victory (`< 0.05 s` remaining) | **PASS** | Accepted launch at `0.0400 s` remaining |
| D8 | Prevent impact after victory (`+120 s`) | **PASS** | `impacts` unchanged, stays `finished` |
| D9 | Replay after victory (`#replay` / `Enter`) | **PASS** | Resets to Loop `1`, clears clues, keeps `endings=['humanity']`, `rem=60` |
| D9-FOV | Victory cinematic camera FOV consistency | **WARN** | **P4-BUG-06:** `fovAtLaunch=59.78°`, `fovDuringVictory=59.78°` (never reset to `56°`) |
| D10 | Reload after victory persistence | **PASS** | Post-victory reload keeps `endings=['humanity']` (also restores active Loop with `auth=true`) |
| D11 | New player isolated profile clean state | **PASS** | Empty `t60.progress.v1`, Loop `1`, objective `01 / DISCOVER THE TRUTH · Meridian Research` |

### Group E — Exploits & Edge Cases (`11` Checks)

| ID | Check | Status | Measured Evidence |
| --- | --- | :---: | --- |
| E1 | 15× rapid `R` resets across walk/jump/entering | **PASS** | `corrupted=false`, remaining time preserved exact (`-3.00 s` expected active time) |
| E2 | `R` reset blocked while Settings modal is open | **FAIL** | **P4-BUG-01:** Pressing `R` inside open Settings silently reset player `(40,-26) → (0,6.9)` and showed `#hint` behind modal! |
| E3 | `F2` free-camera during countdown & impact recovery | **WARN** | **P4-BUG-04:** `F2` noclip (`45 m/s`) works during countdown; remote `E` launch is blocked & impact recovers cleanly to `walk` |
| E4 | Repeated `E` inputs at terminals | **WARN** | **P4-BUG-07:** No crash/stuck `busy`, but Meridian keeps showing `[E] Read tracking data` and re-firing banner after discovery |
| E5 | 20× rapid Settings toggles | **PASS** | `paused=false`, `remDelta=0.000000 s` |
| E6 | Interaction blocked through walls/fences/behind kiosks | **PASS** | Behind kiosk, behind fence, and side corner all blocked (`false`); front clear (`true`) |
| E7 | Terminal interaction blocked from inside vehicle | **PASS** | Pressing `E` beside Coastal Defense while driving exits car (`mode=exiting`), does NOT remote-launch |
| E8 | Repeated `Enter` / `Space` spam at ending | **PASS** | `Space` ignored at ending, `Enter` spam safely replays once |
| E9 | Simultaneous key combinations (walk & drive) | **PASS** | `W+S+A+D+Ctrl+Shift` and `W+S+A+D+Space+H` stay finite with zero NaN/softlock |
| E10 | Browser refresh mid-victory / post-victory / mid-impact | **WARN** | **P4-BUG-03:** Refreshing mid-victory (`t=3 s`) loses first-time `humanity` ending unlock (`endings=[]`); mid-impact reload safely resets to `60 s` |
| E11 | Production preview (`4173`) smoke & debug audit | **WARN** | **P4-BUG-04:** `window.review=false`, `0` errors, **but `F2` and `F3` remain active in `dist/`** |

---

## 3. Extended Stress & Soak Testing Pointer

The extended stability suite (`20` repeated loops, `12` vehicle interruption cycles, `10` victory/replay cycles, Dev/Preview Low/Medium/High preset benchmarks, and continuous 15-minute High-preset soak) is documented in full with measured hardware telemetry in `docs/gemini-phase4-qa/PERFORMANCE_REPORT.md`.

All confirmed defects with exact root causes and minimal corrections are documented in `docs/gemini-phase4-qa/BUG_REPORT.md`.

