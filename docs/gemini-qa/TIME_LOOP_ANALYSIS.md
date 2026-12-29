# T−60 Time-Loop Feasibility & Travel-Time Analysis

**Purpose:** Evaluate whether the planned 60-second time-loop gameplay is mechanically feasible within the actual built 300 × 300 m coastal city layout and current locomotion tuning (`walk = 1.8 m/s`, `jog = 3.8 m/s`, `sprint = 6.8 m/s`).  
**Method:** Every travel time below was **empirically measured** in the live Three.js + Rapier build using `tests/gemini-qa/time-loop-measure.mjs`, driving the actual `Explorer` + `Physics` fixed-step controller around Central Park's fountain, parked cars, curbs, and orthogonal street grid.

---

## 1. Actual City Geometry & Coordinate Map

Derived from `src/config.ts`, `src/world/Roads.ts`, `src/world/Facilities.ts`, and `src/world/Horizon.ts`:

- **Playable footprint:** `X ∈ [-150, +150]`, `Z ∈ [-150, +150]` (`300 × 300 m`), plus the northern suspension bridge extending from `Z = -150` to the `ROAD CLOSED` barricade at `Z = -305`.
- **Street grid:** 52 m road pitch (`roads = [-130, -78, -26, 26, 78, 130]`), 12 m carriageways between 40 m city blocks (`blocks = [-104, -52, 0, 52, 104]`), plus **Bridge Avenue** (`X = 0`, `Z = -26` to `-305`).
- **Theoretical 60 s straight-line ceiling:**
  - Walk (`1.8 m/s`): `108 m`
  - Jog (`3.8 m/s`): `228 m`
  - Sprint (`6.8 m/s`): `408 m`
- **Measured effective city speed (accounting for acceleration, turning brake, fountain detour, and curbs):**
  - Sprint effective average: **`6.30 – 6.66 m/s`** (`~93–98%` of top speed on long straight streets, dropping to `~6.3 m/s` on short curving park exits).
  - Jog effective average: **`3.70 – 3.75 m/s`**.

| Landmark | Exact World Coordinates (`X, Z`) | Relevant Entry / Sub-Target |
| --- | --- | --- |
| Central Park Spawn | `(0, 6.9)` | South of fountain (`0, 0`), facing `-Z` |
| **Red Comet Coupe** | `(0, -21.62)`, `yaw = 0.025 rad` | Driver door faces `+Z` (south toward park) at `(~0.17, -20.64)` |
| **Meridian Research** | Block `(104, -52)` | Main gate `(104, -36)`; `B1 / SUBLEVEL ACCESS` shutter `(111.4, -44.1)`; badge reader `(107.7, -44.1)` |
| **Coastal Defense** | Block `(-104, -52)` | Main gate `(-104, -36)`; command door `(-109, -53.2)`; silos `(-112, -46)` & `(-99.1, -47.7)` |
| **North Waterfront / Bridge** | `(0, -148)` | Bridge deck entry; `ROAD CLOSED` at `(0, -305)` |
| **East Waterfront Promenade** | `(143, -26)` | East piers at `(163, ±38)` & `(163, 66)` (visual only) |
| **South Waterfront & Piers** | `(38, 143)` | Promenade deck; piers extend south from `Z = 150` |
| **SE Residential District** | Block `(104, 52)` to `(104, 104)` | Family rescue / clue house candidates |
| **Potential Bunker Entrance** | *(Not yet placed)* | Recommended within `110–160 m` of spawn (e.g., Park East / Meridian sublevel / SE waterfront edge) |

---

## 2. Empirically Measured Travel Times (On Foot)

Measured via `node tests/gemini-qa/time-loop-measure.mjs` starting from `(0, 6.9)` with realistic fountain/vehicle avoidance and zero player hesitation:

