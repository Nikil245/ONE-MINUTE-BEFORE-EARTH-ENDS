# T−60 Phase 5 — Ending Design & Multi-Loop Replay Architecture

**Goal:** Expand T−60 from a single winning path (`Humanity Saved`) into a tightly interwoven 60-second **knowledge-driven mystery sandbox** where every loop reveals a new clue, shortcut, or moral choice—reusing the existing 300 × 300 m city, `meridian.glb` protagonist, and `Comet V2` sports car without bloating asset size or sacrificing 60 FPS.

---

## 1. Live Measured Travel-Time Budget (From Central Park Spawn `(0, 0.171, 6.9)`)

All timings below were **independently measured in the live Phase 4 physics & vehicle controllers** via `node tests/gemini-phase4-qa/measure-routes.mjs` (not theoretical straight-line guesses):

| Route | Mode | Measured Duration | Time Left in 60 s Loop | Notes |
| --- | --- | ---: | ---: | --- |
| Park → Comet V2 driver door `(0, -19.5)` | Sprint (`6.8 m/s`) | **4.93 s** | 55.07 s | + `1.95 s` entry = **`6.88 s`** rolling |
| Park → Comet V2 driver door `(0, -19.5)` | Jog (`3.8 m/s`) | **8.18 s** | 51.82 s | + `1.95 s` entry = `10.13 s` rolling |
| Park → Meridian Research `(95, -31)` | Sprint | **21.10 s** | 38.90 s | Direct north exit + Park North east |
| Park → Coastal Defense `(-95, -31)` | Sprint | **21.18 s** | 38.82 s | Direct north exit + Park North west |
| Park → Coastal Defense `(-94, -26)` | **Comet V2** (incl. sprint+board+exit) | **14.33 – 16.05 s** | **43.95 – 45.67 s** | **~6.8 s faster than sprinting** (up to `23.1 m/s`) |
| Park → Meridian → Coastal Defense | Sprint (single loop) | **51.50 s** | 8.50 s | Tight, exhilarating expert single-loop route |
| Park → Residential SE `(94, 78)` | Sprint (via south park gate) | **25.27 s** | 34.73 s | ~`16–18 s` estimated by Comet via Park West/South |
| Park → Residential SW `(-94, 78)` | Sprint (via south park gate) | **25.25 s** | 34.75 s | ~`15–17 s` estimated by Comet via West Ave |
| Park → North Waterfront / Bridge `(0, -142)` | Sprint | **29.73 s** | 30.27 s | Direct north via Bridge Ave |
| Park → North Waterfront `(0, -130)` | **Comet V2** (incl. sprint+board+exit) | **24.03 s** | **35.97 s** | Clean north corridor (`22.1 m/s` peak) |

**Design Feasibility Rule:** Any 60-second ending must require **≤ 42–48 seconds of travel + interactions** on a knowledgeable loop (leaving 12–18 s buffer for real human steering, braking, and reading prompts—never requiring frame-perfect TAS routing).

---

## 2. Evaluation of All Six Ending Concepts

### Ending 1: `HUMANITY SAVED` *(Already Implemented — Baseline)*
- **Story:** Read orbital tracking data & defense code `4917` at Meridian Research, then launch the Coastal Defense orbital interceptor to shatter the asteroid above North Harbor.
- **Starting Location & Route:** Central Park `(0, 6.9)` → Meridian Research `(95, -33.6)` → Coastal Defense `(-95, -33.6)`.
- **Completion Time (Measured):** `21.1 s` (Loop 1 discovery) + `14.3–21.2 s` (Loop 2 launch), or `51.5 s` single-loop sprint.
- **Role in Multi-Ending Web:** Serves as the heroic "surface victory"—visually triumphant, yet leaves open *why* the player is trapped in a 60-second loop and what Meridian Research is hiding under `B1 / SUBLEVEL ACCESS`.

---

