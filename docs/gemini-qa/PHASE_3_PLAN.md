# T−60 Phase 3 Technical Implementation Plan — General Interaction System

**Status:** Architecture & Design Plan (DO NOT implement until approved; Phase 2 production code untouched)  
**Design Goal:** Add a lightweight, extensible, zero-bloat interaction framework that matches T−60's strict TypeScript architecture, supports the red Comet coupe as the first live interaction target, and scales seamlessly to doors, notes, NPCs, terminals, bunkers, vehicles (Phase 4), and time-loop resets (Phase 6) without rewriting core code.

---

## 1. Architectural Principles (Avoid Overengineering)

- **Registry + Pure Spatial Query (no heavy ECS):** Keep a flat `Map<string, Interactable>` registry. Even with 50–100 city-wide interactables, a squared-distance + dot-product pass takes `< 0.02 ms/frame` with zero allocations (reusing scratch `THREE.Vector3` instances, matching `Explorer.ts`).
- **Single Active Focus with Hysteresis:** Resolve at most one winning `Interactable` per frame (`focused`), with a slight exit radius margin (`+0.25 m`) and stickiness bonus (`+0.15` score) to prevent prompt flicker when standing between two nearby objects.
- **Data-Driven Prompts, Decoupled Execution:** Each interactable supplies its prompt label/verb dynamically (`getPrompt(ctx)`) so future loop knowledge (e.g., `[E] Locked — Badge Required` → `[E] Enter Code 4917`) and dynamic states (`Open Door` / `Close Door`) work without touching `InteractionSystem`.
- **Clean Ownership Boundaries:**
  - `InteractionSystem` owns target registry, spatial/facing/LOS candidate selection, prompt state, duplicate/cooldown guards, cancellation, and time-loop reset.
  - `Explorer` owns input mode (`title | intro | walk | free | interacting`), camera/movement locking, and emits the single `KeyE` press (only when `mode === 'walk' && !locked`).
  - `Physics` provides one line-of-sight raycast helper (`castRay`) excluding the player capsule and (optionally) the target's own collider.
  - `Prompt` (`src/ui/Prompt.ts`) manages the bottom-right contextual HUD pill (`[E] Enter Vehicle`), matching the reference video (`00:13–00:14`) and existing `#hint` / `#skip` CSS language.

---

## 2. Exact File Impact Map

### Proposed New Files

| File | Responsibility |
| --- | --- |
| `src/interaction/Interactable.ts` | Core TypeScript interfaces (`Interactable`, `InteractionContext`, `InteractionResult`, `PromptState`, `InteractionKind`) and default scoring constants. |
| `src/interaction/InteractionSystem.ts` | Registry (`register`, `unregister`, `clear`), per-frame candidate resolution (`update`), trigger/cancel lifecycle (`trigger`, `cancel`), mode/lock gating, and deterministic `reset()` for `R` and Phase 6 time reversal. |
| `src/ui/Prompt.ts` | Thin DOM controller binding `#interact` prompt element (key badge + action verb + optional subtle status feedback, e.g. `"Locked"` or Phase 3 stub feedback `"Vehicle driving coming in Phase 4"` / inspection view). |

### Existing Files Requiring Modification

