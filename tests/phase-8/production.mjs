// Built game only. Interact through the DOM and inspect the browser's decoded audio.
import { chromium, firefox } from 'playwright-core'
import assert from 'node:assert/strict'
const origin = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
for (const engine of [chromium, firefox]) {
  const options =
    engine === chromium
      ? {
          executablePath: process.env.CHROME || '/usr/bin/google-chrome',
          args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
        }
      : { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } }
  const browser = await engine.launch(options)
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.goto(origin)
    await page.waitForSelector('#enter:visible')
    assert.equal(await page.evaluate(() => 'review' in window), false)
    await page.click('#enter')
    await page.keyboard.press('Space')
    await page.waitForSelector('#clock:visible')
    await page.keyboard.press('j')
    const clock = await page.innerText('#clock')
    assert.equal(await page.innerText('#overall'), '0%')
    assert.equal(await page.locator('#alternatives .unknown').count(), 3)
    const duration = await page.evaluate(async () => {
      const ctx = new OfflineAudioContext(1, 48000, 48000)
      const r = await fetch('./story.ogg')
      const bank = await ctx.decodeAudioData(await r.arrayBuffer())
      return bank.duration
    })
    assert.ok(duration > 60)
    assert.equal(await page.innerText('#clock'), clock)
    await page.locator('#choices button').filter({ hasText: 'Help the stranded family' }).click()
    await page.waitForFunction(() => document.querySelector('#objective').textContent.includes('Residential'))
    await page.waitForFunction(
      () => document.querySelector('#speech').innerText.includes('hell is that'),
      null,
      { timeout: 18000 },
    )
    assert.equal(await page.locator('#speech').isVisible(), true)
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('t60.memories.v1')))
    assert.ok(save.includes('sight'))
    await page.reload()
    await page.click('#openJournal')
    await page.click('#recallLines summary')
    assert.match(await page.innerText('#memories'), /hell is that/)
    assert.deepEqual(errors, [])
    console.log(
      engine.name(),
      browser.version(),
      duration,
      'PASS production selection, decode, subtitles, memory reload',
    )
  } finally {
    await browser.close()
  }
}
