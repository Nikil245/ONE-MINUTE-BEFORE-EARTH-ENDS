// TEST GROUP B — Protagonist spawn, grounding, gaits, normalization, jumping, reset, focus loss.
import assert from 'node:assert/strict'
import {
  DEFAULT_URL,
  launchBrowser,
  createSession,
  getEnvironmentInfo,
  enterCityAndSkipIntro,
  createSuite,
  writeJsonReport,
} from './harness.mjs'

export async function runGroupB({ url = DEFAULT_URL } = {}) {
  const suite = createSuite('Group B: Character')
  const browser = await launchBrowser()
  let envInfo = null

  try {
    const { page, telemetry } = await createSession(browser)
    await enterCityAndSkipIntro(page, url)
    envInfo = await getEnvironmentInfo(page)

    await suite.test('B1', 'Protagonist spawns at fountain with expected rig, heading, and grounding', async () => {
      const info = await page.evaluate(() => {
        const { physics: p, hero: h } = window.review
        const skel = [...h.skeletons][0]
        return {
          feet: p.feet.toArray(),
          grounded: p.grounded,
          speed: p.speed,
          heading: h.root.rotation.y,
          visible: h.root.visible,
          triangles: h.triangles,
          joints: skel?.bones?.length ?? 0,
          state: h.motion.state,
          activeClip: h.motion.active,
        }
      })
      assert.ok(Math.abs(info.feet[0]) < 0.01, `Expected X≈0, got ${info.feet[0]}`)
      assert.ok(Math.abs(info.feet[1] - 0.171) < 0.025, `Expected Y≈0.171, got ${info.feet[1]}`)
      assert.ok(Math.abs(info.feet[2] - 6.9) < 0.01, `Expected Z≈6.9, got ${info.feet[2]}`)
      assert.equal(info.grounded, true)
      assert.equal(info.visible, true)
      assert.equal(info.triangles, 48913)
      assert.equal(info.joints, 23)
      assert.ok(Math.abs(info.heading - Math.PI) < 0.01)
      assert.equal(info.state, 'IDLE')
      return info
    })

    await suite.test('B2', 'Character remains grounded and stationary while idle', async () => {
      const idleCheck = await page.evaluate(() => {
        const { control: c, physics: p, hero: h, pause } = window.review
        pause(true)
        c.reset()
        const start = p.feet.toArray()
        let ungroundedFrames = 0
        let maxSpeed = 0
        let maxDrift = 0
        for (let i = 0; i < 180; i++) {
          c.update(1 / 60, i / 60)
          if (!p.grounded) ungroundedFrames++
          maxSpeed = Math.max(maxSpeed, p.speed)
          const drift = Math.hypot(p.feet.x - start[0], p.feet.y - start[1], p.feet.z - start[2])
          maxDrift = Math.max(maxDrift, drift)
        }
        return {
          ungroundedFrames,
          maxSpeed,
          maxDrift,
          state: h.motion.state,
          end: p.feet.toArray(),
        }
      })
      assert.equal(idleCheck.ungroundedFrames, 0, 'Character must remain grounded when idle')
      assert.ok(idleCheck.maxSpeed < 0.001, `Unexpected idle speed: ${idleCheck.maxSpeed}`)
      assert.ok(idleCheck.maxDrift < 0.005, `Unexpected idle drift: ${idleCheck.maxDrift}`)
      assert.equal(idleCheck.state, 'IDLE')
      return idleCheck
    })

    await suite.test('B3', 'Walk (Ctrl and C), Jog (WASD), and Sprint (Shift) match target speeds and states', async () => {
      const gaits = await page.evaluate(() => {
        const { control: c, physics: p, hero: h } = window.review
        function runGait(codes, ticks = 90) {
          c.reset()
          // Move south (+Z) on clear park path away from fountain
          c.keys.clear()
          for (const code of codes) c.keys.add(code)
          const speeds = []
          const states = new Set()
          for (let i = 0; i < ticks; i++) {
            c.update(1 / 60, i / 60)
            if (i >= ticks - 30) speeds.push(p.speed)
            states.add(h.motion.state)
          }
          const avg = speeds.reduce((a, b) => a + b, 0) / speeds.length
          const min = Math.min(...speeds)
          const max = Math.max(...speeds)
          return { avg: +avg.toFixed(4), min: +min.toFixed(4), max: +max.toFixed(4), state: h.motion.state, states: [...states] }
        }
        return {
          walkCtrl: runGait(['ControlLeft', 'KeyS']),
          walkC: runGait(['KeyC', 'KeyS']),
          jogS: runGait(['KeyS']),
          jogA: runGait(['KeyA'], 60),
          jogD: runGait(['KeyD'], 60),
          sprintLeftShift: runGait(['ShiftLeft', 'KeyS'], 100),
          sprintRightShift: runGait(['ShiftRight', 'KeyS'], 100),
          ctrlOverridesShift: runGait(['ControlLeft', 'ShiftLeft', 'KeyS']),
          opposingKeysCancel: runGait(['KeyW', 'KeyS'], 45),
        }
      })

      assert.ok(Math.abs(gaits.walkCtrl.avg - 1.8) < 0.05, `Walk Ctrl speed: ${gaits.walkCtrl.avg}`)
      assert.equal(gaits.walkCtrl.state, 'WALK')
      assert.ok(Math.abs(gaits.walkC.avg - 1.8) < 0.05, `Walk C speed: ${gaits.walkC.avg}`)
      assert.equal(gaits.walkC.state, 'WALK')
      assert.ok(Math.abs(gaits.jogS.avg - 3.8) < 0.05, `Jog speed: ${gaits.jogS.avg}`)
      assert.equal(gaits.jogS.state, 'RUN')
      assert.ok(Math.abs(gaits.sprintLeftShift.avg - 6.8) < 0.06, `Sprint LeftShift: ${gaits.sprintLeftShift.avg}`)
      assert.equal(gaits.sprintLeftShift.state, 'SPRINT')
      assert.ok(Math.abs(gaits.sprintRightShift.avg - 6.8) < 0.06, `Sprint RightShift: ${gaits.sprintRightShift.avg}`)
      assert.ok(Math.abs(gaits.ctrlOverridesShift.avg - 1.8) < 0.05, 'Walk modifier should take precedence over Shift')
      assert.ok(gaits.opposingKeysCancel.avg < 0.01, 'Opposing W+S keys should cancel to zero speed')
      return gaits
    })

    await suite.test('B4', 'Diagonal movement is normalized across Walk, Jog, and Sprint', async () => {
      const diag = await page.evaluate(() => {
        const { control: c, physics: p } = window.review
        // Place in open downtown intersection (0, -78) clear of parked vehicles/curbs in all diagonals
        function placeOpen() {
          c.reset()
          p.feet.set(0, 0.021, -78)
          p.previous.copy(p.feet)
          p.player.setTranslation({ x: 0, y: 0.901, z: -78 }, true)
          p.world.step()
          c.update(1 / 60, 0)
        }
        function measure(codes) {
          placeOpen()
          c.keys.clear()
          for (const k of codes) c.keys.add(k)
          for (let i = 0; i < 60; i++) c.update(1 / 60, i / 60)
          return +p.speed.toFixed(4)
        }
        return {
          walkWD: measure(['ControlLeft', 'KeyW', 'KeyD']),
          walkSA: measure(['KeyC', 'KeyS', 'KeyA']),
          jogWD: measure(['KeyW', 'KeyD']),
          jogWA: measure(['KeyW', 'KeyA']),
          jogSD: measure(['KeyS', 'KeyD']),
          jogSA: measure(['KeyS', 'KeyA']),
          sprintWD: measure(['ShiftLeft', 'KeyW', 'KeyD']),
          sprintSA: measure(['ShiftLeft', 'KeyS', 'KeyA']),
        }
      })
      for (const [label, actual, expected] of [
        ['walkWD', diag.walkWD, 1.8],
        ['walkSA', diag.walkSA, 1.8],
        ['jogWD', diag.jogWD, 3.8],
        ['jogWA', diag.jogWA, 3.8],
        ['jogSD', diag.jogSD, 3.8],
        ['jogSA', diag.jogSA, 3.8],
        ['sprintWD', diag.sprintWD, 6.8],
        ['sprintSA', diag.sprintSA, 6.8],
      ]) {
        assert.ok(Math.abs(actual - expected) < 0.08, `${label}: expected ${expected}, got ${actual}`)
      }
      return diag
    })

    await suite.test('B5', 'Frame-rate independence across 30 Hz, 60 Hz, and 144 Hz simulated clocks', async () => {
      const rates = await page.evaluate(() => {
        const { control: c, physics: p } = window.review
        const out = []
        for (const hz of [30, 60, 144]) {
          c.reset()
          const stepFor = (codes, sec) => {
            c.keys.clear()
            for (const code of codes) c.keys.add(code)
            for (let i = 0; i < Math.round(sec * hz); i++) c.update(1 / hz, i / hz)
            return { speed: +p.speed.toFixed(4), feet: p.feet.toArray().map((n) => +n.toFixed(4)) }
          }
          const walk = stepFor(['KeyC', 'KeyS'], 1.0)
          const jog = stepFor(['KeyS'], 1.0)
          const sprint = stepFor(['ShiftLeft', 'KeyS'], 1.0)
          out.push({ hz, walk: walk.speed, jog: jog.speed, sprint: sprint.speed, end: sprint.feet })
        }
        return out
      })
      const base = rates[1]
      for (const r of rates) {
        const delta = Math.hypot(r.end[0] - base.end[0], r.end[1] - base.end[1], r.end[2] - base.end[2])
        assert.ok(delta < 0.05, `Route endpoint diverged at ${r.hz} Hz by ${delta.toFixed(4)} m`)
      }
      return rates
    })

    await suite.test('B6', 'Jumping, landing, repeated jumping, and mid-air jump prevention', async () => {
      const jumpReport = await page.evaluate(() => {
        const { control: c, physics: p, hero: h } = window.review
        c.reset()
        const baseY = p.feet.y
        const jumps = []
        for (let j = 0; j < 3; j++) {
          const statesSeen = new Set()
          let peakY = baseY
          let leftGround = false
          let midAirJumpAttempted = false
          let takeoffTick = -1
          let landTick = -1
          c.jump = true
          for (let i = 0; i < 90; i++) {
            c.update(1 / 60, i / 60)
            statesSeen.add(h.motion.state)
            if (p.feet.y > peakY) peakY = p.feet.y
            if (!p.grounded && takeoffTick === -1) {
              takeoffTick = i
              leftGround = true
            }
            // Attempt mid-air jump near apex
            if (leftGround && !p.grounded && i === takeoffTick + 12) {
              c.jump = true
              midAirJumpAttempted = true
            }
            if (leftGround && p.grounded && landTick === -1) {
              landTick = i
              break
            }
          }
          // Let landing recover cleanly for 15 frames
          for (let k = 0; k < 15; k++) c.update(1 / 60, k / 60)
          jumps.push({
            jumpIndex: j + 1,
            rise: +(peakY - baseY).toFixed(4),
            takeoffMs: +(takeoffTick * (1000 / 60)).toFixed(1),
            airtimeMs: +((landTick - takeoffTick) * (1000 / 60)).toFixed(1),
            landedGrounded: p.grounded,
            midAirJumpAttempted,
            statesSeen: [...statesSeen],
          })
        }

        // Also explicitly compare single jump apex vs spam-Space-every-frame apex
        c.reset()
        c.jump = true
        let singlePeak = p.feet.y
        for (let i = 0; i < 75; i++) {
          c.update(1 / 60, i / 60)
          singlePeak = Math.max(singlePeak, p.feet.y)
        }
        c.reset()
        let spamPeak = p.feet.y
        for (let i = 0; i < 75; i++) {
          if (i === 0 || !p.grounded) c.jump = true
          c.update(1 / 60, i / 60)
          spamPeak = Math.max(spamPeak, p.feet.y)
        }
        return {
          jumps,
          singleRise: +(singlePeak - baseY).toFixed(4),
          midAirSpamRise: +(spamPeak - baseY).toFixed(4),
        }
      })

      for (const j of jumpReport.jumps) {
        assert.ok(j.rise > 0.85 && j.rise < 0.98, `Jump #${j.jumpIndex} rise out of range: ${j.rise}`)
        assert.equal(j.landedGrounded, true, `Jump #${j.jumpIndex} did not land grounded`)
        assert.ok(j.statesSeen.includes('JUMP_START'), 'Missing JUMP_START state')
        assert.ok(j.statesSeen.includes('AIRBORNE'), 'Missing AIRBORNE state')
        assert.ok(j.statesSeen.includes('LAND'), 'Missing LAND state')
      }
      assert.ok(
        Math.abs(jumpReport.singleRise - jumpReport.midAirSpamRise) < 0.001,
        `Mid-air jump spam altered rise (${jumpReport.singleRise} vs ${jumpReport.midAirSpamRise})`,
      )
      return jumpReport
    })

    await suite.test('B7', 'Reset (R) returns character to spawn from displaced & free-camera states', async () => {
      await page.evaluate(() => window.review.pause(false))
      // Move character away and switch to free cam, then press real R key
      await page.evaluate(() => {
        const { control: c, physics: p } = window.review
        p.feet.set(22, 0.171, 22)
        p.previous.copy(p.feet)
        p.player.setTranslation({ x: 22, y: 1.051, z: 22 }, true)
        p.world.step()
      })
      await page.keyboard.press('F2')
      await page.waitForTimeout(100)
      await page.keyboard.press('r')
      await page.waitForTimeout(180)
      const afterReset = await page.evaluate(() => ({
        mode: window.review.control.mode,
        feet: window.review.physics.feet.toArray(),
        grounded: window.review.physics.grounded,
        heading: window.review.hero.root.rotation.y,
        state: window.review.hero.motion.state,
        speed: window.review.physics.speed,
      }))
      assert.equal(afterReset.mode, 'walk')
      assert.ok(Math.abs(afterReset.feet[0]) < 0.02)
      assert.ok(Math.abs(afterReset.feet[2] - 6.9) < 0.02)
      assert.equal(afterReset.grounded, true)
      assert.ok(Math.abs(afterReset.heading - Math.PI) < 0.02)
      assert.equal(afterReset.state, 'IDLE')
      return afterReset
    })

    await suite.test('B8', 'Movement halts when window loses focus (blur) or Settings opens', async () => {
      await page.keyboard.press('r')
      await page.waitForTimeout(150)
      await page.keyboard.down('Shift')
      await page.keyboard.down('s')
      await page.waitForTimeout(400)
      const moving = await page.evaluate(() => ({
        speed: window.review.physics.speed,
        z: window.review.physics.feet.z,
      }))
      assert.ok(moving.speed > 3.5, `Expected moving speed before blur, got ${moving.speed}`)

      // Simulate window losing focus while keys are still physically depressed
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await page.waitForTimeout(350)
      const afterBlur = await page.evaluate(() => ({
        speed: window.review.physics.speed,
        keysSize: window.review.control.keys.size,
        z1: window.review.physics.feet.z,
      }))
      await page.waitForTimeout(300)
      const z2 = await page.evaluate(() => window.review.physics.feet.z)
      await page.keyboard.up('s')
      await page.keyboard.up('Shift')

      assert.equal(afterBlur.keysSize, 0, 'Held keys must clear on blur')
      assert.ok(afterBlur.speed < 0.05, `Character kept moving after blur: ${afterBlur.speed} m/s`)
      assert.ok(Math.abs(z2 - afterBlur.z1) < 0.02, `Position drifted after blur: ${afterBlur.z1} -> ${z2}`)

      // Now verify opening Settings while holding movement keys halts motion
      await page.keyboard.press('r')
      await page.waitForTimeout(120)
      await page.keyboard.down('s')
      await page.waitForTimeout(300)
      await page.keyboard.press('Tab')
      await page.waitForSelector('dialog[open]')
      await page.keyboard.up('s')
      const duringModal = await page.evaluate(() => ({
        keysSize: window.review.control.keys.size,
        zA: window.review.physics.feet.z,
      }))
      await page.waitForTimeout(300)
      const zB = await page.evaluate(() => window.review.physics.feet.z)
      await page.locator('.done').click()
      await page.waitForFunction(() => !document.querySelector('dialog').open)

      assert.equal(duringModal.keysSize, 0)
      assert.ok(Math.abs(zB - duringModal.zA) < 0.01)
      return { moving, afterBlur, zAfterBlurSettle: z2, duringModal, zAfterModalWait: zB }
    })

    await suite.test('B9', 'Zero console or page errors during Group B', async () => {
      assert.deepEqual(telemetry.consoleErrors, [])
      assert.deepEqual(telemetry.pageErrors, [])
      return { warnings: telemetry.consoleWarnings }
    })
  } finally {
    await browser.close()
  }

  return { env: envInfo, ...suite.summary() }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Running Test Group B (Character)...')
  const report = await runGroupB({ url: DEFAULT_URL })
  if (process.env.OUT_JSON) await writeJsonReport(process.env.OUT_JSON, report)
  console.log(`Group B complete: ${report.passed}/${report.total} passed, ${report.failed} failed, ${report.skipped} skipped`)
  if (report.failed > 0) process.exitCode = 1
}

