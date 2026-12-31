# T−60 — Final Performance, Stability & Static Hosting Audit

**Date:** 31 December 2026  
**Branch:** `gemini-final-qa` (commit `1f9e459`)  
**Hardware:** Linux Zorin OS, NVIDIA GeForce RTX 3050 4 GB Laptop GPU, `1440×900` (benchmarks) & `1280×720` (cross-browser preview), Chrome `158.0.8127.36` (ANGLE OpenGL 4.5), Firefox `162.0.1` (hardware WebGL2)

---

## 1. RTX 3050 Hardware Performance & Phase 6 Frame-Pacing Analysis

### 1.1 Independent Live `rAF` Benchmarks (`tests/final-qa/verify-endings-and-life.mjs`, `1440×900`)

| Scene / Mode | Preset | Frames | Avg FPS | Avg ms | p50 ms | p95 ms | p99 ms | Max ms | >20 ms | >33 ms | Avg Calls | Avg Tris |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Central Park (Dev, idle) | High | 240 | **60.00** | 16.67 | 16.7 | 16.7 | 16.8 | **16.8** | 0 | 0 | 309 | 1,697,312 |
| Central Park (Dev, idle) | Medium | 180 | **60.00** | 16.67 | 16.7 | 16.8 | 16.8 | **16.8** | 0 | 0 | 299 | 1,619,919 |
| Central Park (Dev, idle) | Low | 180 | **60.00** | 16.67 | 16.7 | 16.8 | 16.8 | **16.8** | 0 | 0 | 283 | 1,611,373 |
| Downtown Traffic+Crowd (Dev, sprint) | High | 240 | **59.51** | 16.81 | 16.7 | 16.8 | 16.8 | **49.9** | 1 | 1 | 216 | 1,186,304 |
| Production Preview Central Park (`4173`) | High | 300 | **60.00** | 16.67 | 16.7 | 16.8 | 16.8 | **16.8** | 0 | 0 | — | — |

### 1.2 Ten-Scene Story Profiler (`tests/phase-5/profile.mjs`, High, `1440×900`)

Every single one of the 10 story/ending scenes (`2,230` total frames) held **60.0 FPS** with **`16.7–16.8 ms` p95** and **`16.8 ms` max** (zero dropped frames across all 10 scenes; draw calls `101–411`).

### 1.3 Cross-Browser Production Preview (`tests/final-qa/cross-browser-prod.mjs`, `1280×720`, Medium)

| Browser | Version | Cold Load | Avg FPS (60 f) | p95 ms | Max ms | >33 ms | Renderer |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Chrome** | `158.0.8127.36` | `2,206 ms` | **60.00** | `16.80` | `16.80` | `0` | NVIDIA GeForce RTX 3050 4GB (ANGLE GL 4.5) |
| **Firefox** | `162.0.1` | `2,257 ms` | **59.95** | `17.22` | `17.28` | `0` | Hardware WebGL2 (`GTX 980` anti-fingerprint alias) |

### 1.4 Root Cause of Intermittent Phase 6 `33–50 ms` Spikes

