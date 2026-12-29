// TEST GROUP E — Performance, frame-time stability, draw/triangle/resource counts, and leak probes.
import assert from 'node:assert/strict'
import {
  DEFAULT_URL,
  launchBrowser,
  createSession,
  getEnvironmentInfo,
  enterCityAndSkipIntro,
  createSuite,
  writeJsonReport,
} from './harness.mjs'

async function sampleFrames(page, durationMs) {
  return page.evaluate(async (ms) => {
    const r = window.review.renderer
    const intervals = []
    let maxCalls = 0
    let maxTriangles = 0
    let minCalls = Infinity
    let now = await new Promise(requestAnimationFrame)
    const start = now
    while (now - start < ms) {
      const next = await new Promise(requestAnimationFrame)
      intervals.push(next - now)
      const info = r.gl.info.render
      maxCalls = Math.max(maxCalls, info.calls)
      minCalls = Math.min(minCalls, info.calls)
      maxTriangles = Math.max(maxTriangles, info.triangles)
      now = next
    }
    const sorted = [...intervals].sort((a, b) => a - b)
    const pct = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]
    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length
    const info = r.gl.info
    return {
      frames: intervals.length,
      elapsedMs: Math.round(now - start),
      avgFps: +((intervals.length * 1000) / (now - start)).toFixed(1),
      meanMs: +mean.toFixed(2),
      p50Ms: +pct(0.5).toFixed(2),
      p95Ms: +pct(0.95).toFixed(2),
      p99Ms: +pct(0.99).toFixed(2),
      maxMs: +sorted[sorted.length - 1].toFixed(2),
      hitchesOver20ms: intervals.filter((x) => x > 20).length,
      hitchesOver33ms: intervals.filter((x) => x > 33.3).length,
      callsLast: info.render.calls,
      callsRange: [minCalls, maxCalls],
      trianglesLast: info.render.triangles,
      trianglesMax: maxTriangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? null,
      jsHeapMB: performance.memory
        ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)
        : null,
    }
  }, durationMs)
}

