// Use the route test to reach each shot and measure real animation frame intervals.
// Keep other GPU workloads idle while running this script.
import { chromium } from 'playwright-core'
import { startRoute } from './routes.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(startRoute)
  const data = await page.evaluate(async () => {
    const { renderer, game } = review
    const raf = () => new Promise(requestAnimationFrame)
    const results = []
    async function sample(name, count) {
      const intervals = []
      let calls = 0
      let prev = await raf()
      for (let i = 0; i < count; i++) {
        next(1)
        calls += renderer.gl.info.render.calls
        const time = await raf()
        intervals.push(time - prev)
        prev = time
      }
      const worstTick = intervals.indexOf(Math.max(...intervals)) + 1
      intervals.sort((a, b) => a - b)
      results.push({
        name,
        count,
        fps: +((count * 1000) / intervals.reduce((a, b) => a + b)).toFixed(2),
        p95: +intervals[Math.floor(count * 0.95)].toFixed(2),
        max: +intervals.at(-1).toFixed(2),
        worstTick,
        calls: Math.round(calls / count),
      })
    }
    async function reach(shot) {
      for (let i = 0; i < 18; i++) {
        const state = next()
        // Flush the skipped travel frame before timing continuous rendering.
        if (state.shot === shot) return raf()
        if (state.finished) break
      }
      throw Error('Missed ' + shot)
    }
    function replay() {
      while (!game.clock.finished) next()
      document.querySelector('#replay').click()
    }
    run('bunker')
    await reach('vault')
    await sample('Quay and lift', 100)
    await sample('Seal', 160)
    await reach('radio')
    await sample('Radio', 120)
    replay()
    run('scientist')
    await reach('reader')
    await sample('Gate and shutter', 165)
    await sample('Lift and ID reveal', 180)
    await reach('anchor')
    await sample('Hologram', 190)
    replay()
    run('car')
    await reach('shutdown')
    await sample('Return to Comet', 300)
    await sample('Westbound', 540)
    await reach('deflection')
    await sample('Interception and shutdown', 335)
    await reach('tomorrow')
    await sample('Roof', 140)
    return { preset: renderer.preset, results }
  })
  console.log(data.preset)
  console.table(data.results)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