### Ending 2: `THE LAST FAMILY` *(Rescue & Evacuation)*
- **Story:** On a residential porch (`(-95, 78)` or `(95, 78)`), a stranded parent and child are trapped beside a stalled sedan with a dead battery while sirens wail. You can drive the Comet V2 to their house, convince them to get in (requires learning the impact zone / safe route or evacuation code from a prior loop), and race south/west or to the Waterfront Emergency Shelter / Bunker before `00:00`.
- **Starting Location:** Central Park → Comet V2 `(0, -21.62)` → Residential SW `(-95, 78)` → Emergency Shelter / Bridge Evacuation Gate `(0, -145)` or Coastal Bunker `(-104, -52)`.
- **Required Interactions:**
  1. Loop A discovery: Hear/read emergency radio notice or talk to family at `(-95, 78)` (learns their location + that they only trust an official evacuation destination).
  2. Rescue loop: Drive Comet V2 to `(-95, 78)` (`~16–18 s`), honk (`H`) or press `E` to board family (`~2.5 s` fade/board), drive to designated evacuation safe-zone (`~18–22 s`), press `E` / cross trigger before `00:00`.
- **Required Knowledge From Prior Loops:** Family house location (unmarked until discovered via park/residential clue or radio note) + safe evacuation shelter location.
- **Reusable Assets:** Existing Residential district (`±104, 52..104`), Comet V2 (passenger seat `Anchor_SeatPassenger` already exists!), existing horn `H` & driving controller, `sedan.glb` stalled outside house.
- **New Assets Required:** 2–3 civilian NPC character rigs/meshes (parent + child) with idle/wave/panic animations, brief dialogue/subtitle cards, passenger seating placement (Comet V2 is a **2-seat coupe**, creating a genuine physical constraint for a 3-person family unless the child sits on lap or you clear their stalled sedan / escort them to a nearby shelter!).
- **Estimated Completion Time:** `40–48 s` (tightly feasible in Comet V2; impossible on foot without car!).
- **Implementation Complexity:** **High** (needs new humanoid NPC models/animations + AI escort or multi-passenger coupe conflict).
- **Performance Impact:** Moderate (`+2–3` skinned meshes ≈ `+15–30k` tris, `+6–12` draw calls).
- **Replay Value:** High emotional contrast (personal rescue vs. planetary defense), directly rewards mastering Comet V2 driving.
- **Potential Conflicts:** Comet V2 physically only has **two seats** (`Anchor_SeatDriver`, `Anchor_SeatPassenger`); fitting a whole family into a two-door sports coupe breaks visual believability unless re-framed as rescuing *one* stranded child/survivor or unlocking a shelter door right next door.

---

### Ending 3: `BENEATH THE CITY` *(Hidden Emergency Shelter / Bunker)*
- **Story:** Hidden beneath the city's civil-defense infrastructure (e.g., an overgrown service hatch behind Central Park's north/east stone boundary or a reinforced vault entrance tucked into the Coastal / Downtown seawall quay at `(78, -144)` or `(-104, -68)`) lies a cold-war **Continuity Vault**. In Loop 1 you find a sealed blast hatch requiring a 4-digit civil-defense override; in another loop you discover the shelter manual / keypad code (`7304`) tucked on a Downtown Emergency Notice Board or Park Maintenance Shed, unlock the blast doors, descend inside as the shockwave hits above, and survive—only to wake up alone beneath a ruined Earth.
- **Starting Location:** Central Park `(0, 6.9)` → Clue at Downtown / Residential / Park Maintenance kiosk → Sealed Bunker Hatch at North-East Quay `(78, -144)` or South-East Seawall `(130, 104)` (reachable by sprint in `25–30 s` or Comet V2 in `18–22 s`!).
- **Required Interactions:**
  1. Discover bunker location (environmental visual landmark: concrete sloped concrete entrance + yellow hazard stripes + red status beacon).
  2. Discover civil-defense override code from a separate landmark (e.g., Downtown City Hall / Park Emergency Kiosk or Waterfront Harbor Master booth — `~12–18 s` away).
  3. Approach bunker hatch (`[E] Unlock blast doors` → `[E] Enter bunker`), triggering a 6-second cinematic: blast doors grind open, Meridian steps down the stairwell, doors slam shut, muffled impact shakes the camera underground, ending screen: **`BENEATH THE CITY` — *"You survived the impact. The world above did not."***