| Existing File | Exact Minimal Changes Required |
| --- | --- |
| `src/core/Physics.ts` | 1. Add lightweight `castRay(origin, dir, maxDist, excludeCollider?)` helper using `this.world.castRay(...)` for obstruction detection.<br>2. Return the created `RAPIER.Collider` handle from `box()` / `cylinder()` so interactable props (starting with the Comet coupe) can pass their own collider handle for self-exclusion during LOS checks.<br>3. *(Recommended prerequisite)* Fix `BUG-001`–`BUG-004` & `BUG-006` (return `fell: boolean` from `step()`, disable mid-air autostep or add Rapier `CollisionGroups` bitmasks separating `WORLD`, `PLAYER_ONLY_BARRIER`, `INTERACT_PROP`, and `PLAYER`). |
| `src/world/Kit.ts` | Update `obstacle()` and `car()` to return the collider handle (or accept an optional `onCollider?: (c: RAPIER.Collider) => void` / `register?: boolean` option) so `Roads.ts` can retrieve the Comet coupe's collider handle without breaking other call sites. *(See Section 10 note on Phase 4 standalone Comet refactor.)* |
| `src/world/Roads.ts` | Return a small `landmarks` metadata object (or pass an `InteractionSystem` / callback) exposing the red Comet coupe's world transform `(0, 0, -21.62)`, `yaw: 0.025`, and collider handle so `main.ts` registers the first live interactable cleanly. |
| `src/core/Explorer.ts` | 1. Gate `KeyE` cleanly: when `mode === 'walk' && !locked`, forward non-repeat `KeyE` down to an `onInteract?: () => void` callback (keep `KeyE` as Ascend strictly inside `mode === 'free'`).<br>2. Add `cancel` support (`Escape` or movement input if an interactable permits movement-cancel).<br>3. Add optional `suspendLocomotion(active: boolean)` or `'interact'` sub-lock so animated/cinematic interactions freeze player WASD/Jump cleanly while optionally keeping or overriding camera.<br>4. Call `onReset?.()` inside `reset()` so `R` and future loop rewind deterministically reset active interactions. |
| `src/main.ts` | Instantiate `InteractionSystem` and `Prompt`, register the Comet coupe driver-door interactable (and optional sample Phase 3 inspection/gate targets if desired), wire `control.onInteract`, update `interactions.update(dt)` inside `render(dt)`, hide prompt on `modal.open` or `mode !== 'walk'`, expose `interactions` on dev-only `window.review`, and dispose cleanly in `dispose()`. |
| `index.html` | Add `<div id="interact" hidden><kbd>E</kbd><span></span></div>` alongside `#skip` and `#hint`, and add `Interact · E` to the Settings `<dl>` control legend. |
| `src/ui/style.css` | Style `#interact` at bottom-right (above `#hint`, matching the dark translucent gold-accent aesthetic of `#skip`/`#hint` and reference frame `00:13–00:14`), with smooth opacity/transform enter-exit transition and an optional muted/locked state style. |

---

## 3. Core TypeScript Interfaces (`src/interaction/Interactable.ts`)

```ts
import type * as T from 'three'
import type RAPIER from '@dimforge/rapier3d-compat'
import type { Explorer } from '../core/Explorer'
import type { Physics } from '../core/Physics'
import type { Character } from '../player/Character'

export type InteractionKind =
  | 'vehicle'
  | 'door'
  | 'note'
  | 'npc'
  | 'terminal'
  | 'bunker'
  | 'inspect'
  | 'launch'

export interface InteractionContext {
  playerFeet: Readonly<T.Vector3>
  cameraPos: Readonly<T.Vector3>
  cameraForward: Readonly<T.Vector3>
  explorer: Explorer
  physics: Physics
  hero: Character
}

export interface Interactable {
  /** Stable unique ID (used for deduplication, tests, and Phase 6 loop state). */
  readonly id: string
  readonly kind: InteractionKind
  /** World-space anchor point (e.g., Comet driver's door handle). */
  readonly anchor: T.Vector3
  /** Optional outward approach normal on XZ plane (e.g., driver side faces +Z). */
  readonly approachNormal?: T.Vector3
  /** Minimum dot(toPlayerXZ, approachNormal) if approachNormal is set (default 0.15). */
  readonly minApproachDot?: number
  /** Max horizontal distance (metres) to acquire focus (default 2.6 m). */
  readonly radius: number
  /** Higher priority wins ties between overlapping interactables (default 0). */
  readonly priority?: number
  /** Optional Rapier collider excluded from line-of-sight obstruction checks. */
  readonly ownCollider?: RAPIER.Collider
  /** Whether an unobstructed ray from camera/chest to anchor is required (default true). */
  readonly requireLineOfSight?: boolean
  /** Lock player movement while interaction executes (default false for instant actions). */
  readonly lockMovement?: boolean
  /** Allow cancellation via Escape or movement keys while active (default true). */
  readonly cancellable?: boolean
  /** Minimum seconds before this interactable can be triggered again (default 0.35 s). */
  readonly cooldown?: number
  /** Dynamic availability predicate (e.g., hidden once already seated or unlocked). */
  enabled?: (ctx: InteractionContext) => boolean
  /** Context-sensitive prompt label (e.g., "Enter Vehicle", "Read Note"). */
  label: string | ((ctx: InteractionContext) => string)
  /**
   * Execute interaction. May be synchronous (instant action) or return an
   * AbortSignal-aware Promise for timed/animated interactions (door, terminal, car entry).
   */
  execute: (ctx: InteractionContext, signal: AbortSignal) => void | Promise<void>
  /** Optional reset hook invoked on R reset and Phase 6 time-loop reversal. */
  onReset?: () => void
}

export interface PromptState {
  visible: boolean
  id: string | null
  key: string
  label: string
  busy: boolean
}
```