- Under steady idle/story views, the RTX 3050 executes the entire Phase 6 scene (40 skinned instanced pedestrians + 18 moving traffic sedans + city + bloom + contact shadows) well within the `16.67 ms` frame budget.
- During active street traversal (Downtown sprint), we captured the exact **`49.9 ms`** (`3 × 16.67 ms` vsync miss) single-frame spike alongside `geoCount` increasing `200 -> 225` and `texCount` `60 -> 62`. This aligns directly with crossing a **`17 m` static shadow-map anchor boundary** ([`src/core/Renderer.ts:138`](file:///home/nikil/Documents/Projetcs/T-60/src/core/Renderer.ts#L138)), which triggers a full `4096×4096` PCFSoft city shadow-map re-render on the same frame as LOD geometry activation.
- In `Prod Trial #1` of `repro-comet-prompts.mjs`, a single `50.0 ms` spike occurred across `~3,600` frames (`99.97%` of frames at `16.7 ms`). This is **not a submission blocker** — `p95` and `p99` remain locked at `16.8 ms`.

---

## 2. Memory, Physics & WebGL Resource Stability (10 Full Loops)

Measured across 10 consecutive full 60-second loops including asteroid impact, building collapse, and time reversal (Loops `2 -> 12` in `verify-endings-and-life.mjs`):

| Metric | Loop 2 Start | Loop 12 End | Delta | Verdict |
| --- | ---: | ---: | ---: | --- |
| Three.js Geometries | `201` | `201` | **`0`** | **PASS** |
| Three.js Textures | `60` | `60` | **`0`** | **PASS** |
| WebGL Shader Programs | `76` | `76` | **`0`** | **PASS** |
| Rapier Rigid Bodies | `2` | `2` | **`0`** | **PASS** |
| Rapier Colliders | `1,106` | `1,106` | **`0`** | **PASS** |
| JS Heap (`usedJSHeapSize`) | `104.52 MB` | `102.40 MB` | **`-2.12 MB`** | **PASS** |
| Pedestrian / Traffic Rewind Restoration Drift | — | `0.0000 m / 0.0000 m` | **`0.0000 m`** | **PASS** |

Additional existing stability proofs re-verified in this session:
- `gemini-qa E3` (30 resets `R`) & `E4` (30 preset switches): **PASS** (`0` resource growth).
- `phase-5/regression.mjs` (20 Meridian B1 lab + reset cycles): **PASS** (`2` bodies, `!interactions.busy`).
- `phase-4/gameplay.mjs` (post-warmup interruption cycles): **PASS** (`2, 1106, 245, 63, 82` unchanged; all audio gains `< 0.001` at rest).

---

## 3. Production Bundle (`dist/`) & Static Hosting Audit

### 3.1 Bundle Size Breakdown (`17 MiB` Total)

| Directory / File | Uncompressed Size | Gzipped (JS/CSS/HTML) | Notes |
| --- | ---: | ---: | --- |
| `dist/index.html` | `7.87 kB` | `2.81 kB` | Inline SVG favicon & wordmark; strictly relative `./assets/...` paths |
| `dist/assets/index-*.css` | `11.10 kB` | `3.66 kB` | Local styles + `@fontsource` declarations |
| `dist/assets/index-*.js` | `254.59 kB` | `92.28 kB` | Game runtime (dev `window.review` & `F2`/`F3` dead-code-eliminated) |
| `dist/assets/three-*.js` | `584.26 kB` | `149.67 kB` | Three.js `0.180.0` + postprocessing + addons |
| `dist/assets/cinematic-*.js` | `70.47 kB` | `27.67 kB` | GSAP `3.15.1` (imported once in `Explorer.ts:2` for `power1.inOut`) |
| `dist/assets/physics-*.js` + `Physics-*.js` | `2,857.72 kB` | `1,079.71 kB` | `@dimforge/rapier3d-compat 0.20.0` (inline WASM — zero `.wasm` MIME config needed!) |
| `dist/assets/*.woff / .woff2` (3 fonts) | `65.71 kB` | — | Self-hosted `Barlow Condensed` & `Manrope Variable` (zero CDN calls) |
| `dist/assets/*.jpg` (3 `Lab.ts` prints) | `1,396.45 kB` | — | Hashed copies of `03-front.jpg`, `central-park.jpg`, `research-facility.jpg` (`FQA-06`) |
| `dist/models/` (`meridian`, `comet`, `sedan`) | `5.3 MiB` | — | `meridian.glb` (4.2M), `comet.glb` (587K), `sedan.glb` (445K) |
| `dist/textures/` (8 Poly Haven JPEGs) | `6.4 MiB` | — | Local 1024² diffuse/normal/roughness maps |
| `dist/licenses/` (4 text files) | `36 kB` | — | `Apache-2.0.txt`, `BarlowCondensed.txt`, `Manrope.txt`, `three.txt` |

### 3.2 Integrity, Isolation & Security Checks

- **Zero Forbidden Content in `dist/`:** `grep` confirmed zero occurrences of `references/`, `127.0.0.1`, `localhost`, `window.review`, or `.env` across `dist/index.html` and `dist/assets/*.{js,css}`.
- **Byte-for-Byte GLB Integrity (SHA-256 verified):**
  - `meridian.glb` (`public/` == `dist/` == `ASSET_LICENSES.md`): `a26ae9c0769df35b03943509e9a481965f6f8d0749563de28b8aa1ff33551128`
  - `comet.glb` (`art/vehicles/comet-v2.glb` == `public/` == `dist/`): `50cc55d484fa834174e48b5d8c839df207ebc29ab513b883cc271e98393fcfb2`
  - `sedan.glb` (`public/` == `dist/`): `07a89e537c4a7818b5f1468956db91e8aed82316455172f4c574926a044b7da7`
- **Relative Paths (`base: './'`):** Verified in `dist/index.html`, `src/core/Assets.ts` (`./textures/`, `./models/`), and `cross-browser-prod.mjs` (`./licenses/`). Safe on root domains (`https://t-60.vercel.app/`) AND subpaths (`https://user.github.io/T-60/`).
- **WASM / COOP / COEP Compatibility:** Uses `@dimforge/rapier3d-compat` (single-threaded inline base64 WASM inside `physics-*.js`). Requires **zero** `Cross-Origin-Opener-Policy` / `SharedArrayBuffer` headers and **zero** custom `.wasm` MIME rules.
- **Asset & Dependency License Verification:**
  - Poly Haven textures (8 files): **CC0 1.0** — verified in `docs/ASSET_LICENSES.md`.
  - Grab3D base meshes (`man.glb`, `outfit.glb` derivative `meridian.glb`): **CC0 1.0** — verified.
  - `Barlow Condensed` & `Manrope`: **SIL OFL 1.1** — notices shipped at `dist/licenses/BarlowCondensed.txt` & `Manrope.txt` (HTTP 200 verified).
  - `Three.js 0.180.0`: **MIT** — notice shipped at `dist/licenses/three.txt` (HTTP 200 verified).
  - `@dimforge/rapier3d-compat 0.20.0`: **Apache-2.0** — notice shipped at `dist/licenses/Apache-2.0.txt` (HTTP 200 verified).
  - `gsap 3.15.1`: **GSAP Standard "No Charge" License** (`https://gsap.com/standard-license`, verified in `node_modules/gsap/package.json:66`; no paid club plugins used).
  - `references/` Gemini video: **Excluded from `dist/`** — verified.