- **Required Knowledge From Prior Loops:** Bunker hatch location + override code (retains across loops automatically in `t60.progress.v1` just like code `4917`, so once learned, the player can drive straight there in `~20 s`!).
- **Reusable Assets:** `Kit.ts` concrete/iron/hazard-stripe/sign/light builders, `Interactions.ts` anchor registry, `Timeline.ts` clue & endings persistence, `Warnings.ts` muffled rumble/impact audio, existing waterfront seawall / park boundary terrain.
- **New Assets Required:** **Zero external GLBs!** One procedural exterior concrete bunker entrance + animated sliding steel blast doors (`~400` tris, `2` meshes) + one small enclosed stairwell alcove (`3 × 4 m`) + one clue kiosk/plaque.
- **Estimated Completion Time:** `24–32 s` on foot, `17–22 s` by Comet V2 (single-loop possible in `~42–48 s` once both sites are known).
- **Implementation Complexity:** **Low** (reuses 100% of Phase 4 `Terminals.ts`, `Interactions.ts`, `Timeline.ts`, and `Aftermath.ts` cinematic patterns; no NPCs, no full underground level required!).
- **Performance Impact:** **Negligible** (`< 600` tris, `2–3` draw calls, `0` new textures).
- **Replay Value:** High — rewards pure city exploration (finding a hidden physical landmark not marked on HUD!), delivers a haunting "pyrrhic survival" ending that contrasts starkly with `Humanity Saved`, and can drop a physical **Meridian keycard/note** inside the vestibule hinting at Ending 5/6!
- **Potential Conflicts:** Minimal — must keep bunker alcove collision outside the player/camera water-boundary guard (`|x| < 148`, `z > -148`).

---

### Ending 4: `THE LAST FLIGHT` *(Emergency Helicopter Escape)*
- **Story:** A government evacuation helicopter is spooling up on the North Waterfront Pier / Harbor Helipad (`(52, -144)` or `(0, -146)`), preparing to lift off for an orbital/high-altitude bunker at `T−10 s`. Reaching it on foot (`29.7 s`) without fuel/clearance fails because the pilot refuses unauthorized passengers or leaves before you clear the security bollard; driving the Comet V2 at high speed (`24.0 s`) with an evacuation pass found at Downtown / Coastal Defense lets you board before `T−10 s` and lift off over the collapsing skyline.
- **Starting Location:** Central Park → Comet V2 `(0, -21.62)` → Harbor Pier Helipad `(52, -144)` (with optional stop at Downtown/Coastal checkpoint).
- **Required Interactions:** Acquire Evacuation Clearance (prior loop) → drive Comet V2 to North Waterfront before `T−10 s` → press `E` at helipad boarding zone → cinematic takeoff banking over the bridge as the shockwave blooms below.
- **Required Knowledge From Prior Loops:** Helicopter departure cutoff (`T−10 s`) + clearance pass location + fastest Comet V2 route north (`24.0 s` measured).
- **Reusable Assets:** North Waterfront promenade (`z = -144`), Bridge Avenue driving corridor, `Comet V2`, `Aftermath.ts` aerial camera & shockwave.
- **New Assets Required:** Original Blender-authored helicopter GLB (`~8–12k` tris, spinning main/tail rotors, navigation lights), helipad decal + beacon, helicopter rotor audio synthesis in `Warnings.ts` / `Ambience.ts`.
- **Estimated Completion Time:** `24–30 s` by Comet V2 (`30–35 s` sprint, cutting it razor-close to `T−10 s`!).
- **Implementation Complexity:** **Medium–High** (requires authoring a hero-quality helicopter GLB matching Comet V2's visual standard so it doesn't look primitive, plus rotor animation and takeoff flight path).
- **Performance Impact:** Low–Moderate (`+8–12k` tris, `+6–10` draw calls, `+1` persistent rotor audio bus).
- **Replay Value:** High spectacle — creates an awesome timed deadline *inside* the 60-second clock (must arrive before `T−10 s`!).
- **Potential Conflicts:** Narrative realism check — an asteroid-extinction shockwave would normally destroy a low-altitude helicopter unless framed as an orbital shuttle / high-altitude escape craft or cliffhanger ending (`"Outrunning the blast — for now"`).

