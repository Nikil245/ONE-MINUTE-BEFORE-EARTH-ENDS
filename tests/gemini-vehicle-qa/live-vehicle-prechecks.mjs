import { gameplay } from './gameplay.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const DEFAULT_URL = process.env.T60_URL || 'http://127.0.0.1:5173/'
const CHROME_PATH = process.env.CHROME || '/usr/bin/google-chrome'

export async function runLiveVehiclePrechecks({ url = DEFAULT_URL } = {}) {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
  })

  const results = []
  const errors = []
  const warnings = []
  const pass = (id, title, details) => {
    results.push({ id, title, status: 'PASS', details })
    console.log(`  [PASS] ${id} ${title}`)
  }
  const fail = (id, title, err) => {
    const message = err?.message || String(err)
    results.push({ id, title, status: 'FAIL', error: message })
    console.error(`  [FAIL] ${id} ${title}: ${message}`)
  }

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
      if (m.type() === 'warning') warnings.push(m.text())
    })
    page.on('response', (r) => {
      if (!r.ok() && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
    })

    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#enter:visible', { timeout: 25000 })
    await page.locator('#enter').click()
    await page.waitForTimeout(250)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.review?.control?.mode === 'walk', null, { timeout: 5000 })

    // Precheck 1: Verify Comet chassis and world placement near Central Park
    try {
      const cometCollider = await page.evaluate(() => {
        const hits = []
        window.review.physics.world.forEachCollider((col) => {
          const t = col.translation()
          if (Math.abs(t.x) < 1 && Math.abs(t.z + 21.62) < 0.5 && t.y > 0.2) {
            const he = col.shape.halfExtents
            const model = window.review.k.assets.cars.comet
            const roof = model.getObjectByName('BodyPaint').geometry.boundingBox.max.y
            if (!col.parent()?.isCcdEnabled() || !col.parent().isDynamic()) throw Error('Missing CCD body')
            hits.push({
              roof,
              yaw: 2 * Math.atan2(col.rotation().y, col.rotation().w),
              height: he?.y * 2,
              pos: [+t.x.toFixed(3), +t.y.toFixed(4), +t.z.toFixed(3)],
              halfExtents: he ? [+he.x.toFixed(3), +he.y.toFixed(4), +he.z.toFixed(3)] : null,
            })
          }
        })
        return hits
      })
      assert.equal(
        cometCollider.length,
        1,
        `Expected 1 Comet collider near (0, -21.62), found ${cometCollider.length}`,
      )
      const [body] = cometCollider
      assert.ok(Math.abs(body.roof - 1.256) < 1e-5 && Math.abs(body.height + 0.18 - body.roof) < 1e-5)
      assert.ok(Math.abs(body.yaw - 0.025) < 1e-6)
      assert.deepEqual(body.pos, [0, 0.718, -21.62])
      assert.deepEqual(body.halfExtents, [2.345, 0.538, 1.028])
      pass(
        'PRE-01',
        'Red Comet coupe collider verified at (0, 0.718, -21.62) with 4.69 x 1.076 x 2.056 m extents',
        cometCollider[0],
      )
    } catch (e) {
      fail('PRE-01', 'Red Comet coupe collider verified at (0, 0.718, -21.62)', e)
    }

    // Precheck 2: Verify player can reach Comet driver-door alignment zone cleanly from Central Park
    try {
      const approach = await page.evaluate(() => {
        const { control: c, physics: p, pause } = window.review
        pause(true)
        c.reset()
        p.feet.set(0, 0.171, -17.5)
        p.previous.copy(p.feet)
        p.player.setTranslation({ x: 0, y: 1.051, z: -17.5 }, true)
        p.world.step()
        c.focus.set(0, 1.647, -17.5)
        c.keys.add('KeyW')
        for (let i = 0; i < 90; i++) c.update(1 / 60, i / 60)
        c.keys.clear()
        const distToDriverDoor = Math.hypot(p.feet.x - 0.024, p.feet.z - -20.64)
        return {
          feet: p.feet.toArray().map((n) => +n.toFixed(3)),
          grounded: p.grounded,
          distToDriverDoor: +distToDriverDoor.toFixed(3),
        }
      })
      assert.equal(approach.grounded, true)
      assert.ok(
        approach.distToDriverDoor < 0.6,
        `Expected player to reach within 0.6 m of driver door, got ${approach.distToDriverDoor} m`,
      )
      pass('PRE-02', 'Protagonist reaches Comet driver-door alignment zone cleanly and grounded', approach)
    } catch (e) {
      fail('PRE-02', 'Protagonist reaches Comet driver-door alignment zone cleanly', e)
    }

    // Precheck 3: Verify existing F2 free-camera KeyE ascend still works cleanly (pre-Phase 3 baseline)
    try {
      await page.evaluate(() => window.review.pause(false))
      await page.keyboard.press('r')
      await page.waitForTimeout(150)
      await page.keyboard.press('F2')
      const yBefore = await page.evaluate(() => window.review.renderer.camera.position.y)
      await page.keyboard.down('e')
      await page.waitForTimeout(300)
      await page.keyboard.up('e')
      const yAfter = await page.evaluate(() => window.review.renderer.camera.position.y)
      await page.keyboard.press('F2')
      assert.ok(yAfter > yBefore + 1.5, `F2 free cam E-ascend failed: ${yBefore} -> ${yAfter}`)
      pass('PRE-03', 'Existing F2 free-camera KeyE ascend baseline verified prior to Phase 3 binding', {
        yBefore: +yBefore.toFixed(2),
        yAfter: +yAfter.toFixed(2),
      })
    } catch (e) {
      fail('PRE-03', 'Existing F2 free-camera KeyE ascend baseline verified', e)
    }

    const checks = await page.evaluate(gameplay)
    for (const [id, title, ok, details] of checks) {
      if (ok) pass(id, title, details)
      else fail(id, title, JSON.stringify(details) ?? 'Assertion failed')
    }
    assert.equal(new Set(checks.map(([id]) => id)).size, 43)
    // Precheck 4: Verify zero errors/failed requests during live Comet prechecks
    try {
      assert.deepEqual(errors, [])
      assert.deepEqual(warnings, [])
      pass('PRE-04', 'Zero console warnings or console/page/network errors during live vehicle prechecks', {
        errorCount: 0,
      })
    } catch (e) {
      fail('PRE-04', 'Zero console warnings or console/page/network errors during live vehicle prechecks', e)
    }
  } finally {
    await browser.close()
  }

  return {
    name: 'Live Vehicle Prechecks + Gameplay regression matrix',
    total: results.length,
    passed: results.filter((r) => r.status === 'PASS').length,
    failed: results.filter((r) => r.status === 'FAIL').length,
    pending: results.filter((r) => r.status === 'PENDING').length,
    results,
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Running Live Vehicle Prechecks & Gameplay Matrix...')
  const report = await runLiveVehiclePrechecks({ url: DEFAULT_URL })
  console.log(`Live Prechecks: ${report.passed} passed, ${report.failed} failed, ${report.pending} pending`)
  if (report.failed > 0) process.exitCode = 1
}
