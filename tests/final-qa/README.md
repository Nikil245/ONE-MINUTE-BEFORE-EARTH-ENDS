# T−60 Independent Final QA Test Suite

Independent, non-destructive verification scripts created for final pre-submission QA on branch `gemini-final-qa`.

## Prerequisites

Start both Vite servers from the project root in separate terminals (or background tasks):

```bash
npm run build
npx vite --host 127.0.0.1 --port 5173 --strictPort
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Test Scripts

1. **Comet Interaction Prompt Forensics (`repro-comet-prompts.mjs`)**
   Reproduces the Phase 6 `COMET=1` open-loop production-route missed prompts across live Production Preview, instrumented Dev telemetry, deterministic multi-Hz / jitter-spike sensitivity trials, and real human-gameplay spatial/state probes (perimeter sweep, forced passenger-side exit lockout, elevation delta, moving exit).

   ```bash
   node tests/final-qa/repro-comet-prompts.mjs
   ```

2. **Real-Time 4-Ending Verification, City Life, Collisions, Performance & FTUE (`verify-endings-and-life.mjs`)**
   Exercises all four endings (`Humanity Saved`, `Beneath the City`, `The Scientist`, `Break the Loop`) on live unpaused `requestAnimationFrame` with closed-loop keyboard/mouse steering (including Comet driving), verifies pedestrian & traffic panic/destruction/rewind/incursion behavior, runs 10-loop GPU/Rapier/heap stability checks, benchmarks RTX 3050 Low/Medium/High frame pacing, and audits the clean-profile first-time player experience.

   ```bash
   node tests/final-qa/verify-endings-and-life.mjs
   ```

3. **Cross-Browser Production Preview & Static-Hosting Verification (`cross-browser-prod.mjs`)**
   Verifies `dist/` served over HTTP (`http://127.0.0.1:4173/`) in both Chrome and Firefox: zero failed/third-party requests, `window.review` absent, `F2`/`F3` disabled, license files reachable at `./licenses/*.txt`, live countdown, Journal pause, Settings switch, and live frame pacing.

   ```bash
   node tests/final-qa/cross-browser-prod.mjs
   # To include Firefox if Playwright Firefox is cached in a custom directory:
   PLAYWRIGHT_BROWSERS_PATH=/path/to/playwright-browsers node tests/final-qa/cross-browser-prod.mjs
   ```

