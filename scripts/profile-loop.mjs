// Real rAF intervals for sequential fixed-input frames, including the first
// visible explosion and the return to play. No rendering during the time jumps.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  const info = await page.evaluate(async () => {
    const {
      render,
      advance,
      renderer: r,
      game: { clock: l },
    } = review
    const gl = r.gl.getContext()
    const gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const wait = () => new Promise(requestAnimationFrame)
    const samples = []
    const sample = async (label, n) => {
      const intervals = []
      let calls = 0
      let before = await wait()
      for (let i = 0; i < n; i++) {
        render(1 / 60)
        calls += r.gl.info.render.calls
        const time = await wait()
        intervals.push(time - before)
        before = time
      }
      intervals.sort((a, b) => a - b)
      const ms = intervals.reduce((a, b) => a + b, 0) / n
      samples.push({
        label,
        n,
        fps: +(1000 / ms).toFixed(2),
        ms: +ms.toFixed(2),
        p95: +intervals[Math.floor(n * 0.95)].toFixed(2),
        p99: +intervals[Math.floor(n * 0.99)].toFixed(2),
        calls: Math.round(calls / n),
      })
    }
    for (let i = 0; i < 45; i++) {
      render(1 / 60)
      await wait()
    }
    await sample('Park', 150)
    advance(40 - l.elapsed)
    await sample('Smoke and asteroid', 180)
    advance(55 - l.elapsed)
    await sample('Final five', 300)
    await sample('Impact', 216)
    await sample('Rewind', 384)
    await sample('Respawn', 120)
    if (l.number !== 2 || l.phase !== 'playing') throw Error('Loop failed')
    l.discover()
    l.launch()
    await sample('Interception', 480)
    if (!l.finished) throw Error('Ending failed')
    return { gpu, preset: r.preset, samples }
  })
  console.log(JSON.stringify(info, null, 2))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