---

## 4. Candidate Selection, Obstruction & Scoring Algorithm

Executed once per frame inside `InteractionSystem.update(dt)` when `explorer.mode === 'walk' && !explorer.locked && !modalOpen && !this.active`:

1. **Eligibility Filter:**
   - Skip if `item.enabled && !item.enabled(ctx)`.
   - Skip if `this.cooldowns.get(item.id) > 0`.
   - Compute horizontal distance `d = hypot(anchor.x - feet.x, anchor.z - feet.z)` and vertical delta `|anchor.y - (feet.y + 1.0)|`.
   - Apply **hysteresis**: allow `maxR = (item.id === this.focusedId) ? item.radius + 0.25 : item.radius`. Reject if `d > maxR` or `|dy| > 2.0`.
   - If `item.approachNormal` is defined: reject if `dot(normalize(feetXZ - anchorXZ), approachNormal) < (item.minApproachDot ?? 0.15)`.
2. **Camera-Facing & Proximity Scoring:**
   - Compute `toAnchor = normalize(anchor - cameraPos)`.
   - Compute `facing = dot(cameraForward, toAnchor)`.
   - Reject objects far behind the camera (`facing < 0.25`, ~75° half-cone) UNLESS the player is almost touching them (`d < 1.1 m` AND `facing > -0.1`, so standing right beside the car door still shows `[E] Enter Vehicle` even when looking slightly off-axis).
   - Score formula (simple, monotonic, predictable):
     ```ts
     const proxScore = 1 - Math.min(1, d / item.radius)        // [0..1]
     const viewScore = Math.max(0, (facing - 0.2) / 0.8)       // [0..1]
     const priorityBonus = (item.priority ?? 0) * 0.25
     const stickyBonus = item.id === this.focusedId ? 0.15 : 0
     const score = proxScore * 0.55 + viewScore * 0.45 + priorityBonus + stickyBonus
     ```
3. **Obstruction Detection (Rapier Raycast — Only on Top Candidates):**
   - Sort eligible candidates by `score` descending (typically 0–3 items in radius).
   - For the highest-scoring candidate with `requireLineOfSight !== false`:
     - Cast a Rapier ray from **player chest/head** `(feet.x, feet.y + 1.35, feet.z)` toward `anchor` (distance `L - 0.08 m`), excluding `physics.capsule` and `item.ownCollider`.
     - If no solid obstacle hits before the target, accept this candidate and stop! Otherwise try the next candidate.
   - *Why chest-to-anchor instead of camera-to-anchor?* Third-person cameras sit 3.73 m behind the player and can be temporarily occluded by a tree trunk or streetlamp behind the player while the player stands directly in front of a door/car. Casting from player chest (`y + 1.35 m`) accurately verifies that **no wall, fence, or closed barrier** sits between the protagonist and the target!

---

## 5. First Concrete Target — Red Comet Coupe Driver's Door

Exact verified coordinates from `src/world/Roads.ts:148` and `scripts/vehicles.mjs`:

- **Vehicle world center:** `(0, 0, -21.62)`, `yaw = 0.025 rad` (nose `-X` points west, tail `+X` points east).
- **Driver's door local frame:** Door span `X ∈ [-0.873, +0.608]`, chrome handle at `(0.535, 0.64, +0.945)`, outward left-side normal `(0, 0, +1)` — **facing south directly toward Central Park!**
- **Exact world anchor:**
  - `anchor`: `new THREE.Vector3(0.024, 0.85, -20.64)` (driver door center, mid-height)
  - `approachNormal`: `new THREE.Vector3(Math.sin(0.025), 0, Math.cos(0.025))` ≈ `(0.025, 0, 0.9997)` (southward)
  - `minApproachDot`: `0.2` (triggers cleanly from the driver side facing Central Park; does not trigger from the north/passenger side or behind the tail)
  - `radius`: `2.6` m (exit hysteresis `2.85` m) — appears as the player approaches off the north park curb (`Z ≈ -18.1`), stays steady right beside the door (`Z = -20.28`, `d ≈ 0.36 m`), and disappears cleanly when walking away or circling to the passenger side.
  - `ownCollider`: the Comet's Rapier cuboid collider returned from `Kit.car()`
  - `priority`: `10`
  - `label`: `'Enter Vehicle'` → renders `[E] Enter Vehicle` in bottom-right HUD.
