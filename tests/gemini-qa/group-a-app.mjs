// TEST GROUP A — Application startup, menu, intro, settings, presets, and errors.
import assert from 'node:assert/strict'
import {
  DEFAULT_URL,
  DEFAULT_PREVIEW_URL,
  launchBrowser,
  createSession,
  getEnvironmentInfo,
  createSuite,
  writeJsonReport,
} from './harness.mjs'

export async function runGroupA({ url = DEFAULT_URL, previewUrl = null } = {}) {
  const suite = createSuite('Group A: Application')
  const browser = await launchBrowser()
  let envInfo = null

  try {
    const { page, telemetry } = await createSession(browser)

    await suite.test('A1', 'Application starts, loads assets, and presents Main Menu', async () => {
      const t0 = Date.now()
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#enter:visible', { timeout: 25000 })
      const loadMs = Date.now() - t0
      envInfo = await getEnvironmentInfo(page)

      const ui = await page.evaluate(() => ({
        titleVisible: !document.querySelector('#title').hidden,
        loaderHidden: document.querySelector('#loader').hidden,
        enterVisible: !document.querySelector('#enter').hidden,
        canvasSize: {
          w: document.querySelector('canvas')?.width ?? 0,
          h: document.querySelector('canvas')?.height ?? 0,
        },
        stageText: document.querySelector('#stage')?.textContent,
        percentText: document.querySelector('#percent')?.textContent,
        mode: window.review?.control?.mode ?? null,
        assetsCount: window.review?.k?.assets?.count ?? null,
      }))

      assert.equal(ui.titleVisible, true, 'Title overlay should be visible')
      assert.equal(ui.loaderHidden, true, 'Loader should be hidden once ready')
      assert.equal(ui.enterVisible, true, 'Enter City button should be visible')
      assert.ok(ui.canvasSize.w > 0 && ui.canvasSize.h > 0, 'WebGL canvas must have non-zero size')
      assert.equal(ui.mode, 'title', 'Explorer mode should start in title')
      assert.equal(ui.assetsCount, 14, 'All 14 asset load jobs should complete')
      return { loadMs, ui, env: envInfo }
    })

    await suite.test('A2', 'Settings modal opens/closes from title and persists preferences', async () => {
      await page.locator('#settings').click()
      await page.waitForSelector('dialog[open]')
      await page.locator('#sound').uncheck()
      await page.locator('input[aria-label="Mouse sensitivity"]').fill('1.3')
      await page.locator('.done').click()
      await page.waitForFunction(() => !document.querySelector('dialog').open)

      const savedAfterDone = await page.evaluate(() => ({
        storage: JSON.parse(localStorage.getItem('t60.settings')),
        audioLabel: document.querySelector('#audio span').textContent,
      }))
      assert.equal(savedAfterDone.storage.sound, false)
      assert.equal(savedAfterDone.storage.sensitivity, 1.3)
      assert.equal(savedAfterDone.audioLabel, 'Sound off')

      // Re-enable sound via title footer button and test Escape close on dialog
      await page.locator('#audio').click()
      await page.locator('#settings').click()
      await page.waitForSelector('dialog[open]')
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('dialog').open)

      const savedAfterAudio = await page.evaluate(() => JSON.parse(localStorage.getItem('t60.settings')))
      assert.equal(savedAfterAudio.sound, true)
      return savedAfterAudio
    })

    await suite.test('A3', 'Enter City starts 8-second cinematic intro and settles into walk mode', async () => {
      await page.locator('#enter').click()
      await page.waitForTimeout(300)
      const early = await page.evaluate(() => ({
        titleHidden: document.querySelector('#title').hidden,
        skipVisible: !document.querySelector('#skip').hidden,
        mode: window.review.control.mode,
        eyeY: window.review.renderer.camera.position.y,
        heroVisible: window.review.hero.root.visible,
      }))
      assert.equal(early.titleHidden, true)
      assert.equal(early.skipVisible, true)
      assert.equal(early.mode, 'intro')
      assert.ok(early.eyeY > 40, `Expected high opening altitude, got ${early.eyeY}`)
      assert.equal(early.heroVisible, true, 'Protagonist should be visible during fly-in')

      await page.waitForFunction(() => window.review.control.mode === 'walk', null, { timeout: 11000 })
      await page.waitForTimeout(200)
      const settled = await page.evaluate(() => ({
        mode: window.review.control.mode,
        skipHidden: document.querySelector('#skip').hidden,
        grounded: window.review.physics.grounded,
        feet: window.review.physics.feet.toArray(),
        eye: window.review.renderer.camera.position.toArray(),
      }))
      assert.equal(settled.mode, 'walk')
      assert.equal(settled.skipHidden, true)
      assert.equal(settled.grounded, true)
      assert.ok(settled.eye[1] > 1.8 && settled.eye[1] < 2.25, `Unexpected resting eye Y: ${settled.eye[1]}`)
      return { early, settled }
    })

    await suite.test('A4', 'Graphics presets (Low, Medium, High) reconfigure renderer cleanly', async () => {
      const states = {}
      for (const preset of ['Low', 'Medium', 'High']) {
        await page.keyboard.press('Tab')
        await page.waitForSelector('dialog[open]')
        await page.locator('select').selectOption(preset)
        await page.locator('.done').click()
        await page.waitForFunction(() => !document.querySelector('dialog').open)
        await page.waitForTimeout(250)
        states[preset] = await page.evaluate(() => {
          const r = window.review.renderer
          return {
            presetStored: JSON.parse(localStorage.getItem('t60.settings')).preset,
            shadowMapSize: r.sun.shadow.mapSize.x,
            bloomEnabled: r.bloom.enabled,
            contactQuality: r.contact.uniforms.quality.value,
            pixelRatio: r.gl.getPixelRatio(),
          }
        })
      }
      assert.equal(states.Low.shadowMapSize, 1024)
      assert.equal(states.Low.bloomEnabled, false)
      assert.equal(states.Low.contactQuality, 0)
      assert.equal(states.Medium.shadowMapSize, 2048)
      assert.equal(states.Medium.bloomEnabled, true)
      assert.equal(states.Medium.contactQuality, 0)
      assert.equal(states.High.shadowMapSize, 4096)
      assert.equal(states.High.bloomEnabled, true)
      assert.equal(states.High.contactQuality, 1)
      return states
    })

    await suite.test('A5', 'Settings modal pauses input/F3 and restores controls on close', async () => {
      await page.keyboard.press('F3')
      await page.waitForTimeout(600)
      const debugVisibleBefore = await page.evaluate(() => !document.querySelector('#debug').hidden)
      assert.equal(debugVisibleBefore, true, 'F3 should show diagnostics overlay')

      await page.keyboard.press('Tab')
      await page.waitForSelector('dialog[open]')
      const lockedDuringModal = await page.evaluate(() => window.review.control.locked)
      assert.equal(lockedDuringModal, true, 'Explorer must be locked while settings dialog is open')
      // Pressing F3 while dialog is open should NOT toggle debug overlay
      await page.keyboard.press('F3')
      const debugStillVisible = await page.evaluate(() => !document.querySelector('#debug').hidden)
      assert.equal(debugStillVisible, true, 'F3 should be ignored while settings modal is open')

      await page.locator('.close').click()
      await page.waitForFunction(() => !document.querySelector('dialog').open)
      // HTMLDialogElement queues the 'close' event asynchronously after flipping .open
      await page.waitForFunction(() => window.review.control.locked === false, null, { timeout: 1000 })
      const unlockedAfterModal = await page.evaluate(() => window.review.control.locked)
      assert.equal(unlockedAfterModal, false, 'Explorer must unlock after settings closes')
      // Turn F3 back off
      await page.keyboard.press('F3')
      const debugHiddenAfter = await page.evaluate(() => document.querySelector('#debug').hidden)
      assert.equal(debugHiddenAfter, true)
      return { lockedDuringModal, unlockedAfterModal }
    })

    await suite.test('A6', 'Cinematic intro can be skipped with both Space and Enter', async () => {
      const skipResults = {}
      // On a fresh profile Enter selects New Story. Verify the Phase 10
      // opening first, then check both original fly-in skips on Continue.
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#newStory:visible', { timeout: 25000 })
      await page.keyboard.press('Enter')
      await page.waitForSelector('#film:visible')
      assert.equal(await page.isHidden('#clock'), true)
      await page.keyboard.press('Space')
      await page.waitForSelector('#chapterCard:visible')
      assert.equal(await page.evaluate(() => window.review.game.clock.remaining), 60)
      for (const skipKey of ['Space', 'Enter']) {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.waitForSelector('#enter:visible', { timeout: 25000 })
        // Verify sensitivity preference persisted across reload
        const persistedSens = await page.locator('input[aria-label="Mouse sensitivity"]').inputValue()
        assert.equal(persistedSens, '1.3', 'Sensitivity preference should persist across reloads')

        await page.keyboard.press('Enter')
        await page.waitForTimeout(250)
        const modeDuringIntro = await page.evaluate(() => window.review.control.mode)
        assert.equal(modeDuringIntro, 'intro', 'Enter from title should start intro')

        await page.keyboard.press(skipKey)
        await page.waitForTimeout(200)
        const afterSkip = await page.evaluate(() => ({
          mode: window.review.control.mode,
          feet: window.review.physics.feet.toArray(),
          grounded: window.review.physics.grounded,
          eye: window.review.renderer.camera.position.toArray(),
        }))
        assert.equal(afterSkip.mode, 'walk', `${skipKey} should skip intro to walk mode`)
        assert.equal(afterSkip.grounded, true)
        assert.ok(Math.abs(afterSkip.feet[2] - 6.9) < 0.05)
        skipResults[skipKey] = afterSkip
      }
      // Reset sensitivity back to default 1 for cleanliness
      await page.evaluate(() => localStorage.removeItem('t60.settings'))
      return skipResults
    })

    await suite.test('A7', 'Zero unexpected console errors, page errors, failed or third-party asset requests', async () => {
      assert.deepEqual(telemetry.consoleErrors, [], `Console errors: ${telemetry.consoleErrors.join('; ')}`)
      assert.deepEqual(telemetry.pageErrors, [], `Page errors: ${telemetry.pageErrors.join('; ')}`)
      assert.deepEqual(telemetry.failedResponses, [], `Failed HTTP responses: ${JSON.stringify(telemetry.failedResponses)}`)
      assert.deepEqual(telemetry.failedRequests, [], `Failed requests: ${JSON.stringify(telemetry.failedRequests)}`)
      assert.deepEqual(telemetry.externalRequests, [], `Unexpected third-party requests: ${JSON.stringify(telemetry.externalRequests)}`)
      return {
        consoleWarnings: telemetry.consoleWarnings,
        errorsChecked: 0,
      }
    })

    if (previewUrl) {
      await suite.test('A8', 'Production preview build runs cleanly with window.review stripped', async () => {
        const previewSession = await createSession(browser)
        try {
          const p = previewSession.page
          await p.goto(previewUrl, { waitUntil: 'domcontentloaded' })
          await p.waitForSelector('#enter:visible', { timeout: 25000 })
          await p.locator('#enter').click()
          await p.waitForTimeout(400)
          await p.keyboard.press('Space')
          await p.keyboard.press('F3')
          await p.waitForTimeout(800)
          const prod = await p.evaluate(() => ({
            hasReview: typeof window.review !== 'undefined',
            titleHidden: document.querySelector('#title').hidden,
            debugHidden: document.querySelector('#debug').hidden,
            running: !document.querySelector('#clock').hidden,
          }))
          assert.equal(prod.hasReview, false, 'Production build must strip window.review')
          assert.equal(prod.titleHidden, true)
          assert.equal(prod.debugHidden, true, 'Production must ignore F3')
          assert.equal(prod.running, true, 'The countdown must still be running after launch')
          assert.deepEqual(previewSession.telemetry.consoleErrors, [])
          assert.deepEqual(previewSession.telemetry.pageErrors, [])
          assert.deepEqual(previewSession.telemetry.failedResponses, [])
          assert.deepEqual(previewSession.telemetry.failedRequests, [])
          assert.deepEqual(previewSession.telemetry.externalRequests, [])
          return prod
        } finally {
          await previewSession.context.close()
        }
      })
    } else {
      suite.skip('A8', 'Production preview smoke test', 'T60_PREVIEW_URL not provided for this invocation')
    }
  } finally {
    await browser.close()
  }

  return { env: envInfo, ...suite.summary() }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Running Test Group A (Application)...')
  const previewUrl = process.env.T60_PREVIEW_URL || (process.env.WITH_PREVIEW ? DEFAULT_PREVIEW_URL : null)
  const report = await runGroupA({ url: DEFAULT_URL, previewUrl })
  if (process.env.OUT_JSON) await writeJsonReport(process.env.OUT_JSON, report)
  console.log(`Group A complete: ${report.passed}/${report.total} passed, ${report.failed} failed, ${report.skipped} skipped`)
  if (report.failed > 0) process.exitCode = 1
}

