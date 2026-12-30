# T−60 Phase 4 — First-Time Player Experience (FTUE) Evaluation

**Perspective:** Brand-new desktop browser player opening T−60 `v0.4.0` for the first time with an empty browser profile (`localStorage` clear, zero README or developer knowledge).

---

## 1. Eight Core Comprehension Questions

| Question | Current Clarity | Verdict | First-Time Player Reality (Observed in Live Isolated Session) |
| --- | :---: | :---: | --- |
| **1. Why are there only 60 seconds?** | **Partial** | **Moderate** | Title says *"TIME LOOP SURVIVAL · One Minute. Infinite Possibilities."* Once gameplay begins, `01:00` immediately starts counting down, **but the sky is peaceful golden-hour for the first 10 seconds** and the asteroid is tiny until `00:35–00:20` (and hidden behind buildings unless looking north!). Until `T−40s` sirens or `ASTEROID ▶` appear, a brand-new player doesn't immediately see *what* kills them in 60 seconds. |
| **2. Where to go?** | **Strong** | **Good** | Top-left panel immediately shows `01 / DISCOVER THE TRUTH · Meridian Research` and a crisp floating gold diamond waypoint (`103 m`) with edge arrows when off-screen. Very clear primary navigation! |
| **3. How to interact?** | **Strong (near target)** | **Good** | Approaching within `2.9 m` of a kiosk or `2.6 m` of the Comet pops up a clean gold `[E] Read tracking data` / `[E] Enter Vehicle` badge at bottom-right. However, the opening bottom-right hint bar (`WASD JOG · CTRL WALK · SHIFT SPRINT · SPACE JUMP · TAB SETTINGS`) **omits `E` completely**! |
| **4. How to enter the vehicle?** | **Weak** | **Needs Polish** | The gorgeous red Comet V2 sits right by the north park gate (`28 m` north of spawn), **but there is zero visual cue, icon, or mention that the car is driveable** unless the player happens to run right beside its driver door! A player following the east-pointing `Meridian Research` diamond (`103 m` east-northeast) can easily sprint straight past the Comet without ever realizing they can drive it! |
| **5. What happens after impact?** | **Strong** | **Excellent** | At `00:00`, the aerial downtown shockwave + collapsing towers + `◀◀ TIME REVERSAL` counter + reversed destruction + `LOOP 02 · You remember.` wake-up sequence communicate the time-loop mechanic purely visually with zero wall-of-text tutorials! |
| **6. Which discoveries are retained?** | **Good** | **Good** | On Loop 02, the objective automatically stays at `02 / SAVE EARTH · Coastal Defense` (skipping Step 01!), proving the code survived. However, the player has **no HUD badge or notebook showing `CODE 4917`** after the 5-second toast disappears—if they step away or reload tomorrow, they don't see *what* they know. |
| **7. How to save humanity?** | **Strong** | **Good** | Reading Meridian pops `TRAJECTORY CONFIRMED / NORTH HARBOR · CODE 4917 — Defense authorization acquired. Reach Coastal Defense.` and flips the diamond waypoint straight to `Coastal Defense`. Pressing `E` at Coastal Defense launches the interceptor automatically. |
| **8. Why should they replay?** | **Weak** | **Gap** | The victory screen reads `ENDING UNLOCKED · HUMANITY SAVED · Earth survived in 2 loops. · [Play again ↵]`. Because there is currently only **1 ending**, no ending counter (`1 / N`), no best-time/single-loop challenge callout (`Can you save Earth in Loop 01?`), and no mystery teaser, a first-time player who wins has **little visible reason to click Play Again**. |

---

## 2. Specific UX Friction Points Observed

1. **Undiscoverable Hero Vehicle (Missed Signature Feature):**  
   - In `docs/screenshots/phase-4/01-park.jpg`, the diamond marker pulls the player's eye east-northeast across the park lawn toward Meridian Research, away from the north park exit where Comet V2 is parked. And because the Comet spawns facing **west** (`-X`, toward Coastal Defense), a Loop 01 player heading **east** to Meridian Research might ignore it or struggle to execute a tight U-turn on Park North.
2. **Stale `[E] Read tracking data` Prompt After Discovery (`03-authorization.jpg`):**  
   - Right after pressing `E` at Meridian Research, the player gets the confirmation banner AND the prompt at bottom-right **still says `[E] Read tracking data`**. A cautious new player often presses `E` 2–3 extra times wondering if they missed a second step.
