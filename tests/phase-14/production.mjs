// Live production clock at the reference resolution, with real keyboard input.
// No game hooks, captures, simulation seeks or developer overlays.
import { chromium, firefox } from 'playwright-core'
import assert from 'node:assert/strict'
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch(
    engine === chromium
      ? {
          executablePath: process.env.CHROME || '/usr/bin/google-chrome',
          args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
        }
      : { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } },
  )
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4173/')
    await page.waitForSelector('#enter:visible')
    const startup = await page.evaluate(() => {
      const models = performance
        .getEntriesByType('resource')
        .filter((r) => r.name.endsWith('.glb'))
        .map((r) => r.name.split('/').pop())
        .sort()
      const canvas = document.querySelector('canvas')
      return {
        models,
        preset: document.querySelector('select').value,
        ready: performance.now(),
        size: [canvas.width, canvas.height],
        dev: 'review' in window,
      }
    })
    console.log(engine.name(), browser.version(), startup)
    assert.deepEqual(startup.models, ['comet.glb', 'meridian.glb', 'sedan.glb'])
    assert.equal(startup.dev, false)
    assert.equal(startup.preset, 'High')
    assert.deepEqual(startup.size, [1440, 900])
    await page.click('#enter')
    await page.keyboard.press('Space')
    await page.waitForSelector('#clock:visible')
    await page.waitForTimeout(1000)
    await page.evaluate(() => {
      window.framesMs = []
      let last
      requestAnimationFrame(function sample(t) {
        if (last !== undefined) framesMs.push(t - last)
        last = t
        requestAnimationFrame(sample)
      })
    })
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    for (const direction of ['d', 'a', 'd', 'a']) {
      await page.keyboard.down(direction)
      await page.waitForTimeout(1300)
      await page.keyboard.up(direction)
      await page.waitForTimeout(1050)
    }
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    const playback = await page.evaluate(() => {
      const a = framesMs.sort((a, b) => a - b)
      return {
        n: a.length,
        fps: (1000 * a.length) / a.reduce((a, b) => a + b),
        p95: a[Math.ceil(0.95 * a.length) - 1],
        max: a.at(-1),
        slow: a.filter((d) => d > 25).length,
        clock: document.querySelector('#clock strong').textContent,
      }
    })
    console.log(engine.name(), JSON.stringify(playback))
    assert.ok(playback.n > 0)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