---

### Ending 5: `THE SCIENTIST` *(Identity Reveal at Meridian Sublevel B1)*
- **Story:** Meridian Research's existing exterior ALREADY features a giant yellow-signed steel shutter labeled **`B1 / SUBLEVEL ACCESS`** with an orange glowing badge reader (`Facilities.ts:86-90`, right at `(111.4, -44.2)`!). The player unlocks Meridian's security gate (`gates.get('research')` ALREADY EXISTS in `Facilities.ts:68` and `main.ts:135`!!), scans an employee ID badge discovered in the city (e.g., dropped on a Central Park bench or inside a Residential study mailbox bearing the protagonist's own name — *Dr. Adrian Vale, Lead Temporal Physicist*), opens the `B1` sublevel shutter, and steps into the glowing observation vestibule where logs reveal **the protagonist built the 60-second Chrono-Anchor and triggered it at `T−60` to buy humanity infinite retries**.
- **Starting Location:** Central Park `(0, 6.9)` → Park/Residential personal badge clue → Meridian Research security gate `(104, -36)` → `B1 / SUBLEVEL ACCESS` shutter `(111.4, -44.2)`.
- **Required Interactions:**
  1. Loop A: Notice `B1 / SUBLEVEL ACCESS` & locked gate behind Meridian tracking kiosk (`104, -36`), OR find a dropped Meridian ID badge / notebook at a residential house (`(95, 78)`, `25.3 s` sprint) or park bench.
  2. Loop B: Approach Meridian security gate reader (`[E] Scan Meridian ID` → **`gates.get('research')(false)` unlocks the real Rapier barrier & raises the striped gate arm!!**), walk 12 m to the existing `B1` badge reader (`(107.7, -44.2)`), press `E` to open the shutter & view the Project Chronos terminal.
  3. Trigger dramatic reveal cinematic + ending card **`THE SCIENTIST`** (which also unlocks the **Override Key** needed for Ending 6: `Break the Loop`!).
- **Required Knowledge From Prior Loops:** Personal Meridian ID / clearance (found in Residential district or Park clue) + knowing Meridian's gate unlocks to reach `B1`.
- **Reusable Assets:** **HUGE REUSE!** `Facilities.ts` ALREADY has:
  - `gates.get('research')` toggleable Rapier barrier (`Facilities.ts:68`)!
  - The full Meridian compound courtyard!
  - The `B1 / SUBLEVEL ACCESS` steel shutter (`7.422, 2.566, 6.14`) and orange glowing wall badge reader (`3.664, 1.471, 7.822`) ALREADY modeled!
  - `ARCHITECTURE.md` explicitly reserved *"Keep the volumes under the two secured blocks free for future interiors."*
- **New Assets Required:** Minimal! Gate arm rotation animation (pivot the existing red/white barrier bar), rolling shutter open animation, one compact illuminated `B1` elevator/vestibule alcove (`6 × 6 m` behind the shutter) with a glowing Chronos console screen (`CanvasTexture`), plus 1 physical clue prop (dropped ID badge/case in Residential SE or Park).
- **Estimated Completion Time:** `21–26 s` on foot (`17–21 s` by Comet V2) once badge clue is known; `~46 s` single-loop if grabbing badge + reaching Meridian.
- **Implementation Complexity:** **Low–Medium** (almost all geometry and gate-unlock plumbing ALREADY EXIST in `Facilities.ts` and `Physics.ts`!).
- **Performance Impact:** **Negligible** (`< 1,500` tris, `3–4` draw calls, `1` 512² canvas texture).
- **Replay Value:** **Exceptional** — transforms T−60 from an arcade countdown into a memorable sci-fi mystery (*Outer Wilds* / *Twelve Minutes* payoff!), directly explaining *why* the time loop exists and making the player's own hoodie/backpack identity click!
- **Potential Conflicts:** Must ensure `gates.get('research')(true)` re-locks cleanly on `Explorer.reset()` / rewind / replay (`repairs.mjs` already verified gate lock/unlock toggling!).

---

### Ending 6: `BREAK THE LOOP` *(True Secret Ending — Deactivate the Chrono-Anchor After Saving Earth)*
- **Story:** Even after `Humanity Saved`, a chilling detail emerges from `The Scientist`: the Chrono-Anchor beneath Meridian Research automatically resets time at `00:00` **or** destabilizes reality unless manually shut down after the asteroid is neutralized. To achieve the true ending, the player must combine knowledge from **all prior discoveries in ONE heroic 60-second run**:
  1. Already know Meridian's `4917` launch code (`Humanity Saved`) AND possess the Chrono-Anchor shutdown protocol (`The Scientist`).
  2. Drive the Comet V2 west to **Coastal Defense** (`14.3 s` measured!) and arm/fire the interceptor (in "live-timer" armed mode, or trigger launch + immediately race east to Meridian B1 — wait: currently launching immediately enters `victory` cinematic!).
  3. **Alternative clean non-conflicting flow:** Enter Meridian `B1 / SUBLEVEL ACCESS` first (`~18 s` by car / `21 s` sprint), activate the **Chrono-Anchor Shutdown Sequence** (disables automatic time reversal — HUD changes from `LOOP 04` to `FINAL LOOP · NO REWIND`!), and then race west to **Coastal Defense** (`~22 s` by Comet V2 or `~29 s` sprint = **`40–50 s` total!**) to launch the interceptor with no safety net! Destroying the asteroid with the loop permanently broken triggers the true ending: **`TIMELINE RESTORED (TRUE ENDING)`** — golden sunrise over the intact city, countdown fades away permanently.
- **Starting Location:** Central Park → Meridian B1 `(111.4, -44.2)` → Coastal Defense `(-95, -33.6)`.
- **Required Knowledge From Prior Loops:** Defense code `4917` + Meridian ID (`The Scientist`) + shutdown sequence knowledge.
- **Reusable Assets:** 100% reuse of Ending 1 (`Interceptor`) + Ending 5 (`Meridian B1` gate & console) + `Comet V2` high-speed east-to-west sprint along Park North!
- **New Assets Required:** Shutdown switch state on Meridian `B1` console, `NO REWIND` HUD state, distinct sunrise sky tint & true-ending epilogue text/camera sweep.
- **Estimated Completion Time:** `42–52 s` (Comet V2 makes it exhilarating and comfortable at `~38–44 s`; sprinting takes `~52–54 s`!).
- **Implementation Complexity:** **Low (once Ending 5 exists!)** — purely state-machine + HUD + narrative payoff layered atop Endings 1 and 5!
- **Performance Impact:** **Zero** additional draw calls or meshes beyond Ending 5.
- **Replay Value:** **Maximum** — gives players an unforgettable climax that ties driving, knowledge persistence, the mystery twist, and the orbital defense climax into ONE final high-stakes minute!
- **Potential Conflicts:** Must cleanly handle dying while the loop is "disabled" (e.g., emergency fail-safe boots a distorted static screen `"TIMELINE COLLAPSED — REBOOTING ANCHOR"` and resets to next loop so a player can never permanently brick their save!).

---

## 3. Recommendation: Which TWO Endings Deliver Best Value for Lowest Risk?

| Candidate Ending | Narrative / Replay Impact | Implementation Risk | New 3D Assets Needed | Reuses Existing Code/World | Recommendation |
| --- | :---: | :---: | :---: | :---: | --- |
| **3. Beneath the City (Bunker)** | High (exploration + bleak contrast) | **Very Low** | Procedural hatch + alcove only | `Kit.ts`, `Interactions.ts`, `Timeline.ts` | **RECOMMENDED (#1)** |
| **5. The Scientist (Meridian B1)** | **Very High** (solves central mystery) | **Low** | Shutter anim + small B1 vestibule | **Existing `B1` door, badge reader & `gates.get('research')`!** | **RECOMMENDED (#2)** |
| *6. Break the Loop (Bonus True Ending)* | *Maximum (climax)* | *Very Low once #5 exists* | *None (reuses #1 + #5)* | *100% reuse* | *Stretch goal / Phase 5B* |
| 4. The Last Flight (Helicopter) | High (spectacle) | Medium–High | Full hero helicopter GLB + rotor audio | Waterfront + Comet | Defer to Phase 6 |
| 2. The Last Family (Rescue) | High (emotion) | High | 2–3 animated NPC rigs + 2-seat car conflict | Residential + Comet | Defer to Phase 6 |

### Why **Beneath the City (#3)** + **The Scientist (#5)** Win Decisively:
1. **Zero Risk of Asset Quality Mismatch:** Neither requires authoring humanoid civilian NPCs or a hero helicopter GLB from scratch—every piece uses T−60's already-approved architectural kit (`Kit.ts`), `Facilities.ts`, and `meridian.glb`.
2. **Maximizes Existing Unused World Hooks:** `Facilities.ts` *literally already built* Meridian's locked gate (`gates.get('research')`), courtyard, `B1 / SUBLEVEL ACCESS` sign, rolling shutter, and orange badge reader—and `ARCHITECTURE.md` explicitly left the underground block clear for it!
3. **Three Distinct Emotional & Gameplay Pillars:**
   - **`Humanity Saved` (Heroic Action):** Fast routing + orbital defense interception.
   - **`Beneath the City` (Exploration & Self-Preservation):** Unmarked city secret + grim survival ending.
   - **`The Scientist` (Mystery & Lore):** Cross-district detective chain unlocking Meridian B1 and revealing *why* the time loop exists (and effortlessly laying the foundation for `Break the Loop` as a 4th true ending with near-zero extra art!).

---

## 4. Multi-Loop Knowledge Progression Structure (No Repetitive Fetch Quests)

Instead of collecting 5 identical keycards, every discovery is **pure information or world-state insight** retained in `t60.progress.v1` and summarized in a sleek compact **Loop Notebook (`J` or inside `Tab` pause)** so players NEVER re-run tedious chores:

```mermaid
flowchart LR
    L1["Loop 01: Central Park Spawn"] --> M1["Meridian Kiosk (95, -33.6)<br/>Learns Code 4917 + notices locked B1 gate"]
    L1 --> R1["Residential SE Bench/Porch (95, 78)<br/>Finds Dr. Vale's Meridian ID + Bunker Map Note"]
    L1 --> W1["Downtown Emergency Board (26, -78)<br/>Learns Civil-Defense Bunker Code 7304"]

    M1 --> E1["ENDING 1: HUMANITY SAVED<br/>Coastal Defense (-95, -33.6)<br/>Launch Interceptor"]
    W1 --> B1["Northeast Quay Blast Hatch (78, -144)<br/>Code 7304"]
    R1 --> B1
    B1 --> E3["ENDING 2: BENEATH THE CITY<br/>Survive Underground<br/>(Finds Chronos Schematic Hint)"]

    R1 --> Gate["Unlock Meridian Gate & B1 Shutter<br/>(111.4, -44.2)"]
    Gate --> E5["ENDING 3: THE SCIENTIST<br/>Discover Project Chronos<br/>(Learns Shutdown Sequence)"]

    E1 -.->|"Optional Phase 5B Climax"| E6["TRUE ENDING: BREAK THE LOOP<br/>Shutdown Anchor at B1 -> Launch at Coastal"]
    E5 -.->|"Optional Phase 5B Climax"| E6
```

**Why this avoids fetch quests:**
- **Knowledge stays forever across loops:** Once you learn `4917`, `7304`, or your Meridian ID code, you *never* have to re-visit the clue kiosk—your character simply enters the code automatically on future loops (matching Phase 4's clean auto-apply UX!).
- **Every district matters:** Park & Bridge Ave (central hub + Comet V2), East (`Meridian Research`), West (`Coastal Defense`), South-East (`Residential` personal clue), and North-East (`Waterfront` hidden bunker).
- **Comet V2 becomes essential:** Walking easily completes single-destination endings (`21–30 s`), while multi-stop routes (single-loop `Humanity Saved` or `Break the Loop`) reward mastering the `24 m/s` sports car (`14–24 s` cross-city sprints).
- **Endings Counter on Title & Victory Screen:** Showing `ENDINGS DISCOVERED: 1 / 3` (with locked silhouettes `???` and a subtle hint on the ending screen) creates an instant, unmistakable motivation to click **Play Again**!