- **Phase 3 Behaviour on Press `[E]`:**
  - Plays a clean, non-destructive Phase 3 interaction transition (e.g., turns protagonist smoothly to face the driver door, briefly locks duplicate triggers via `0.5 s` debounce, triggers an audio click/latch cue via `Ambience`, and dispatches a structured `vehicle:enter-requested` callback/event — displaying a crisp minimal status notice or camera focus preview until Phase 4 connects the driveable vehicle controller!).
  - Importantly, **do NOT build fake/throwaway driving physics in Phase 3** — keep the Phase 3 → Phase 4 seam clean via a single `execute()` handler!

---

## 6. State Transition Rules

```mermaid
stateDiagram-v2
    [*] --> Disabled: title / intro / free / modal.open
    Disabled --> Scanning: mode == 'walk' && !locked && !modal.open
    Scanning --> Focused: best candidate found (dist + facing + LOS)
    Focused --> Scanning: player moves out of hysteresis / occluded / disabled
    Focused --> Active: KeyE pressed (no cooldown, grounded check if needed)
    Active --> Cooldown: execute() resolves
    Active --> Cooldown: cancel() called (Escape / R / mode change / loop rewind)
    Cooldown --> Scanning: cooldown elapsed (e.g. 0.35s)
    Focused --> Disabled: F2 / Tab / R / intro / loop rewind
    Active --> Disabled: F2 / Tab / R / loop rewind (aborts AbortController)
```

### Key Guardrails
- **Duplicate Prevention:** While `state === 'Active'`, subsequent `KeyE` presses are ignored (`if (this.active) return`). On completion, a per-interactable cooldown (`default 0.35 s`) prevents double-firing on key bounce or repeated taps.
- **Cancellation:** Every active interaction owns an `AbortController`. Calling `cancel()` aborts the signal, clears `explorer.locked`/locomotion freeze, and restores `Scanning` cleanly. Pressing `Escape` cancels cancellable interactions (before/instead of other side effects); pressing `R` or entering `F2`/Settings/Time Reversal forcefully cancels even non-cancellable interactions.
- **Cinematic & Modal Locking:** Whenever `explorer.mode !== 'walk'` (`title`, `intro`, `free`), `explorer.locked === true`, or `modal.open === true`:
  - `Prompt` immediately hides.
  - `KeyE` is never routed to `InteractionSystem` (`F2` free cam retains `KeyE` for Ascend without conflict!).
- **Time-Loop Reversal & `R` Reset Semantics:**
  - `InteractionSystem.reset()` calls `cancel(true)`, clears all cooldown timers, clears `focusedId`, hides `#interact`, and invokes `item.onReset?.()` on every registered interactable (e.g., closing opened doors/shutters and resetting one-shot physical triggers in the world while **leaving persistent knowledge untouched** in the separate Phase 6 discovery store!).

---

## 7. Integration with Camera, Animation & Audio

- **Camera:** Default instant interactions (reading a short note, toggling a switch) keep the existing follow camera untouched. Optional future camera-focus interactions (e.g., terminal close-up or vehicle entry) can set an optional override target/pose on `Explorer` and smoothly release back to the damped 3.73 m follow boom upon completion/cancellation.
- **Animation:** Keep Phase 2's 10-state mixer intact. For Phase 3, `Explorer` can optionally orient `heading` toward `interactable.anchor` during `execute()` (using the existing `12 rad/s` turn clamp) without requiring immediate GLB re-export. Dedicated `INTERACT` / `ENTER_CAR` clips can plug into `Animation.ts` in Phase 4 without changing `InteractionSystem`.
- **Audio:** Reuse `Ambience` (already gated by `prefs.sound`) by adding a lightweight synthesized UI/latch click cue (`cue('interact', 0)`) using the existing Web Audio `AudioContext` — zero external audio files.

---

## 8. Edge Cases & Mitigations

