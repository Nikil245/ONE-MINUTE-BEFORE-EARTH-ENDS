#!/usr/bin/env node
/**
 * T-60 Phase 4 Extended Stability, Memory, Resource & Preset Performance Profiler (Task 3).
 *
 * Covers:
 *   1. 20 repeated full/skipped time loops (resource + heap + listener + audio stability)
 *   2. 12 vehicle interruption cycles (entering / driving / exiting interrupted by impact)
 *   3. 10 victory & replay cycles (interceptor + asteroid + ending + replay stability)
 *   4. Low / Medium / High preset profiling on Dev (5173) with CPU + WebGL2 GPU timer queries
 *   5. Low / Medium / High preset profiling on Production Preview (4173) via real rAF + F3 DOM stats
 *   6. Continuous live gameplay session (configurable SESSION_SECONDS, default 900s = 15 minutes)
 *
 * Usage:
 *   node tests/gemini-phase4-qa/phase4-stress-perf.mjs
 *   SESSION_SECONDS=900 OUT_JSON=/tmp/t60-stress.json node tests/gemini-phase4-qa/phase4-stress-perf.mjs
 */

import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const DEV_URL = process.env.DEV_URL || 'http://127.0.0.1:5173/'
const PREVIEW_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const SESSION_SECONDS = Number(process.env.SESSION_SECONDS ?? '900')
const SKIP_STRESS = process.env.SKIP_STRESS === '1'
const SKIP_SESSION = process.env.SKIP_SESSION === '1'
const OUT_JSON = process.env.OUT_JSON || ''

async function launchBrowser() {
  return chromium.launch({
    executablePath: CHROME,
    args: [
      '--enable-gpu',
      '--use-gl=angle',
      '--use-angle=gl',
      '--ignore-gpu-blocklist',
      '--enable-precise-memory-info',
      '--js-flags=--expose-gc',
    ],
  })
}

async function openIsolated(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  // Instrument EventTarget.prototype.addEventListener/removeEventListener & AudioNode creation before page scripts!
  await page.addInitScript(() => {
    let activeListeners = 0
    let addedListeners = 0
    let removedListeners = 0
    const origAdd = EventTarget.prototype.addEventListener
    const origRem = EventTarget.prototype.removeEventListener
    EventTarget.prototype.addEventListener = function (...args) {
      activeListeners++
      addedListeners++
      return origAdd.apply(this, args)
    }
    EventTarget.prototype.removeEventListener = function (...args) {
      activeListeners--
      removedListeners++
      return origRem.apply(this, args)
    }
    let audioNodesCreated = 0
    const OrigCtx = window.AudioContext
    if (OrigCtx) {
      for (const fn of ['createGain', 'createOscillator', 'createBufferSource', 'createBiquadFilter']) {
        const orig = OrigCtx.prototype[fn]
        if (orig) {
          OrigCtx.prototype[fn] = function (...args) {
            audioNodesCreated++
            return orig.apply(this, args)
          }
        }
      }
    }
    window.__qaCounters = () => ({
      activeListeners,
      addedListeners,
      removedListeners,
      audioNodesCreated,
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : null,
      heapTotalMB: performance.memory ? +(performance.memory.totalJSHeapSize / 1048576).toFixed(2) : null,
    })
  })

  const logs = { errors: [], warnings: [], pageErrors: [], failed: [] }
  page.on('console', (m) => {
    if (m.type() === 'error') logs.errors.push(m.text())
    if (m.type() === 'warning') logs.warnings.push(m.text())
  })
  page.on('pageerror', (e) => logs.pageErrors.push(e.message))
  page.on('requestfailed', (r) => logs.failed.push(`${r.url()} (${r.failure()?.errorText})`))

  const tNav = Date.now()
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#enter:visible', { timeout: 30000 })
  const readyMs = Date.now() - tNav
  return { ctx, page, logs, readyMs }
}

