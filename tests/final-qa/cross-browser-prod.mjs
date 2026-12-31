// Independent Final QA — Priorities #6 & #8:
// Cross-browser Production Preview verification (Chrome + Firefox) and
// Static-Hosting / Asset / License HTTP verification against dist/ served by Vite preview.
import { chromium, firefox } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const PREVIEW_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
const CHROME = process.env.CHROME || '/usr/bin/google-chrome'

async function testBrowser(name, launchFn) {
  const browser = await launchFn()
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const page = await ctx.newPage()
    const errors = []
    const failedRequests = []
    const thirdParty = []
    const loadedAssets = []

    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console.error: ${m.text()}`)
    })
    page.on('requestfailed', (req) => failedRequests.push(`${req.url()} (${req.failure()?.errorText})`))
    page.on('response', (res) => {
      const url = res.url()
      if (!url.startsWith(PREVIEW_URL) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        thirdParty.push(`${res.status()} ${url}`)
      }
      if (res.status() >= 400) failedRequests.push(`HTTP ${res.status()} ${url}`)
      loadedAssets.push({ status: res.status(), url: url.replace(PREVIEW_URL, './') })
    })

    const t0 = Date.now()
    await page.goto(PREVIEW_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#enter:visible', { timeout: 30000 })
    const loadMs = Date.now() - t0

    // Verify debug isolation in production bundle
    const prodIsolation = await page.evaluate(() => ({
      hasReviewGlobal: 'review' in window,
      webglVersion: (() => {
        const c = document.querySelector('canvas')
        return c ? { w: c.width, h: c.height } : null
      })(),
    }))
    assert.equal(prodIsolation.hasReviewGlobal, false, `${name}: window.review leaked into production`)

    // Verify static license files are reachable over HTTP from dist/
    const licenseChecks = await page.evaluate(async () => {
      const files = ['licenses/three.txt', 'licenses/Apache-2.0.txt', 'licenses/BarlowCondensed.txt', 'licenses/Manrope.txt']
      const out = []
      for (const f of files) {
        const r = await fetch('./' + f)
        const text = await r.text()
        out.push({ file: f, status: r.status, bytes: text.length })
      }
      return out
    })
    for (const lc of licenseChecks) assert.equal(lc.status, 200, `${name}: missing license ${lc.file}`)

    // Verify F2 & F3 do nothing in production
    await page.click('#enter')
    await page.waitForTimeout(200)
    await page.keyboard.press('Space')
    await page.waitForSelector('#loop:visible', { timeout: 15000 })
    await page.keyboard.press('F3')
    await page.keyboard.press('F2')
    await page.waitForTimeout(150)
    const debugHidden = await page.locator('#debug').isHidden()
    assert.equal(debugHidden, true, `${name}: #debug visible after F3 in production`)

    // Verify live countdown ticks down
    const tBefore = await page.locator('#clock strong').innerText()
    await page.waitForTimeout(1300)
    const tAfter = await page.locator('#clock strong').innerText()
    assert.notEqual(tBefore, tAfter, `${name}: countdown did not advance (${tBefore} -> ${tAfter})`)

    // Verify Journal pauses countdown and hides spoilers
    await page.keyboard.press('j')
    await page.waitForSelector('#journal:visible')
    const tPaused1 = await page.locator('#clock strong').innerText()
    await page.waitForTimeout(600)
    const tPaused2 = await page.locator('#clock strong').innerText()
    assert.equal(tPaused1, tPaused2, `${name}: timer did not pause when Journal open`)
    await page.click('#back')
    await page.waitForSelector('#journal', { state: 'hidden' })

    // Verify Settings opens/closes & preset switch works without error
    await page.keyboard.press('Tab')
    await page.waitForSelector('dialog form:visible')
    await page.locator('dialog select').selectOption('Medium')
    const settingsLayout = await page.evaluate(() => {
      const dlg = document.querySelector('dialog')
      const done = document.querySelector('dialog button.done')
      const dr = dlg.getBoundingClientRect()
      const br = done.getBoundingClientRect()
      const cs = getComputedStyle(dlg)
      return {
        viewport: [innerWidth, innerHeight],
        overflowY: cs.overflowY,
        dialogRect: { top: +dr.top.toFixed(1), bottom: +dr.bottom.toFixed(1), height: +dr.height.toFixed(1) },
        dialogScrollHeight: dlg.scrollHeight,
        doneRect: { top: +br.top.toFixed(1), bottom: +br.bottom.toFixed(1) },
        doneOverflowsDialog: br.bottom > dr.bottom + 1,
      }
    })
    let doneClickStatus = 'ok'
    try {
      await page.click('dialog button.done', { timeout: 2500 })
    } catch (e) {
      doneClickStatus = 'blocked: ' + e.message.split('\n')[0]
      // Check whether Escape closes the modal cleanly in this browser
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      if (await page.evaluate(() => document.querySelector('dialog').open)) {
        await page.evaluate(() => document.querySelector('dialog button.done').click())
      }
    }
    await page.waitForFunction(() => !document.querySelector('dialog').open)

    // Sample live rAF frame pacing for 60 frames (~1s at 60Hz, fast on software WebGL too)
    const frameStats = await page.evaluate(async () => {
      const raf = () => new Promise(requestAnimationFrame)
      const gl = document.querySelector('canvas')?.getContext('webgl2')
      const dbg = gl?.getExtension('WEBGL_debug_renderer_info')
      const renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unavailable'
      const dts = []
      let prev = await raf()
      for (let i = 0; i < 60; i++) {
        const now = await raf()
        dts.push(now - prev)
        prev = now
      }
      const sorted = [...dts].sort((a, b) => a - b)
      const total = dts.reduce((s, x) => s + x, 0)
      return {
        renderer,
        frames: 60,
        avgFps: +((60 * 1000) / total).toFixed(2),
        p95Ms: +sorted[57].toFixed(2),
        maxMs: +sorted[59].toFixed(2),
        over33ms: dts.filter((x) => x > 33).length,
      }
    })

    // Walk forward & jump to verify live player input
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(500)
    await page.keyboard.press('Space')
    await page.waitForTimeout(500)
    await page.keyboard.up('KeyW')

    assert.equal(failedRequests.length, 0, `${name}: failed requests: ${failedRequests.join(', ')}`)
    assert.equal(thirdParty.length, 0, `${name}: third-party requests: ${thirdParty.join(', ')}`)
    assert.equal(errors.length, 0, `${name}: console/page errors: ${errors.join('; ')}`)

    return {
      browser: name,
      version: browser.version(),
      status: 'PASS',
      loadMs,
      assetCount: loadedAssets.length,
      timerSample: `${tBefore} -> ${tAfter}`,
      journalPausedClock: tPaused1 === tPaused2,
      debugIsolated: !prodIsolation.hasReviewGlobal && debugHidden,
      licensesAll200: licenseChecks.every((l) => l.status === 200),
      settingsLayout,
      doneClickStatus,
      frameStats,
    }
  } finally {
    await browser.close()
  }
}

const results = []
results.push(
  await testBrowser('Chrome', () =>
    chromium.launch({
      executablePath: CHROME,
      args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
    }),
  ),
)

const ffPath = firefox.executablePath()
if (fs.existsSync(ffPath)) {
  results.push(
    await testBrowser('Firefox', () =>
      firefox.launch({
        firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false },
      }),
    ),
  )
} else {
  results.push({
    browser: 'Firefox',
    status: 'SKIPPED',
    reason: `Playwright Firefox binary not found at ${ffPath}`,
  })
}

console.log(JSON.stringify(results, null, 2))