| Edge Case | Mitigation |
| --- | --- |
| **`KeyE` conflict with `F2` Free Camera Ascend** | Strictly gate interaction trigger on `explorer.mode === 'walk' && !explorer.locked`. In `free` mode, `KeyE` ascends and `#interact` is forced hidden. |
| **Opening Settings (`Tab`) mid-interaction** | `settings()` calls `interactions.cancel()` (or pauses timed interactions) and hides `#interact`; `modal.open` suppresses scanning until closed. |
| **Pressing `E` while airborne or falling** | Gate ground-based interactions (`vehicle`, `door`, `terminal`, `bunker`) on `physics.grounded === true` (configurable `requireGrounded ?? true`) so players cannot enter a car mid-jump. |
| **Two interactables overlapping (e.g., Note on bench beside Car)** | `priority` + proximity/facing score + `0.15` hysteresis stickiness ensures deterministic single prompt without flickering; looking directly at either selects it cleanly. |
| **Player standing behind a closed fence / wall within 2.6 m of a terminal** | Rapier chest-to-anchor LOS raycast hits the fence/wall collider and suppresses the prompt (critical at Meridian Research's `B1` badge reader!). |
| **Window blur / tab switch mid-interaction** | `blur` and `visibilitychange` clear held keys (`explorer.clear()`) and cancel cancellable interactions cleanly. |
| **Reset (`R`) or future Time Reversal mid-async `execute()`** | `AbortController.abort()` signals pending async steps to exit without mutating post-reset state; `finally` block ensures locks never leak. |

---

## 9. Phase 3 Acceptance Tests (For `tests/gemini-qa/` Expansion After Implementation)

1. **Prompt Appearance & Distance Hysteresis:** Move player to `(0, -16)` -> `#interact` hidden; move to `(0, -19.5)` facing north toward Comet -> `#interact` visible with `[E] Enter Vehicle`; step back past `2.9 m` -> `#interact` hides cleanly without flicker.
2. **Side / Facing Gating:** Move to north (passenger) side of Comet `(0, -23.5)` -> driver-door prompt does NOT appear; look 180° away at `2.3 m` -> prompt hides.
3. **Obstruction Detection:** Place player behind a solid obstacle within radius of an interactable -> Rapier raycast blocks prompt.
4. **Trigger, Debounce & Cancellation:** Press `E` at Comet -> `execute()` fires exactly once; rapid 5× `E` taps within `200 ms` do not duplicate trigger; pressing `R` or `Tab` mid-interaction cleanly cancels and unlocks movement.
5. **Mode Gating (`title`, `intro`, `free`, `Tab` Settings):** Verify prompt is hidden and `KeyE` never triggers interaction during title, intro, Settings modal, or `F2` free camera (where `KeyE` still ascends).
6. **Zero Regression & Zero Leaks:** Re-run `npm run build`, `npm run test:browser`, `npm run test:player`, and `tests/gemini-qa/run-all.mjs` (confirming `0` console errors, `0` resource growth after 30 resets, and `60 FPS` on High).

---

## 10. Performance & Phase 4 Forward-Compatibility Notes

- **CPU/GPU Budget:**
  - `InteractionSystem.update()` scans only registered interactables (expected `< 50` in full game) using preallocated scratch vectors (`0` heap allocations per frame) and performs at most 1 Rapier raycast when an interactable is in range: estimated cost **`< 0.04 ms/frame`**.
  - DOM updates in `Prompt.ts` dirty-check `(visible, label, busy)` and touch the DOM **only when state changes** (zero layout thrash per frame).
  - Zero extra WebGL draw calls or textures.
- **Critical Phase 4 Prep Note (`Kit.car()` Instancing):**
  - Currently, `Kit.car(0, -21.62, 0.025, 0xf32212, true)` bakes the red Comet coupe's meshes into static `THREE.InstancedMesh` batches during `k.seal()` and creates an anonymous static Rapier cuboid.
  - In **Phase 3**, the Comet can remain static as long as `Kit.car()` returns its collider handle for LOS exclusion.
  - For **Phase 4** (actually opening the door and driving the Comet), the hero Comet should be instantiated as a **standalone `THREE.Group`** (cloned from `assets.cars.comet`) backed by a kinematic/dynamic Rapier body rather than batched in `Kit.seal()`, while all background parked sedans remain instanced. Keeping `Interactable.anchor` as a live `THREE.Vector3` (updated from the vehicle's world matrix) means `InteractionSystem` requires **zero changes** when the Comet becomes movable in Phase 4!

