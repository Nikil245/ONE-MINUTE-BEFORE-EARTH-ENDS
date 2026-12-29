# T−60 Independent QA Regression Suite (`tests/gemini-qa/`)

Non-destructive, isolated automated regression tests for T−60 Phase 1 + Phase 2.
All scripts use the already-installed `playwright-core` package and local Google Chrome binary without modifying any runtime source files, production assets, `package.json`, or lockfiles.

## Prerequisites

1. Start the Vite dev server in one terminal:
   ```sh
   npm run dev
   ```
2. (Optional, for production preview parity test `A8`) Build and start Vite preview in another terminal:
   ```sh
   npm run build
   npm run preview
   ```
3. Ensure Chrome is available at `/usr/bin/google-chrome` (or set `CHROME=/path/to/chrome`).

## Commands

Run the full regression suite (Groups A–E):
```sh
node tests/gemini-qa/run-all.mjs
```

Run the full suite including production preview smoke test (`A8`) and Time-Loop route timing measurements, saving JSON output:
```sh
WITH_PREVIEW=1 WITH_TIMELOOP=1 OUT_JSON=/tmp/t60-qa-results.json node tests/gemini-qa/run-all.mjs
```

Run individual test groups:
```sh
node tests/gemini-qa/group-a-app.mjs
WITH_PREVIEW=1 node tests/gemini-qa/group-a-app.mjs
node tests/gemini-qa/group-b-character.mjs
node tests/gemini-qa/group-c-camera.mjs
node tests/gemini-qa/group-d-collisions.mjs
node tests/gemini-qa/group-e-performance.mjs
node tests/gemini-qa/time-loop-measure.mjs
```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `T60_URL` | `http://127.0.0.1:5173/` | Vite dev server URL (`window.review` enabled) |
| `T60_PREVIEW_URL` | `http://127.0.0.1:4173/` | Vite production preview URL (enables test `A8`) |
| `WITH_PREVIEW` | unset | Set to `1` to enable `A8` against `http://127.0.0.1:4173/` |
| `WITH_TIMELOOP` | unset | Set to `1` to run empirical landmark travel-time measurements |
| `SKIP_UNCAPPED` | unset | Set to `1` to skip uncapped vsync-off headroom test `E7` |
| `CHROME` | `/usr/bin/google-chrome` | Browser executable path |
| `OUT_JSON` | unset | File path to save raw JSON telemetry & test results |

## Important Notes

- Tests run in headless Chrome with `--enable-gpu --use-gl=angle --use-angle=gl --ignore-gpu-blocklist`. Each test logs `WEBGL_debug_renderer_info` so hardware-accelerated headless results are clearly distinguished from software rendering (e.g., SwiftShader).
- Group D intentionally probes for boundary escapes (jumping onto the fountain rim, over restricted facility gates, and over waterfront railings). A failure in `D1`, `D6`, or `D7` flags a real reproducible collision/boundary defect rather than a broken test harness.
- Headless audio output and physical 144 Hz display smoothness cannot be verified automatically; see `docs/gemini-qa/QA_REPORT.md` for manual verification steps.

