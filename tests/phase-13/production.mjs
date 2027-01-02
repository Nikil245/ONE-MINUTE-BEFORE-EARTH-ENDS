// Production only. Seed discovery data in a fresh browser profile and
// observe real presentation and Web Audio without using the dev clock.
import assert from 'node:assert/strict'
import { chromium, firefox } from 'playwright-core'
for (const engine of [chromium, firefox]) {
  if (process.env.ENGINE && engine.name() !== process.env.ENGINE) continue
  const browser = await engine.launch(
    engine === chromium
      ? {
          executablePath: process.env.CHROME || '/usr/bin/google-chrome',
          args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
        }
      : { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } },
  )
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addInitScript(() => {
      localStorage.setItem(
        't60.progress.v1',
        JSON.stringify({ version: 2, number: 2, clues: ['4917'], endings: ['humanity', 'break-loop'] }),
      )
      window.track = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (when, offset, ...args) {
        if (Math.abs(this.buffer?.duration - 12) < 0.005)
          track.push({ node: this, epoch: when - offset, offset })
        return start.call(this, when, offset, ...args)
      }
    })
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4173/')
    await page.waitForSelector('#enter:visible')
    assert.equal(await page.evaluate(() => 'review' in window), false)
    const save = () => page.evaluate(() => localStorage.getItem('t60.progress.v1'))
    const prior = await save()
    await page.click('#openJournal')
    if (await page.isVisible('#timeline')) await page.click('#switchBook')
    for (const title of ['Humanity saved', 'Break the Loop']) {
      await page.evaluate(() => {
        window.track.length = 0
        window.times = []
        let last, begin
        const sample = (now) => {
          if (document.querySelector('#shorten').getClientRects().length || begin !== undefined) {
            begin ??= now
            const t = (now - begin) / 1000
            if (last !== undefined) times.push([t, now - last])
            last = now
            if (t >= 11.98 || document.querySelector('dialog').open) return
          }
          requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      })
      await page.getByRole('button', { name: 'Watch ' + title, exact: true }).click()
      await page.waitForSelector('#shorten:visible')
      assert.ok(await page.isHidden('#clock'))
      await page.waitForFunction(() => track.length > 0, null, { timeout: 7500 })
      if (title === 'Break the Loop') {
        await page.waitForSelector('#caption:visible')
        await page.waitForFunction(
          () => document.querySelector('#caption').innerText.includes('OFFLINE'),
          null,
          { timeout: 45000 },
        )
        await page.keyboard.press('Space')
      }
      await page.waitForSelector('#journal:visible')
      const stats = await page.evaluate(() => {
        function measure(a, b) {
          const dt = times
            .filter(([t]) => t >= a && t < b)
            .map((p) => p[1])
            .sort((a, b) => a - b)
          const round = (x) => Math.round(10 * x) / 10
          return {
            fps: round((1000 * dt.length) / dt.reduce((a, b) => a + b, 0)),
            frames: dt.length,
            p95: round(dt[Math.floor(0.95 * dt.length)]),
            worst: round(dt.at(-1)),
            over25: dt.filter((d) => d > 25).length,
          }
        }
        const gl = document.querySelector('canvas').getContext('webgl2')
        const ext = gl?.getExtension('WEBGL_debug_renderer_info')
        return {
          gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'masked',
          offsets: track.map((t) => t.offset),
          full: measure(0, 12),
          segments: [
            [0, 2],
            [2, 5.2],
            [5.2, 6],
            [6, 8],
            [8, 10],
            [10, 12],
          ].map(([a, b]) => measure(a, b)),
        }
      })
      console.log(engine.name(), browser.version(), title, JSON.stringify(stats))
      assert.ok(stats.full.frames > 0)
      assert.equal(await save(), prior)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
