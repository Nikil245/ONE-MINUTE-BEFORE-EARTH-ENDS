// Real-time, built app only. The first nonempty cue is at 2.55 seconds.
// Measure presentation through the first frame of the prologue card.
import assert from 'node:assert/strict'
import { chromium, firefox } from 'playwright-core'
import { readFileSync } from 'node:fs'
const cues = JSON.parse(readFileSync('src/opening/cues.json'))
for (const engine of [chromium, firefox]) {
  if (process.env.ENGINE && process.env.ENGINE !== engine.name()) continue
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
      if (r.status() >= 400 || r.url().endsWith('.mp4')) errors.push(r.url())
    })
    await page.addInitScript(() => {
      window.stems = []
      const original = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (when, offset, ...rest) {
        if (Math.abs(this.buffer?.duration - 45) < 0.01)
          window.stems.push({ node: this, epoch: when - offset })
        return original.call(this, when, offset, ...rest)
      }
    })
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4173/')
    await page.waitForSelector('#newStory:visible')
    assert.equal(await page.evaluate(() => 'review' in window), false)
    await page.evaluate(() =>
      document
        .querySelector('#newStory')
        .addEventListener('click', () => (window.begin = performance.now()), { once: true }),
    )
    await page.click('#newStory')
    const stats = await page.evaluate(async () => {
      const el = (id) => document.getElementById(id)
      const raf = () => new Promise(requestAnimationFrame)
      const deltas = [],
        lines = []
      let last = '',
        countdown = false
      const start = window.begin
      let now = start
      while (!el('film').hidden && now - start < 55000) {
        const previous = now
        now = await raf()
        deltas.push(now - previous)
        const text = el('titles').getAttribute('aria-label')
        if (text && last !== text) {
          const stem = window.stems.at(-1)
          lines.push({ text, ms: Math.round(now - start), age: stem?.node.context.currentTime - stem?.epoch })
        }
        last = text
        if (el('clock').getClientRects().length) countdown = true
      }
      const duration = now - start
      deltas.sort((a, b) => a - b)
      return {
        countdown,
        lines,
        frames: deltas.length,
        duration,
        meanFPS: (1000 * deltas.length) / duration,
        p95: deltas[Math.floor(deltas.length * 0.95)],
        max: deltas.at(-1),
        stalls: deltas.filter((d) => d > 33.5).length,
      }
    })
    const { lines, ...timing } = stats
    const skew = lines.map((l, i) => Math.round(1000 * (l.age - cues[i].start)))
    console.log(engine.name(), browser.version(), timing, 'cue skew ms', skew)
    assert.ok(skew.every((delta) => Math.abs(delta) < 180))
    assert.deepEqual(
      lines.map((l) => l.text),
      cues.map((c) => c.text),
    )
    assert.equal(stats.countdown, false)
    assert.ok(stats.duration >= 44900 && stats.duration < 48000)
    await page.waitForSelector('#chapterCard:visible')
    await page.waitForSelector('#clock:visible')
    assert.equal(await page.innerText('#clock strong'), '01:00')
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('t60.campaign.v1')))
    assert.equal(save.chapter, 0)
    assert.equal(save.total, 1)
    assert.deepEqual(save.endings, [])
    assert.deepEqual(errors, [])
    console.log('PASS New Story playback, all ten cues, full minute, no unlocks or MP4 requests')
  } finally {
    await browser.close()
  }
}
