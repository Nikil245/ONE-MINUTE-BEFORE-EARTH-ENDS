# T−60 Phase 4 — Production Deployment Readiness Audit

**Audited Build:** `v0.4.0` (`npm run build` via Vite `7.3.8`, TypeScript `5.9.3`)  
**Production Preview Verified:** `http://127.0.0.1:4173/` (`dist/`, zero console/page/network errors)

---

## 1. Production Bundle & Asset Size Inventory (Measured from `dist/`)

Total unpacked `dist/` footprint: **16 MiB** (completely self-contained, **zero** third-party CDN requests, **zero** reference videos/screenshots/QA scripts leaked into `dist/`!).

| Asset / Chunk | Unpacked Size | Gzip Size | Delivery Notes |
| --- | ---: | ---: | --- |
| `dist/index.html` | 6.38 KB | 2.44 KB | Relative paths (`./assets/...`), inline SVG favicon |
| `dist/assets/index-*.css` | 8.19 KB | 2.88 KB | Fonts bundled locally via `@fontsource` |
| `dist/assets/index-*.js` | 201.48 KB | 71.11 KB | App logic, city generator, Phase 4 loop & shaders |
| `dist/assets/cinematic-*.js` | 70.47 KB | 27.67 KB | GSAP manual chunk |
| `dist/assets/three-*.js` | 577.89 KB | 146.81 KB | Three.js `0.180.0` manual chunk |
| `dist/assets/Physics-*.js` | 4.55 KB | 1.89 KB | Dynamic wrapper chunk |
| `dist/assets/physics-*.js` | **2,853.14 KB** | **1,077.80 KB** | `@dimforge/rapier3d-compat` (inline base64 WASM!) |
| Local fonts (`.woff2` + `.woff`) | ~66 KB | — | `Manrope Variable` + `Barlow Condensed` (zero external CDN) |
| `dist/models/characters/meridian.glb` | **4.2 MiB** | ~3.1 MiB* | Largest binary asset; 23-joint skinned rig + 10 clips |
| `dist/models/vehicles/comet.glb` | **587 KB** | ~240 KB* | Byte-exact copy of `art/vehicles/comet-v2.glb` (no Draco) |
| `dist/models/vehicles/sedan.glb` | **~480 KB** | — | Procedural traffic sedan GLB |
| `dist/textures/*.jpg` (8 files, 1024²) | **6.3 MiB** | — | 5 Poly Haven CC0 PBR surface sets (`asphalt`, `concrete`, `grass`, `tiles`, `plaster`) |
| `dist/licenses/*` (4 `.txt` files) | ~23 KB | — | Apache 2.0, Three MIT, Manrope OFL, Barlow OFL |

*\*Note: `.glb` files are uncompressed binary on disk; enabling HTTP Brotli/Gzip compression on static hosting shrinks GLB transfer size significantly (~30–55%), while JPEGs are already compressed.*

**Estimated First-Load Network Transfer (Cold Cache, With Brotli/Gzip):**
- JS + CSS + Fonts: **~1.35 MiB** compressed
- GLBs + 8 JPEGs: **~9.8–11.0 MiB**
- **Total Cold Download:** **~11.5 MiB**
  - Local preview (`127.0.0.1:4173`): **`1.33 s`** measured ready time (`test:browser`)
  - Fast broadband (`50 Mbps`): **~2.5 – 3.5 s** estimated
  - Standard home broadband (`15 Mbps`): **~7 – 9 s** estimated

---

## 2. Technical Readiness Checklist