| Route from Central Park Spawn `(0, 6.9)` | Straight Dist | Actual Path | **Sprint Time** | Remaining in 60 s (Sprint) | **Jog Time** | Remaining in 60 s (Jog) | Foot Feasibility |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Comet Coupe (Driver Door)** | `26.5 m` | `29.2 m` | **`4.63 s`** | `55.4 s` | `7.75 s` | `52.3 s` | **Trivial** |
| **Meridian Research (Main Gate)** | `111.9 m` | `146.1 m` | **`22.47 s`** | `37.5 s` | `38.95 s` | `21.1 s` | **Feasible (single site)** |
| **Coastal Defense (Main Gate)** | `111.9 m` | `146.3 m` | **`22.43 s`** | `37.6 s` | `38.93 s` | `21.1 s` | **Feasible (single site)** |
| **North Waterfront & Bridge Entry** | `154.9 m` | `159.9 m` | **`24.27 s`** | `35.7 s` | `42.82 s` | `17.2 s` | **Feasible (single site)** |
| **South Waterfront Piers** | `141.3 m` | `166.1 m` | **`25.13 s`** | `34.9 s` | `43.93 s` | `16.1 s` | **Feasible (single site)** |
| **SE Residential Block** | `126.0 m` | `174.0 m` | **`26.35 s`** | `33.7 s` | `45.82 s` | `14.2 s` | **Feasible (single site)** |
| **East Waterfront Promenade** | `146.7 m` | `176.7 m` | **`26.90 s`** | `33.1 s` | `47.07 s` | `12.9 s` | **Feasible (single site)** |
| **Bridge Road Closure (North End)** | `310.4 m` | `315.4 m` | **`47.35 s`** | `12.7 s` | `84.15 s` | **`-24.2 s` (IMPOSSIBLE)** | **Sprint only, tight** |
| **Chain: Spawn → Comet → Meridian Gate** | `111.9 m` | `146.4 m` | **`22.62 s`** | `37.4 s` | `39.00 s` | `21.0 s` | **Feasible** |
| **Chain: Spawn → Meridian → Coastal Gate** | — | `371.0 m` | **`56.23 s`** | **`3.8 s`** | `98.08 s` | **`-38.1 s` (IMPOSSIBLE)** | **UNFEASIBLE on foot** |

> **Human-Player Overhead Factor:** The automated script steers cleanly with zero hesitation. Real players lose **`+3 to +8 s`** per loop to orientation, reading signs/prompts, dodging future moving traffic/panicking civilians, and pausing to read clues. Thus, subtract `~5–8 s` from "Remaining in 60 s" for real-world player margins.

---

## 3. Strategic Feasibility Verdict

### What Works Today (On Foot)
1. **Single-landmark investigation loops are solidly feasible on foot.** Reaching any primary district (Meridian Research, Coastal Defense, Waterfront, Residential) takes **`22–27 s` at sprint**, leaving **`25–30 s`** of usable interaction/exploration time after realistic human hesitation.
2. **Jog-only exploration is tight but viable for nearby landmarks** (`39–46 s` travel leaves only `14–21 s`), which naturally teaches players to sprint (`Shift`) and optimize routes across loops.

### What Breaks Without Vehicles or Persistent Shortcuts
1. **Multi-facility loops are impossible on foot.** Moving from Meridian Research (`X = +104`) to Coastal Defense (`X = -104`) along Park North adds `224 m` (`~33.8 s` pure sprint), bringing total travel to **`56.23 s`** with zero time to enter buildings, unlock gates, or operate terminals.
2. **Rescue + Escape loops (e.g., Residential Family → North Bridge / Helipad / Bunker) are impossible on foot** (`~26 s` to residential + `~35–42 s` back across city = `61–68 s`).
3. **Walking (`1.8 m/s`) is strictly for precision positioning & interior inspection**, not traversal.

### Required Design Pillars to Make 60 Seconds Sing

1. **Driveable Vehicles (Phase 4) Are Mechanically Mandatory for Multi-Stop Loops:**
   - The red **Comet coupe sits just `4.63 s` from spawn** (`29.2 m`).
   - At a realistic city driving speed of **`18 – 24 m/s` (`65 – 86 km/h`)** (~`15 m/s` effective with turns):
     - Spawn → enter Comet (`4.6 s + 2.0 s` entry) → Meridian Research (`118 m / 15 m/s ≈ 8 s`) = **`~14.6 s`** (saving `8 s`, leaving **`45 s`**).
     - Meridian Research → Coastal Defense (`224 m / 16 m/s ≈ 14 s`) = **`~29 s` total travel** for BOTH facilities, leaving **`31 s`** for terminals/launch!
     - Residential Family Rescue → Bunker/Bridge (`~18 s` drive) becomes tense and completely completable inside 60 s.
