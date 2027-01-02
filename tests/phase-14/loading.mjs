// Pair local production builds. Fresh storage and HTTP cache on every navigation.
import { chromium, firefox } from 'playwright-core'
import assert from 'node:assert/strict'
const urls = {
  before: process.env.BASELINE_URL || 'http://127.0.0.1:4184/',
  final: process.env.PREVIEW_URL || 'http://127.0.0.1:4173/',
}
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
    const results = { before: [], final: [] }
    for (let i = 0; i < 4; i++)
      for (const key of i % 2 ? ['final', 'before'] : ['before', 'final']) {
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
        const errors = []
        page.on('pageerror', (e) => errors.push(e.message))
        page.on('response', (r) => {
          if (r.status() >= 400) errors.push(r.url())
        })
        await page.goto(urls[key], { waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => document.querySelector('#enter')?.getClientRects().length)
        const data = await page.evaluate(() => ({
          ready: Math.round(performance.now()),
          modelRequests: performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.glb'))
            .length,
          dev: 'review' in window,
          preload: document.querySelectorAll('link[rel=preload][href$=".glb"]').length,
        }))
        assert.deepEqual(errors, [])
        assert.equal(data.dev, false)
        assert.equal(data.preload, key === 'before' ? 0 : 3)
        assert.equal(data.modelRequests, 3)
        results[key].push(data.ready)
        await page.close()
      }
    console.log(engine.name(), JSON.stringify(results))
  } finally {
    await browser.close()
  }
}
