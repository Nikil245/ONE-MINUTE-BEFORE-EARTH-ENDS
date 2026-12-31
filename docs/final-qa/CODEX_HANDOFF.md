# T−60 — Final Codex Handoff & Submission Deployment Checklist

**Date:** 31 December 2026  
**Source QA Branch:** `gemini-final-qa` (base commit `1f9e459`)  
**Release Verdict:** **READY TO SUBMIT** — **0 submission blockers**. All 4 endings verified live in real time, both Chrome 158 and Firefox 162.0.1 pass production preview at ~60 FPS, zero leaks across 10 loops, and `dist/` is clean (`17 MiB`, strictly relative paths, zero reference media).

---

## 1. Optional Pre-Submission Polish Fixes (15-Minute High-ROI Window)

None of the items below block submission. If you have 15–20 minutes before deploying, apply Fixes #1–#3 in order — they are minimal, low-risk, and address every real player-facing Medium/Low UX defect found in Final QA. **Skip #4–#5 until after submission** to avoid unnecessary churn.

### Fix #1 (Highest ROI, ~3 min) — Prevent `1280×720` Settings Modal Vertical Overflow (`FQA-03`)
- **File:** [`src/ui/style.css`](file:///home/nikil/Documents/Projetcs/T-60/src/ui/style.css#L236-L270)
- **Problem:** On `1280×720` screens, `dialog` clamps to `676.8 px` (`max-height: 94vh`) while the Settings form is `743–748 px` tall, pushing `button.done` below the fold in both Chrome and Firefox.
- **Minimal Change:** Add a compact-height media query at the end of `src/ui/style.css`:
  ```css
  @media (max-height: 780px) {
    dialog {
      padding: 18px 26px;
    }
    dialog label {
      padding: 8px 0;
    }
    dialog h3 {
      margin-top: 14px;
    }
    dialog .done {
      margin-top: 14px;
    }
  }
  ```
- **Verify:** Re-run `node tests/final-qa/cross-browser-prod.mjs` -> confirm `doneOverflowsDialog: false` and `doneClickStatus: "ok"` in both Chrome and Firefox.

### Fix #2 (~5 min) — Eliminate Real-Player Comet Prompt Dead Zones & Preserve Vehicle Accumulator (`FQA-01`, `FQA-02`)
- **File:** [`src/vehicle/Vehicle.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L38-L42) and [`src/vehicle/Vehicle.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/vehicle/Vehicle.ts#L130-L135)
- **Problem A (`FQA-02`):** Standing grounded on asphalt at the rear-left quarter panel (`local = [2.152, 0.022, 0.980]`, `dist = 2.10 m <= 2.6 m`, `clearPath = true`) fails `local.z * side > 1` -> hides `[E] Enter Vehicle`. Also, once `exit()` falls back to passenger side (`this.side = -1`), walking up to a clear driver door shows no prompt and no message.
- **Minimal Change A (`Vehicle.ts:38-42`):**
  - Relax `local.z * side > 1` to `local.z * side > 0.72` and `Math.abs(local.y) < 0.3` to `Math.abs(local.y) < 0.55`.
  - Allow entering from `side === 1` whenever `this.space(1, true) || this.space(1, false)` is clear (keeping `this.side === -1` as an additional valid side rather than permanently locking out the driver door!). *Double-check `tests/gemini-vehicle-qa/gameplay.mjs` (`EXT-02/03/04/09`) after changing `available()`, as `EXT-09` specifically tests returning through the passenger door when the driver side is blocked.*
- **Problem B (`FQA-01`):** `Vehicle.ts:132` executes `this.elapsed = 0` when finishing `entering` (`1.95 s`), discarding sub-frame overshoot and amplifying `0/2`-step steering phase beats on non-60 Hz / variable `rAF`.
- **Minimal Change B (`Vehicle.ts:132`):**
  - Replace `this.elapsed = 0` with `this.elapsed = entering ? Math.max(0, this.elapsed - duration) : 0` (clamped `< controls.step` or let the `while` loop consume it on the next frame).
- **Verify:** Re-run `node tests/gemini-vehicle-qa/run-all.mjs` (`56/56`), `node tests/phase-5/gameplay.mjs`, and `node tests/final-qa/repro-comet-prompts.mjs`.

### Fix #3 (~3 min) — Hide Orphaned Pedestrian Shadow Under Comet (`FQA-04`)
- **File:** [`src/life/Traffic.ts`](file:///home/nikil/Documents/Projetcs/T-60/src/life/Traffic.ts#L106-L112)
- **Problem:** When the Comet overlaps a pedestrian, `Crowd.ts:152-156` hides the mesh, but `Traffic.ts:106-112` keeps drawing the pedestrian's two ground shadow quads.
- **Minimal Change:** Inside the `for (let i = 0; i < sim.count; i++)` loop in `Traffic.ts:106-112`, skip `this.shade(...)` when the pedestrian is inside the Comet OBB (same 4-line check as `Crowd.ts:152-156`):
  ```ts
  const car = comet.root
  const cx = p.x - car.position.x, cz = p.z - car.position.z
  const c = Math.cos(car.rotation.y), s = Math.sin(car.rotation.y)
  if (Math.abs(c * cx - s * cz) < 2.59 && Math.abs(s * cx + c * cz) < 1.31) continue
  ```
- **Verify:** Re-run `SKIP_ENDINGS=1 node tests/final-qa/verify-endings-and-life.mjs` -> confirm `pedShadowOrphaned: false`, plus `node tests/phase-6/city-life.mjs`.

### Post-Submission Backlog (Do NOT Touch Before Deadline)
- **#4 (`FQA-06`):** Replace the three `Lab.ts` full-res screenshot imports (`1.39 MB`) with dedicated `512×288` prints (~100 KB total).
- **#5 (`FQA-05`):** Optional shadow-anchor snap tuning (`17 m -> 22 m` in `Renderer.ts:138`) to reduce rare `49.9 ms` traversal frame spikes.
- **#6 (Bundle hygiene):** `gsap` (`70.47 kB` chunk) is only used for `power1.inOut` in `Explorer.ts:26` — could be replaced with a 1-line cosine ease post-competition.

---

## 2. Competition Submission & Static Deployment Checklist

### Phase A — Pre-Deploy Local Verification Gate (Run After Any Final Edit)

- [ ] **Git hygiene:** Confirm branch, zero unintended files, zero `.env` / secrets, and zero changes to approved Phase 1 (`docs/screenshots/*.jpg`) or Phase 2 (`docs/screenshots/phase-2/*.jpg`) galleries.
- [ ] **Clean build:** Run `npm run typecheck && npm run build` -> verify `0` TypeScript errors and `dist/` size `~17 MiB`.
- [ ] **Zero reference leakage:** Verify `dist/` contains **no** `references/`, `docs/`, `tests/`, or `art/` files.
- [ ] **Core smoke gates (against running `vite` 5173 + `vite preview` 4173):**
  - [ ] `T60_STILLS=/tmp/t60-smoke npm run test:browser` -> PASS (`0` errors)
  - [ ] `PREVIEW=1 T60_URL=http://127.0.0.1:4173/ T60_STILLS=/tmp/t60-smoke-prev npm run test:browser` -> PASS
  - [ ] `node tests/phase-5/gameplay.mjs` -> PASS (all 4 endings + Comet)
  - [ ] `node tests/phase-6/city-life.mjs` -> PASS
  - [ ] `node tests/phase-5/preview.mjs` (Chrome) & `FIREFOX=1 node tests/phase-5/preview.mjs` (Firefox) -> PASS
  - [ ] `node tests/final-qa/cross-browser-prod.mjs` -> PASS (Chrome + Firefox, all 4 license HTTP 200, `window.review === undefined`)

### Phase B — Recommended Static Hosting Configuration

T−60 is a **pure static ES2022 Vite SPA** (`base: './'`, inline Rapier WASM, self-hosted fonts, zero backend APIs, zero runtime environment variables).

| Setting | Vercel | Netlify | Render Static Site / Cloudflare Pages |
| --- | --- | --- | --- |
| **Root Directory** | Repository root (or `T-60/` if monorepo) | Same | Same |
| **Install Command** | `npm ci` | `npm ci` | `npm ci` |
| **Build Command** | `npm run build` | `npm run build` | `npm run build` |
| **Publish / Output Dir** | `dist` | `dist` | `dist` |
| **Node Version** | `20.x` | `20.x` | `20.x` |
| **Required Env Vars** | **None** | **None** | **None** |
| **Custom Headers (Recommended)** | Cache-Control: `public, max-age=31536000, immutable` on `/assets/*`; default revalidate on `/index.html` | Same | Same |
| **COOP / COEP Headers** | **Not required** (inline single-threaded Rapier WASM) | **Not required** | **Not required** |

### Phase C — Live Deployed URL Verification (5-Minute Manual Smoke Check)

Once deployed to the public HTTPS URL, verify directly in a **fresh incognito desktop window** (Chrome + Firefox):

- [ ] **Page load & assets:** Open DevTools Network tab -> verify `200 OK` for all assets (`meridian.glb`, `comet.glb`, `sedan.glb`, 8 textures, 3 fonts, JS/CSS chunks), zero `404`s, zero external/CDN requests, zero Console errors.
- [ ] **Debug isolation:** In DevTools Console run `typeof window.review` -> must return `"undefined"`; press `F2` and `F3` in-game -> must do nothing.
- [ ] **Audio autoplay:** Click `Enter City` -> confirm ambient park spray/surf, footsteps, Comet engine/horn, sirens, and asteroid audio play smoothly, and mute toggle (`Settings` / Title `Sound off`) silences all buses.
- [ ] **Controls & Comet:** Walk, sprint, jump, orbit camera (`Pointer Lock`), open Journal (`J`), open Settings (`Tab`, test `Done` / `Escape`), press `E` beside Comet driver door, drive along Park North, brake (`S`/`Space`), press `E` to exit cleanly.
- [ ] **Time loop & persistence:** Let Loop 1 impact & rewind (or complete `Humanity Saved`), reload the browser tab, and confirm `Journal` retains discovered clues/endings.
- [ ] **License URLs:** Spot-check `<deploy-url>/licenses/three.txt`, `Apache-2.0.txt`, `BarlowCondensed.txt`, `Manrope.txt` return HTTP `200`.
- [ ] **Submission copy:** Mention desktop keyboard + mouse + WebGL2 hardware acceleration requirement clearly in the submission description; do **not** publish the `references/` video clip.