3. **Reloading After Victory Drops Player Back Into Active Countdown at Step 02:**  
   - Confirmed in `D10` (`phase4-gameplay-qa.mjs`): if a player wins, sees `HUMANITY SAVED`, and later refreshes the page (instead of clicking `Play again`), the saved `t60.progress.v1` still holds `{ number: N, clues: ['4917'], endings: ['humanity'] }`. Clicking `Enter City` drops them back into Loop `N` with the countdown ticking and `Coastal Defense` active, with **no visible indication on the Title Screen that they already unlocked `Humanity Saved`**!
4. **Controls Hint Bar Repeats Every Loop & Omits `E` / `L`:**  
   - On Loop 02, Loop 03, ..., Loop 20 (`11-retry.jpg`), the exact same 3.6-second bottom-right hint (`WASD JOG · CTRL WALK · SHIFT SPRINT · SPACE JUMP · TAB SETTINGS`) pops back up, never mentioning `E` (Interact / Enter Vehicle) or `L` (Look Up at the Asteroid!).
5. **Settings Dialog Mixes Gameplay & Developer Controls Without Grouping (`index.html:115-136`):**  
   - The Settings modal puts all 10 control rows under a single `<h3>Exploration</h3>` heading—mixing walking, `F2` Free Camera, `F3` Performance stats, and driving controls (`Accelerate`, `Handbrake`, `Headlights`) together in one long list, requiring scrolling on 900px screens or feeling cluttered to a new player.
6. **Sprinting vs. Jogging Pacing Trap:**  
   - Default `WASD` is `3.8 m/s` (jog). At `3.8 m/s`, Meridian Research takes `~36 s` and Coastal Defense takes another `~50 s`, meaning a player who forgets to hold `Shift` (or misses the Comet) **cannot** complete Loop 01 in one loop and barely reaches Meridian before panic sets in—which actually works nicely for Loop 1 discovery, **provided** the game clearly rewards switching to `Shift` or driving the Comet on Loop 2!
7. **Text Volume & Tone Assessment:**  
   - Overall text restraint is **excellent** (zero bloated lore dumps or modal tutorials!). Every caption (`You remember.`, `Interceptor launched`, `Humanity saved`) is punchy and legible. The few missing micro-cues below can be solved in **3–6 words each** without adding clutter.

---

## 3. High-Value FTUE Improvements (Recommendations Only — Not Implemented)

1. **Add a One-Time Opening Sky Glint / Brief 3-Second Sub-Caption on Loop 01 (`00:59–00:56`):**  
   - e.g., subtle caption or objective subtitle: `"Asteroid impact in 60 seconds — find a way to stop it."` + make the distant asteroid subtly visible as a bright crimson streak in the north sky right from `T−55 s` (instead of `T−50 s` tiny dot).
2. **Make the Comet V2 Visibly Inviting on Loop 01 & Loop 02:**  
   - Show a subtle small car icon marker (distinct from the gold objective diamond) within `35 m` of the Comet on Loop 01–02, or include `E Interact / Drive` in the opening controls hint bar (and suppress the controls hint automatically after Loop 01!).
3. **Update Meridian Terminal State After Discovery:**  
   - Once `authorized === true`, hide `[E] Read tracking data` (or change it to non-actionable / `"Code 4917 acquired — head to Coastal Defense"`) and tint the kiosk canvas green.
4. **Add a Compact Persistent Clues Pill Under `#objective` + Ending Tracker on Title & Victory Screens:**  
   - Under `#objective`, display tiny unlocked memory tags (e.g., `KEY: 4917`, `ID: DR. VALE`, `VAULT: 7304`) so the player always *sees* what persisted across time reversal.
   - On `#title` and `#ending`, display `ENDINGS UNLOCKED: 1 / 3` plus speedrun/loop stats (`Best: Loop 01 · 44.2 s`) to immediately spark replay curiosity.
5. **Group Settings Controls Cleanly (`On Foot` / `Comet V2` / `Tools`) and Separate Dev Tools:**  
   - Hide `F2` / `F3` from the main player-facing Settings sheet in production builds (or move behind an explicit `"Photo / Telemetry Mode"` toggle).
6. **Reset Run State Cleanly Upon Victory Completion (or Show `"Continue / New Run"` on Title):**  
   - Save `endings` the instant `launch()` succeeds (not 8 seconds later!), and clear active run `clues` / `number` once the player completes an ending so reloading tomorrow starts cleanly at Loop 01 while proudly displaying their unlocked endings trophy count.