2. **Knowledge Retention Must Compress Time Across Loops (Outer Wilds / Majora's Mask Principle):**
   - **Loop N (Discovery):** Spend `25 s` reaching Meridian Research + `25 s` finding the badge code/note + `10 s` observing the impact.
   - **Loop N+1 (Execution):** Drive straight to Meridian or Coastal Defense in `14 s`, type/apply the **already-known code in `2 s`**, and push deeper into the facility or chain a second objective!
3. **Never Waste Loop Time on Unskippable Cinematics:**
   - The 8-second aerial intro should play **only on initial session entry** (or be instantly skipped on loop resets). Loop resets must restore control within **`≤ 1.5–2.0 s`** after the rewind visual finishes.
   - Interaction animations (entering a car, opening a shutter, reading a terminal) should stay snappy (**`0.8 – 1.8 s`** max), and reading long notes/logs should either be concise (≤ 3 lines) or optionally reviewed in a paused "Loop Journal" (`J` / `Tab`) so players aren't punished for reading lore.

---

## 4. Recommended Practical Mission Duration Budgets

| Mission Archetype | Travel Method | Travel Budget | Interaction & Action Budget | Safety Buffer | Total Target |
| --- | --- | ---: | ---: | ---: | ---: |
| **Loop 1 — First Clue / Car Discovery** | Foot (Sprint) | `5 – 23 s` | `10 – 15 s` | `22 – 45 s` | `15 – 38 s` |
| **Single-District Investigation (Bunker / Lab / Family)** | Foot or Car | `14 – 26 s` | `15 – 22 s` | `12 – 20 s` | `35 – 48 s` |
| **Rescue + Escape (Family → Shelter/Helicopter)** | Car Required | `24 – 30 s` | `12 – 16 s` | `14 – 20 s` | `40 – 46 s` |
| **Cross-City Endgame (Lab Override → Missile Launch)** | Car + Knowledge Shortcut | `28 – 34 s` | `14 – 18 s` | `8 – 14 s` | `46 – 52 s` |

> **Golden Rule:** No required critical-path objective should demand more than **`48 – 52 s`** of clean execution inside a 60-second loop; the final `8 – 12 s` should serve as high-adrenaline buffer and visual climax as the asteroid fills the sky.

---

## 5. Proposed Minimal Playable First Round (Future Vertical Slice — NOT Yet Implemented)

> **Scope Notice:** Everything in this section is a **proposed design recommendation** for future phases (Phases 3–6) and is **not** present in the current Phase 2 build.

To prove the entire T−60 core loop end-to-end with minimal asset/scope overhead, build one tight vertical slice anchored on landmarks that **already exist** in the city:

| Element | Proposed Vertical Slice Implementation |
| --- | --- |
| **1. Clear Objective** | Top-left minimal HUD: `Investigate the Red Coupe` → updates to `Reach Meridian Research (East on Park North)` once the car note is inspected. |
| **2. 60-Second Countdown** | Top-center crisp Barlow Condensed timer starting at `01:00.0`, turning amber at `T−15 s` and pulsing red at `T−5 s` (matching reference `t04s–t26s`). |
| **3. Approaching Asteroid** | High-altitude glowing fractured sphere + incandescent smoke trail descending along the north sky axis (`-Z` over the suspension bridge), ramping `Horizon.ts`'s existing `sky.alarm` uniform (`0 -> 1`) from `T−45 s` to `T−0 s`. |
| **4. Meaningful Player Action** | **Loop 1 (`~5 s` from spawn):** Run to the red Comet coupe (`0, -21.62`), press `[E] Inspect Vehicle / Read Dashboard Note` (or `[E] Enter Vehicle` in Phase 4) to discover a **Meridian B1 Access Code (`4917`)** left on the seat. **Loop 2 (`~22.5 s` sprint):** Sprint straight east along Park North to Meridian Research (`104, -36`), press `[E] Enter Access Code` at the gate/badge reader (`107.7, -44.1`), opening the security barrier and revealing the lit `B1 / SUBLEVEL ACCESS` shutter before impact. |
| **5. Visually Clear Impact & Reset** | At `T−0.0 s`: bright solar flash + camera shake + shockwave bloom spike + roaring bass rumble → rapid `1.5 s` reverse-chronology rewind sweep (sky alarm unwinds `1 -> 0`, camera zips back along reverse path to Central Park fountain) → clean deterministic state reset (`Explorer.reset()` + `InteractionSystem.reset()`). |
| **6. One Persistent Discovery** | Store `{ loopCount, clues: ['meridian_gate_code'] }` in a dedicated versioned `localStorage` record (`t60.progress.v1`, strictly separate from `t60.settings`). On Loop 2+, the badge reader prompt automatically upgrades from `[E] Locked — Keycard / Code Required` to `[E] Enter Code 4917 (Discovered)`. |
| **7. Reason to Replay** | Ending Loop 1 with the code—and seeing the glowing red badge reader at Meridian Research unlock on Loop 2 just seconds before impact—immediately teaches the player that **knowledge persists while the city resets**, hooking them to ask: *"What's behind B1, and how do I get there faster?"* (leading directly into Phase 4 vehicle driving!). |