| Area | Status | Evidence & Findings |
| --- | :---: | --- |
| **Relative Asset Paths** | **PASS** | `vite.config.ts` sets `base: './'`; `Assets.ts` fetches `./textures/...` and `./models/...`. Works cleanly at both domain root (`/`) and subpath deployments (`/t-60/`). |
| **GLB Loading** | **PASS** | Bare Three.js `GLTFLoader` loads `comet.glb`, `sedan.glb`, `meridian.glb` with zero external decoder WASM/Draco dependencies. |
| **Rapier WASM Loading** | **PASS** | Uses `@dimforge/rapier3d-compat` with inline WASM inside `physics-*.js`—zero `.wasm` MIME-type or CORS/COOP header headaches on static hosts! |
| **Texture & Font Loading** | **PASS** | All 8 JPEGs and both Fontsource font families load locally; `document.fonts.load(...)` is awaited cleanly in the 14-job loading bar (`Assets.ts:43-44`). |
| **Web Audio Initialization** | **PASS** | `Ambience.ts` defers `new AudioContext()` until the user clicks `Enter City` (valid browser user gesture), complying with Chrome/Firefox/Safari autoplay policies. |
| **WebGL2 Requirement & Fallback** | **WARN** | Three.js `0.180.0` requires WebGL2 (`THREE.WebGLRenderer` fails on WebGL1/disabled GPU). `main.ts:279` catches errors and shows `"Unable to load city. Reload to retry."`, **but does not explicitly tell users to enable hardware acceleration / WebGL2**. |
| **Desktop Browser Compatibility** | **GOOD** | Targets `ES2022` (`vite.config.ts:6`), native `<dialog>` (`showModal()`), `Pointer Lock API` (gracefully falls back to mouse-drag look when pointer lock is unavailable, `Explorer.ts:144`). Compatible with modern Chrome, Edge, Firefox, and Safari 16.4+. *(Independent live verification ran on Chrome 158 Linux; Firefox/Safari/Windows remain unverified.)* |
| **Mobile / Touch Compatibility** | **NOT SUPPORTED (Desktop Only)** | Portrait CSS rules exist for `#title` and HUD (`style.css:295, 535`), **but there are zero virtual touch joysticks, jump/sprint/interact/drive buttons, or orientation guards**—keyboard (`WASD`, `E`, `Shift`, `Space`, `Tab`) is mandatory. Recommend displaying a concise `"Desktop keyboard & mouse recommended"` notice on coarse-pointer (`(pointer: coarse)`) devices before public launch. |
| **Missing Asset / Error Handling** | **PASS (with minor UX gap)** | `Promise.all` catches missing asset failures and displays fallback stage text; no silent infinite spinner. No retry button (requires manual reload). |
| **Debug Controls in Production** | **WARN** | **Verified on `http://127.0.0.1:4173/` (`E11`):** `window.review` is **cleanly stripped** (`false`), **HOWEVER:**<br>1. **`F2` Free Camera** (noclip 45 m/s flight through walls/compounds during active countdown) **remains live in `dist/`**.<br>2. **`F3` Performance Overlay** remains live in `dist/`.<br>3. Both are listed in the player-facing Settings modal (`index.html:122-125`).<br>Gate `F2` behind `import.meta.env.DEV` (or disable during active countdown / unlock as post-ending Photo Mode) before competition/public submission! |
| **Asset Licensing & Attribution** | **PASS (1 minor note)** | `docs/ASSET_LICENSES.md` thoroughly documents all Poly Haven CC0 textures, Grab3D CC0 character base meshes, MIT Three.js, Apache 2.0 Rapier, SIL OFL Manrope & Barlow Condensed, and project-original Comet V2 / Phase 4 audio & shaders. Notice files are bundled in `dist/licenses/`. **One check:** Verify **GSAP (`3.15.1`) Standard License** terms (free for non-commercial / free public web games; check Webflow/GSAP license if monetized; note `Explorer.ts` only uses `gsap.parseEase('power1.inOut')`, which is a 3-line pure math function if you ever wanted to drop the `70 KB` GSAP chunk altogether!). |
| **Reference Media Isolation** | **PASS** | Confirmed `dist/` contains zero files from `references/`, `docs/`, `art/`, `scripts/`, or `tests/`. |

---

## 3. Recommended Static-Host Deployment Configurations

Because T−60 is a pure client-side Vite static site (`npm run build` → `dist/`, `base: './'`, zero server routes or env secrets), it deploys cleanly to **Vercel**, **Netlify**, or **Render Static Sites** with identical build commands:

- **Build Command:** `npm run build`
- **Publish / Output Directory:** `dist`
- **Node Version:** `20.x` (matches verified workspace `Node 20.20.2`)
- **Required Environment Variables:** None

### Recommended HTTP Caching & Compression Headers
All static hosts enable Brotli/Gzip automatically for `.js`, `.css`, `.html`, `.svg`, and `.wasm`; explicitly ensuring long-lived caching on hashed `/assets/*` and shorter revalidation on `/models/*` and `/textures/*` cuts repeat load times to `< 300 ms`:

#### Option A — Vercel (Recommended for Fastest Global Edge CDN + Automatic Brotli)
- **Framework Preset:** `Vite`
- Optional `vercel.json` (only if deploying; do not add until authorized):
  ```json
  {
    "headers": [
      { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
      { "source": "/(models|textures)/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=604800" }] }
    ]
  }
  ```

#### Option B — Netlify
- **Build command:** `npm run build` · **Publish directory:** `dist`
- Optional `_headers` in `public/` or `netlify.toml` matching the cache rules above (`Content-Type: model/gltf-binary` is already standard on Netlify).

#### Option C — Render Static Site
- **Build Command:** `npm ci && npm run build` · **Publish Directory:** `dist`
- Configure static header rule in Render Dashboard for `/assets/*` (`Cache-Control: public, max-age=31536000, immutable`).

### Pre-Launch Quick Wins for Faster Public Loading
1. **Drop `70 KB` GSAP chunk** (optional): `Explorer.ts:24` only calls `gsap.parseEase('power1.inOut')`—replacing that single easing curve with a 3-line cubic ease eliminates an entire dependency and third-party license check.
2. **Optimize `meridian.glb` textures (`4.2 MiB`)** (optional future pass): Resizing embedded character textures from 2K to 1K JPEG/WebP could shave `~2–2.5 MiB` off cold load with negligible visual loss at third-person camera distance.
3. **Add explicit WebGL2 check + Desktop notice** in `main.ts` before initializing `Renderer` so unsupported devices see a friendly message instead of `"Unable to load city. Reload to retry."`.