async function main() {
  console.log('=== T-60 Phase 4 Extended Stability & Performance Suite ===')
  const browser = await launchBrowser()
  const out = {
    timestamp: new Date().toISOString(),
    gpu: 'unknown',
    hardwareRendered: true,
    resolution: '1440x900',
    stress: null,
    devPresets: [],
    previewPresets: [],
    continuousSession: null,
    errors: [],
    warnings: [],
    pageErrors: [],
    failedRequests: [],
  }

  try {
    // =========================================================================
    // PART 1: 20 Loops + 12 Vehicle Interruptions + 10 Victory/Replay Cycles
    // =========================================================================
    if (!SKIP_STRESS) {
      console.log('\n--- Part 1: Stress Cycles (20 loops, 12 vehicle interruptions, 10 victories) ---')
      const { ctx, page, logs, readyMs } = await openIsolated(browser, DEV_URL)
      await page.evaluate(() => review.pause(true))
      await page.locator('#enter').click()
      await page.evaluate(() => review.render(0.05))
      await page.keyboard.press('Space')
      await page.evaluate(() => review.render(0))

      const stress = await page.evaluate(async () => {
        const {
          game: { clock: l },
          physics: p,
          control: c,
          renderer: r,
          comet,
          vehicle: v,
          render,
          advance,
          audio,
          k,
        } = review
        const gl = r.gl.getContext()
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
        const key = (code) => {
          dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
          dispatchEvent(new KeyboardEvent('keyup', { code }))
        }
        const snap = (label) => {
          if (typeof gc === 'function') gc()
          const ctrs = window.__qaCounters()
          return {
            label,
            loop: l.number,
            bodies: p.world.bodies.len(),
            colliders: p.world.colliders.len(),
            geometries: r.gl.info.memory.geometries,
            textures: r.gl.info.memory.textures,
            programs: r.gl.info.programs.length,
            calls: r.gl.info.render.calls,
            triangles: r.gl.info.render.triangles,
            ...ctrs,
          }
        }

        // Warm up late-phase effects once so all shaders/programs are compiled
        render(59)
        render(1.5)
        render(3.1) // finish the 3.6 s impact after the first 0.5 s
        render(6.4)
        render(2.0)
        // Visit the same frames as the measured replays. A single jump
        // to the ending skips the interceptor's first WebGL upload.
        l.discover()
        if (!l.launch()) throw Error('Victory warm-up failed to launch')
        render(1.5)
        render(3.0)
        render(4.0)
        document.querySelector('#replay').click()
        render(0)

        const warmupSnap = snap('post-warmup-baseline')
        const timelineSnaps = [warmupSnap]

        // 1A. 20 Repeated Time Loops (alternating full rewinds & skipped rewinds)
        const loopStartAudio = window.__qaCounters().audioNodesCreated
        let loopRestoresOk = 0
        for (let i = 1; i <= 20; i++) {
          if (i === 1) l.discover() // keep code across loops
          render(55)
          render(5.0) // trigger impact
          render(2.2) // mid-collapse
          render(1.4) // enter rewinding
          if (i === 1 || i % 4 === 0) {
            render(6.4) // full rewind
          } else {
            render(0.25)
            key('Space') // early skip rewind
          }
          render(2.0) // respawn -> playing
          const ok =
            l.phase === 'playing' &&
            c.mode === 'walk' &&
            p.grounded &&
            Math.abs(p.feet.z - 6.9) < 0.01 &&
            Math.abs(comet.root.position.z + 21.62) < 0.01 &&
            Math.abs(r.sun.intensity - 5.26) < 0.02
          if (ok) loopRestoresOk++
          if (i % 5 === 0) timelineSnaps.push(snap(`loop-${i}`))
        }
        const after20Loops = snap('after-20-loops')

        // 1B. 12 Vehicle Interruption Cycles (4x entering, 4x driving, 4x exiting)
        let vehOk = 0
        const modes = [
          'entering',
          'driving',
          'exiting',
          'entering',
          'driving',
          'exiting',
          'entering',
          'driving',
          'exiting',
          'entering',
          'driving',
          'exiting',
        ]
        for (let i = 0; i < modes.length; i++) {
          const m = modes[i]
          c.reset()
          p.reset(p.feet.clone().set(0, 0.171, -19.5))
          render(0.08)
          if (m === 'entering') {
            advance(l.remaining - 0.65)
            key('KeyE')
            render(0.45)
          } else if (m === 'driving') {
            advance(l.remaining - 3.2)
            key('KeyE')
            advance(2.0)
            key('KeyF')
            c.keys.add('KeyW')
            c.keys.add('KeyA')
            render(0.9)
          } else {
            advance(l.remaining - 3.0)
            key('KeyE')
            advance(2.0)
            key('KeyE')
            render(0.6)
          }
          const wasMode = c.mode === m
          render(l.remaining) // impact!
          render(3.6)
          render(0.2)
          key('Space')
          render(2.0)
          const ok =
            wasMode &&
            l.phase === 'playing' &&
            c.mode === 'walk' &&
            p.capsule.isEnabled() &&
            comet.root.parent === r.scene &&
            r.occupied === undefined &&
            comet.doors.every((d) => d.rotation.y === 0) &&
            !v.drive.speed &&
            !v.drive.lights &&
            !c.interactions.busy
          if (ok) vehOk++
        }
        const after12Veh = snap('after-12-vehicle-interruptions')

        // 1C. 10 Victory & Replay Cycles
        let vicOk = 0
        for (let i = 0; i < 10; i++) {
          l.discover()
          advance(22)
          const launched = l.launch()
          render(1.5)
          render(3.0)
          render(4.0) // finishes at 8.0s
          const finished = l.finished && l.endings.has('humanity') && !document.querySelector('#ending').hidden
          if (i % 2 === 0) document.querySelector('#replay').click()
          else key('Enter')
          render(0.05)
          const replayed = l.phase === 'playing' && l.number === 1 && !l.authorized && l.remaining > 59.8
          if (launched && finished && replayed) vicOk++
        }
        const after10Vic = snap('after-10-victory-replays')
        await new Promise((res) => setTimeout(res, 150))
        const audioSilentFinal =
          audio.warnings.buses.every((b) => b.gain.value < 0.002) && audio.motor.engine.gain.value < 0.002

        return {
          gpu,
          warmupSnap,
          after20Loops,
          after12Veh,
          after10Vic,
          timelineSnaps,
          loopRestoresOk,
          vehOk,
          vicOk,
          audioNodesDeltaDuringCycles: after10Vic.audioNodesCreated - loopStartAudio,
          audioSilentFinal,
        }
      })

      out.gpu = stress.gpu
      out.stress = { readyMs, ...stress }
      console.log(`  20 Loops restored: ${stress.loopRestoresOk}/20`)
      console.log(`  12 Vehicle interruptions restored: ${stress.vehOk}/12`)
      console.log(`  10 Victory/Replay cycles restored: ${stress.vicOk}/10`)
      console.log(`  Warmup  -> bodies=${stress.warmupSnap.bodies}, colliders=${stress.warmupSnap.colliders}, geom=${stress.warmupSnap.geometries}, tex=${stress.warmupSnap.textures}, prog=${stress.warmupSnap.programs}, heap=${stress.warmupSnap.heapMB}MB, listeners=${stress.warmupSnap.activeListeners}`)
      console.log(`  Final   -> bodies=${stress.after10Vic.bodies}, colliders=${stress.after10Vic.colliders}, geom=${stress.after10Vic.geometries}, tex=${stress.after10Vic.textures}, prog=${stress.after10Vic.programs}, heap=${stress.after10Vic.heapMB}MB, listeners=${stress.after10Vic.activeListeners}, audioNodesDelta=${stress.audioNodesDeltaDuringCycles}, silent=${stress.audioSilentFinal}`)

      out.errors.push(...logs.errors)
      out.warnings.push(...logs.warnings)
      out.pageErrors.push(...logs.pageErrors)
      out.failedRequests.push(...logs.failed)
      await ctx.close()
    }

    // =========================================================================
    // PART 2: Low / Medium / High Preset Profiling on DEV (CPU + WebGL2 GPU!)
    // =========================================================================
    console.log('\n--- Part 2: Preset Profiling — Dev (Low / Medium / High, CPU & GPU Timer) ---')
    {
      const { ctx, page, logs } = await openIsolated(browser, DEV_URL)
      await page.evaluate(() => review.pause(true))
      await page.locator('#enter').click()
      await page.evaluate(() => review.render(0.05))
      await page.keyboard.press('Space')
      await page.evaluate(() => review.render(0))

      const devPresets = await page.evaluate(async () => {
        const {
          render,
          advance,
          renderer: r,
          game: { clock: l },
          physics: p,
        } = review
        const gl = r.gl.getContext()
        const timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2')
        const wait = () => new Promise(requestAnimationFrame)
        const results = []

        for (const preset of ['Low', 'Medium', 'High']) {
          const select = document.querySelector('select')
          select.value = preset
          select.dispatchEvent(new Event('change'))
          // Warmup 30 frames
          for (let i = 0; i < 30; i++) {
            render(1 / 60)
            await wait()
          }
          const views = [
            { name: 'Park (T-55s)', setup: () => { review.control.reset(); l.elapsed = 5 } },
            { name: 'Final 5s (Asteroid+Ash)', setup: () => { review.control.reset(); l.elapsed = 55 } },
            { name: 'Impact Collapse', setup: () => { review.control.reset(); l.elapsed = 59.95; render(0.15) } },
          ]
          for (const vw of views) {
            if (l.phase !== 'playing') {
              l.phase = 'playing'
              l.elapsed = 0
              review.control.reset()
            }
            vw.setup()
            const N = 120
            const intervals = []
            const cpuTimes = []
            const gpuQueries = []
            let callsSum = 0
            let trisSum = 0
            let before = await wait()
            for (let i = 0; i < N; i++) {
              let q = null
              if (timerExt) {
                q = gl.createQuery()
                gl.beginQuery(timerExt.TIME_ELAPSED_EXT, q)
              }
              const c0 = performance.now()
              render(1 / 60)
              const c1 = performance.now()
              if (timerExt && q) {
                gl.endQuery(timerExt.TIME_ELAPSED_EXT)
                gpuQueries.push(q)
              }
              cpuTimes.push(c1 - c0)
              callsSum += r.gl.info.render.calls
              trisSum += r.gl.info.render.triangles
              const now = await wait()
              intervals.push(now - before)
              before = now
            }
            // Collect resolved GPU query times
            await wait()
            await wait()
            const gpuTimes = []
            let disjoint = false
            if (timerExt) {
              disjoint = Boolean(gl.getParameter(timerExt.GPU_DISJOINT_EXT))
              for (const q of gpuQueries) {
                if (!disjoint && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
                  gpuTimes.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6)
                }
                gl.deleteQuery(q)
              }
            }
            intervals.sort((a, b) => a - b)
            cpuTimes.sort((a, b) => a - b)
            const meanMs = intervals.reduce((a, b) => a + b, 0) / N
            const meanCpu = cpuTimes.reduce((a, b) => a + b, 0) / N
            const meanGpu = gpuTimes.length ? gpuTimes.reduce((a, b) => a + b, 0) / gpuTimes.length : null
            results.push({
              preset,
              view: vw.name,
              frames: N,
              fps: +(1000 / meanMs).toFixed(2),
              meanFrameMs: +meanMs.toFixed(2),
              p95Ms: +intervals[Math.floor(N * 0.95)].toFixed(2),
              p99Ms: +intervals[Math.floor(N * 0.99)].toFixed(2),
              meanCpuMs: +meanCpu.toFixed(3),
              p95CpuMs: +cpuTimes[Math.floor(N * 0.95)].toFixed(3),
              meanGpuMs: meanGpu !== null ? +meanGpu.toFixed(3) : null,
              gpuQueryCount: gpuTimes.length,
              gpuDisjoint: disjoint,
              meanCalls: Math.round(callsSum / N),
              meanTriangles: Math.round(trisSum / N),
              geometries: r.gl.info.memory.geometries,
              textures: r.gl.info.memory.textures,
              programs: r.gl.info.programs.length,
              bodies: p.world.bodies.len(),
              colliders: p.world.colliders.len(),
            })
            // Reset back to playing cleanly
            if (l.phase !== 'playing') {
              render(12)
            }
          }
        }
        return results
      })

      out.devPresets = devPresets
      for (const row of devPresets) {
        console.log(
          `  DEV [${row.preset.padEnd(6)}] ${row.view.padEnd(23)} | ${row.fps.toFixed(1)} FPS | p95=${row.p95Ms}ms p99=${row.p99Ms}ms | CPU=${row.meanCpuMs}ms GPU=${row.meanGpuMs ?? 'n/a'}ms | calls=${row.meanCalls} tris=${row.meanTriangles.toLocaleString()}`,
        )
      }
      out.errors.push(...logs.errors)
      out.warnings.push(...logs.warnings)
      out.pageErrors.push(...logs.pageErrors)
      out.failedRequests.push(...logs.failed)
      await ctx.close()
    }

    // =========================================================================
    // PART 3: Production Preview (4173) Low / Medium / High Profiling
    // =========================================================================
    console.log('\n--- Part 3: Preset Profiling — Production Preview (4173, Low / Medium / High) ---')
    {
      const { ctx, page, logs, readyMs } = await openIsolated(browser, PREVIEW_URL)
      await page.locator('#enter').click()
      await page.waitForTimeout(150)
      await page.keyboard.press('Space')
      await page.waitForTimeout(250)
      // Open F3 overlay to read live renderer draw calls & triangles in production (no window.review!)
      await page.keyboard.press('F3')
      await page.waitForTimeout(600)

      const prevResults = []
      for (const preset of ['Low', 'Medium', 'High']) {
        await page.keyboard.press('Tab')
        await page.waitForSelector('dialog[open]')
        await page.selectOption('dialog select', preset)
        await page.locator('dialog .done').click()
        await page.waitForTimeout(700)

        const sample = await page.evaluate(async () => {
          const intervals = []
          const wait = () => new Promise(requestAnimationFrame)
          let prev = await wait()
          for (let i = 0; i < 150; i++) {
            const now = await wait()
            intervals.push(now - prev)
            prev = now
          }
          intervals.sort((a, b) => a - b)
          const meanMs = intervals.reduce((a, b) => a + b, 0) / intervals.length
          const dbg = document.querySelector('#debug').textContent || ''
          const callsM = dbg.match(/([\d,]+)\s+draw calls/)
          const trisM = dbg.match(/([\d,]+)\s+triangles/)
          const fpsM = dbg.match(/(\d+)\s+FPS/)
          const ctrs = window.__qaCounters()
          return {
            fps: +(1000 / meanMs).toFixed(2),
            meanFrameMs: +meanMs.toFixed(2),
            p95Ms: +intervals[Math.floor(intervals.length * 0.95)].toFixed(2),
            p99Ms: +intervals[Math.floor(intervals.length * 0.99)].toFixed(2),
            f3Fps: fpsM ? Number(fpsM[1]) : null,
            drawCalls: callsM ? Number(callsM[1].replace(/,/g, '')) : null,
            triangles: trisM ? Number(trisM[1].replace(/,/g, '')) : null,
            heapMB: ctrs.heapMB,
          }
        })
        prevResults.push({ preset, readyMs, ...sample })
        console.log(
          `  PREVIEW [${preset.padEnd(6)}] | ${sample.fps.toFixed(1)} FPS (F3:${sample.f3Fps}) | p95=${sample.p95Ms}ms p99=${sample.p99Ms}ms | calls=${sample.drawCalls} tris=${sample.triangles?.toLocaleString()} | heap=${sample.heapMB}MB`,
        )
      }
      out.previewPresets = prevResults
      out.errors.push(...logs.errors)
      out.warnings.push(...logs.warnings)
      out.pageErrors.push(...logs.pageErrors)
      out.failedRequests.push(...logs.failed)
      await ctx.close()
    }

    // =========================================================================
    // PART 4: Extended Continuous Live Gameplay Session (Default 15 minutes!)
    // =========================================================================
    if (!SKIP_SESSION && SESSION_SECONDS > 0) {
      console.log(`\n--- Part 4: Continuous Live Gameplay Session (${SESSION_SECONDS}s on High preset, real rAF) ---`)
      const { ctx, page, logs } = await openIsolated(browser, DEV_URL)
      await page.locator('#enter').click()
      await page.waitForTimeout(150)
      await page.keyboard.press('Space')
      await page.waitForTimeout(300)

      // Instrument continuous rAF frame-interval collector + periodic state snapshots
      await page.evaluate(() => {
        window.__sess = {
          intervals: [],
          last: performance.now(),
          droppedOver25ms: 0,
          droppedOver50ms: 0,
          maxMs: 0,
          running: true,
        }
        function tick(now) {
          if (!window.__sess.running) return
          const dt = now - window.__sess.last
          window.__sess.last = now
          if (dt > 0 && dt < 5000) {
            window.__sess.intervals.push(dt)
            if (dt > 25) window.__sess.droppedOver25ms++
            if (dt > 50) window.__sess.droppedOver50ms++
            if (dt > window.__sess.maxMs) window.__sess.maxMs = dt
          }
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })

      const snapshots = []
      const startWall = Date.now()
      let stepIdx = 0

      // Drive continuous live play: sprint, look around, enter/drive Comet, let loops impact/rewind naturally,
      // occasionally win & replay — all in REAL TIME!
      while ((Date.now() - startWall) / 1000 < SESSION_SECONDS) {
        const elapsedSec = Math.round((Date.now() - startWall) / 1000)
        // Alternate active gameplay actions every 15 seconds while letting real loops play out!
        const phaseState = await page.evaluate(() => ({
          phase: review.game.clock.phase,
          finished: review.game.clock.finished,
          mode: review.control.mode,
          loop: review.game.clock.number,
          impacts: review.game.clock.impacts,
          remaining: +review.game.clock.remaining.toFixed(1),
        }))

        if (phaseState.finished) {
          await page.keyboard.press('Enter')
        } else if (phaseState.phase === 'playing') {
          if (stepIdx % 4 === 0 && phaseState.mode === 'walk') {
            // Walk/sprint briefly north then east
            await page.keyboard.down('KeyW')
            await page.keyboard.down('ShiftLeft')
            await page.waitForTimeout(1800)
            await page.keyboard.press('Space')
            await page.waitForTimeout(900)
            await page.keyboard.up('ShiftLeft')
            await page.keyboard.up('KeyW')
          } else if (stepIdx % 4 === 1 && phaseState.mode === 'walk') {
            // Orbit camera smoothly
            await page.mouse.move(720, 450)
            await page.mouse.down()
            await page.mouse.move(880, 440, { steps: 10 })
            await page.mouse.up()
          } else if (stepIdx % 4 === 2 && phaseState.mode === 'walk') {
            // Board Comet & drive briefly along Bridge Ave!
            await page.evaluate(() => {
              review.physics.reset(review.physics.feet.clone().set(0, 0.171, -19.5))
            })
            await page.waitForTimeout(120)
            await page.keyboard.press('KeyE')
            await page.waitForTimeout(2150)
            await page.keyboard.down('KeyW')
            await page.waitForTimeout(1800)
            await page.keyboard.up('KeyW')
            await page.keyboard.down('KeyS')
            await page.waitForTimeout(1200)
            await page.keyboard.up('KeyS')
            await page.keyboard.press('KeyE')
            await page.waitForTimeout(1800)
          }
        }

        // Snapshot every ~60 seconds
        if (snapshots.length === 0 || elapsedSec - snapshots[snapshots.length - 1].elapsedSec >= 60) {
          const snap = await page.evaluate((elSec) => {
            const { renderer: r, physics: p, game: { clock: l } } = review
            const ctrs = window.__qaCounters()
            return {
              elapsedSec: elSec,
              loop: l.number,
              impacts: l.impacts,
              phase: l.phase,
              framesSoFar: window.__sess.intervals.length,
              droppedOver25ms: window.__sess.droppedOver25ms,
              bodies: p.world.bodies.len(),
              colliders: p.world.colliders.len(),
              geometries: r.gl.info.memory.geometries,
              textures: r.gl.info.memory.textures,
              programs: r.gl.info.programs.length,
              calls: r.gl.info.render.calls,
              triangles: r.gl.info.render.triangles,
              ...ctrs,
            }
          }, elapsedSec)
          snapshots.push(snap)
          console.log(
            `  [t=${String(elapsedSec).padStart(3)}s] loop=${snap.loop} impacts=${snap.impacts} phase=${snap.phase.padEnd(10)} | frames=${snap.framesSoFar} drops>25ms=${snap.droppedOver25ms} | geom=${snap.geometries} tex=${snap.textures} prog=${snap.programs} | heap=${snap.heapMB}MB | listeners=${snap.activeListeners} audioNodes=${snap.audioNodesCreated}`,
          )
        }

        stepIdx++
        await page.waitForTimeout(2500)
      }

      const finalStats = await page.evaluate(() => {
        window.__sess.running = false
        const arr = window.__sess.intervals.slice().sort((a, b) => a - b)
        const n = arr.length
        const meanMs = arr.reduce((a, b) => a + b, 0) / Math.max(1, n)
        const { renderer: r, physics: p, game: { clock: l } } = review
        return {
          totalFrames: n,
          avgFps: +(1000 / meanMs).toFixed(2),
          meanFrameMs: +meanMs.toFixed(2),
          p95Ms: n ? +arr[Math.floor(n * 0.95)].toFixed(2) : 0,
          p99Ms: n ? +arr[Math.floor(n * 0.99)].toFixed(2) : 0,
          maxMs: +window.__sess.maxMs.toFixed(2),
          droppedOver25ms: window.__sess.droppedOver25ms,
          droppedOver50ms: window.__sess.droppedOver50ms,
          finalLoop: l.number,
          finalImpacts: l.impacts,
          bodies: p.world.bodies.len(),
          colliders: p.world.colliders.len(),
          geometries: r.gl.info.memory.geometries,
          textures: r.gl.info.memory.textures,
          programs: r.gl.info.programs.length,
          ...window.__qaCounters(),
        }
      })

      out.continuousSession = {
        durationSeconds: Math.round((Date.now() - startWall) / 1000),
        snapshots,
        finalStats,
      }
      console.log('  CONTINUOUS SESSION FINAL:', JSON.stringify(finalStats))

      out.errors.push(...logs.errors)
      out.warnings.push(...logs.warnings)
      out.pageErrors.push(...logs.pageErrors)
      out.failedRequests.push(...logs.failed)
      await ctx.close()
    }
  } finally {
    await browser.close()
  }

  console.log(
    `\nTotal Console Errors: ${out.errors.length} | Warnings: ${out.warnings.length} | PageErrors: ${out.pageErrors.length} | FailedRequests: ${out.failedRequests.length}`,
  )
  if (OUT_JSON) {
    fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true })
    fs.writeFileSync(OUT_JSON, JSON.stringify(out, null, 2))
    console.log(`Wrote JSON: ${OUT_JSON}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