export async function runGroupE({ url = DEFAULT_URL, runUncapped = true } = {}) {
  const suite = createSuite('Group E: Performance & Resource Stability')
  const browser = await launchBrowser()
  let envInfo = null

  try {
    const { page, telemetry } = await createSession(browser)
    await enterCityAndSkipIntro(page, url)
    envInfo = await getEnvironmentInfo(page)

    await suite.test('E1', 'Scene & preset performance baseline (High / Medium / Low / Downtown / Waterfront)', async () => {
      const results = {}

      for (const preset of ['High', 'Medium', 'Low']) {
        await page.keyboard.press('Tab')
        await page.waitForSelector('dialog[open]')
        await page.locator('select').selectOption(preset)
        await page.locator('.done').click()
        await page.waitForFunction(() => !document.querySelector('dialog').open)
        await page.waitForTimeout(400)
        results[`park_${preset}`] = await sampleFrames(page, 2500)
      }

      // Restore High preset
      await page.keyboard.press('Tab')
      await page.waitForSelector('dialog[open]')
      await page.locator('select').selectOption('High')
      await page.locator('.done').click()
      await page.waitForFunction(() => !document.querySelector('dialog').open)
      await page.waitForTimeout(400)

      // Pose Downtown & Waterfront views (matching reference benchmarks)
      for (const [label, eye, target] of [
        ['downtown_High', [0.35, 2.11, -45.8], [0, 8.4, -104]],
        ['waterfront_High', [89, 3.8, -142.1], [-14, 14, -230]],
      ]) {
        await page.evaluate(
          ([a, b]) => {
            window.review.control.pose(a, b)
            document.querySelector('#hint').hidden = true
          },
          [eye, target],
        )
        await page.waitForTimeout(350)
        results[label] = await sampleFrames(page, 2500)
      }

      await page.keyboard.press('r')
      await page.waitForTimeout(250)

      assert.ok(results.park_High.avgFps >= 30, `Park High FPS too low: ${results.park_High.avgFps}`)
      assert.ok(results.park_Low.callsLast <= results.park_High.callsLast, 'Low preset should not exceed High draw calls')
      return results
    })

    await suite.test('E2', 'Frame-time stability during active sprint movement across shadow & reflection boundaries', async () => {
      await page.keyboard.press('r')
      await page.waitForTimeout(200)
      // Place north of fountain facing north toward Bridge Avenue & Waterfront, then sprint for 4.5s
      await page.evaluate(() => {
        const { control: c, physics: p } = window.review
        c.reset()
        p.feet.set(0, 0.021, -28)
        p.previous.copy(p.feet)
        p.player.setTranslation({ x: 0, y: 0.901, z: -28 }, true)
        p.world.step()
        c.focus.set(0, 1.497, -28)
      })
      await page.waitForTimeout(200)
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      const movementSample = await sampleFrames(page, 4500)
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      const endFeet = await page.evaluate(() => window.review.physics.feet.toArray().map((n) => +n.toFixed(2)))

      assert.ok(endFeet[2] < -50, `Player did not sprint down Bridge Ave: Z=${endFeet[2]}`)
      assert.ok(movementSample.avgFps >= 30, `Low FPS during sprint movement: ${movementSample.avgFps}`)
      return { ...movementSample, endFeet }
    })

    await suite.test('E3', 'Resource stability across 30 repeated resets (R)', async () => {
      await page.keyboard.press('r')
      await page.waitForTimeout(250)
      const before = await page.evaluate(() => {
        const info = window.review.renderer.gl.info
        return {
          geometries: info.memory.geometries,
          textures: info.memory.textures,
          programs: info.programs?.length ?? null,
          jsHeapMB: performance.memory
            ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)
            : null,
        }
      })

      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('r')
        await page.waitForTimeout(35)
      }
      await page.waitForTimeout(300)

      const after = await page.evaluate(() => {
        const info = window.review.renderer.gl.info
        return {
          geometries: info.memory.geometries,
          textures: info.memory.textures,
          programs: info.programs?.length ?? null,
          jsHeapMB: performance.memory
            ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)
            : null,
        }
      })

      assert.equal(after.geometries, before.geometries, `Geometry count grew on reset: ${before.geometries} -> ${after.geometries}`)
      assert.equal(after.textures, before.textures, `Texture count grew on reset: ${before.textures} -> ${after.textures}`)
      assert.equal(after.programs, before.programs, `Program count grew on reset: ${before.programs} -> ${after.programs}`)
      return { before, after }
    })

    await suite.test('E4', 'Resource stability across 10 full preset switch cycles (30 switches)', async () => {
      await page.keyboard.press('r')
      await page.waitForTimeout(250)
      const snap = () =>
        page.evaluate(() => {
          const info = window.review.renderer.gl.info
          return {
            geometries: info.memory.geometries,
            textures: info.memory.textures,
            programs: info.programs?.length ?? null,
            jsHeapMB: performance.memory
              ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)
              : null,
          }
        })

      // Warm up one cycle so all preset shaders/targets exist once
      for (const preset of ['Low', 'Medium', 'High']) {
        await page.evaluate((p) => window.review.renderer.configure(p), preset)
        await page.waitForTimeout(100)
      }
      const baseline = await snap()

      for (let cycle = 0; cycle < 10; cycle++) {
        for (const preset of ['Low', 'Medium', 'High']) {
          await page.evaluate((p) => window.review.renderer.configure(p), preset)
          await page.waitForTimeout(45)
        }
      }
      await page.waitForTimeout(250)
      const after = await snap()

      assert.equal(after.geometries, baseline.geometries, `Geometry leak on preset switching: ${baseline.geometries} -> ${after.geometries}`)
      assert.equal(after.textures, baseline.textures, `Texture leak on preset switching: ${baseline.textures} -> ${after.textures}`)
      assert.equal(after.programs, baseline.programs, `Program leak on preset switching: ${baseline.programs} -> ${after.programs}`)
      return { baseline, after }
    })

    await suite.test('E5', 'Character rendering overhead A/B probe (draw calls, triangles, CPU & GPU timer query)', async () => {
      await page.keyboard.press('r')
      await page.waitForTimeout(250)
      const ab = await page.evaluate(async () => {
        const { hero, renderer: r, pause } = window.review
        pause(true)
        const gl = r.gl.getContext()
        const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
        const samples = [[], []]
        const stats = []
        const queries = []
        const animTimes = []
        const next = () => new Promise(requestAnimationFrame)

        for (let i = 0; i < 220; i++) {
          await next()
          const show = i % 2 === 1
          hero.root.visible = show
          const query = ext && gl.createQuery()
          if (ext) gl.beginQuery(ext.TIME_ELAPSED_EXT, query)
          const t0 = performance.now()
          if (show) hero.motion.update(1 / 60, 3.8, true, 0, 0, false)
          const t1 = performance.now()
          r.draw(show ? hero : undefined)
          const cpuMs = performance.now() - t0
          if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT)
          if (i >= 40) {
            if (show) animTimes.push(t1 - t0)
            const info = r.gl.info
            stats[i % 2] = {
              calls: info.render.calls,
              triangles: info.render.triangles,
              geometries: info.memory.geometries,
              textures: info.memory.textures,
            }
            const entry = { cpuMs }
            samples[i % 2].push(entry)
            if (ext) queries.push([query, entry])
          } else if (ext) {
            gl.deleteQuery(query)
          }
        }
        for (const [query, entry] of queries) {
          while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await next()
          entry.gpuMs = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6
          gl.deleteQuery(query)
        }
        hero.root.visible = true
        pause(false)
        const mean = (arr) => +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(4)
        return {
          timerQueryAvailable: Boolean(ext),
          disjoint: ext ? Boolean(gl.getParameter(ext.GPU_DISJOINT_EXT)) : null,
          animMeanMs: mean(animTimes),
          hidden: {
            ...stats[0],
            cpuMeanMs: mean(samples[0].map((s) => s.cpuMs)),
            gpuMeanMs: ext ? mean(samples[0].map((s) => s.gpuMs)) : null,
          },
          visible: {
            ...stats[1],
            cpuMeanMs: mean(samples[1].map((s) => s.cpuMs)),
            gpuMeanMs: ext ? mean(samples[1].map((s) => s.gpuMs)) : null,
          },
        }
      })

      const addedCalls = ab.visible.calls - ab.hidden.calls
      const addedTris = ab.visible.triangles - ab.hidden.triangles
      assert.equal(addedCalls, 8, `Expected +8 draw calls (2x4 skinned primitives), got +${addedCalls}`)
      assert.equal(addedTris, 2 * 48913, `Expected +${2 * 48913} triangles across main+depth passes, got +${addedTris}`)
      return {
        ...ab,
        addedCalls,
        addedTriangles: addedTris,
        addedCpuMs: +(ab.visible.cpuMeanMs - ab.hidden.cpuMeanMs).toFixed(4),
        addedGpuMs:
          ab.visible.gpuMeanMs !== null && ab.hidden.gpuMeanMs !== null
            ? +(ab.visible.gpuMeanMs - ab.hidden.gpuMeanMs).toFixed(4)
            : null,
      }
    })

    await suite.test('E6', 'Zero console or page errors during Group E', async () => {
      assert.deepEqual(telemetry.consoleErrors, [])
      assert.deepEqual(telemetry.pageErrors, [])
      return { warnings: telemetry.consoleWarnings }
    })
  } finally {
    await browser.close()
  }

  // Optional uncapped headroom probe in a fresh browser instance with vsync disabled
  if (runUncapped) {
    const uncappedBrowser = await launchBrowser(['--disable-frame-rate-limit', '--disable-gpu-vsync'])
    try {
      const { page } = await createSession(uncappedBrowser)
      await enterCityAndSkipIntro(page, url)
      await suite.test('E7', 'Uncapped headless throughput probe (High preset, no vsync — headroom indicator only)', async () => {
        await page.waitForTimeout(300)
        const stationary = await sampleFrames(page, 3000)
        // Orbit continuously for 3 seconds
        const orbiting = await page.evaluate(async () => {
          const { control: c, renderer: r } = window.review
          const intervals = []
          let now = await new Promise(requestAnimationFrame)
          const start = now
          while (now - start < 3000) {
            c.desired.x += 0.025
            const next = await new Promise(requestAnimationFrame)
            intervals.push(next - now)
            now = next
          }
          const sorted = [...intervals].sort((a, b) => a - b)
          const pct = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]
          return {
            frames: intervals.length,
            avgFps: +((intervals.length * 1000) / (now - start)).toFixed(1),
            p50Ms: +pct(0.5).toFixed(2),
            p95Ms: +pct(0.95).toFixed(2),
            maxMs: +sorted[sorted.length - 1].toFixed(2),
            geometries: r.gl.info.memory.geometries,
            textures: r.gl.info.memory.textures,
            programs: r.gl.info.programs?.length ?? null,
          }
        })
        return {
          note: 'Headless Chrome uncapped rAF; does not substitute for physical 144 Hz display verification.',
          stationary,
          orbiting,
        }
      })
    } finally {
      await uncappedBrowser.close()
    }
  }

  return { env: envInfo, ...suite.summary() }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Running Test Group E (Performance & Resource Stability)...')
  const report = await runGroupE({ url: DEFAULT_URL })
  if (process.env.OUT_JSON) await writeJsonReport(process.env.OUT_JSON, report)
  console.log(`Group E complete: ${report.passed}/${report.total} passed, ${report.failed} failed, ${report.skipped} skipped`)
  if (report.failed > 0) process.exitCode = 1
}

