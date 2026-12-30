# T−60 Phase 4 Independent QA & Performance Suite

Isolated, read-only Playwright Core test suite for **T−60 v0.4.0** (Phase 4 Time Loop). Every script launches fresh isolated Playwright browser contexts (`browser.newContext()`) so personal `localStorage` saves remain untouched, and never modifies production code, assets, or existing tests.

## Prerequisites

Start the Vite development server (`5173`) and production preview server (`4173`) in separate terminals after running `npm run build`:

```bash
npm run build
npx vite --host 127.0.0.1 --port 5173 --strictPort
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Scripts

### 1. Gameplay, State Transition, Persistence & Exploit QA (`Groups A–E`)
Exercises countdown timing (real-time + 30/60/144 Hz + pauses + zero-boundary + `dt` spike), asteroid visibility across all 6 districts & while driving, impact interruptions during every action, exact 6-tower matrix restoration on full and early-skipped rewinds, single- and multi-loop victory, reload persistence across phases, and edge-case/exploit probes (including production preview debug-exposure audit):

```bash
node tests/gemini-phase4-qa/phase4-gameplay-qa.mjs
```

### 2. Extended Stability, Memory, Resource & Preset Performance Profiler
Runs 20 repeated time loops, 12 vehicle interruption cycles, 10 victory/replay cycles, Low/Medium/High preset profiling on both Dev (with CPU & WebGL2 GPU timer queries) and Production Preview, plus a configurable continuous real-time gameplay session (`SESSION_SECONDS`, default `900` = 15 minutes):

```bash
# Full run including 15-minute continuous session:
SESSION_SECONDS=900 node tests/gemini-phase4-qa/phase4-stress-perf.mjs

# Stress + Preset benchmarks only (skip 15-minute live soak):
SKIP_SESSION=1 node tests/gemini-phase4-qa/phase4-stress-perf.mjs
```

### 3. Live Physics Route Travel-Time Measurer (Ending Feasibility)
Measures actual sprint, jog, and Comet V2 driving durations from Central Park spawn to Meridian Research, Coastal Defense, Residential streets, and the Waterfront using the live physics & vehicle controllers:

```bash
node tests/gemini-phase4-qa/measure-routes.mjs
```

