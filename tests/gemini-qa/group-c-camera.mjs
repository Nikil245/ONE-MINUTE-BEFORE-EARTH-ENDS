// TEST GROUP C — Orbit, follow, obstacles/walls/corners, jump/turn stability, free camera, settings lock.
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

export async function runGroupC({ url = DEFAULT_URL } = {}) {
  const suite = createSuite('Group C: Camera')
  const browser = await launchBrowser()
  let envInfo = null

  try {
    const { page, telemetry } = await createSession(browser)
    await enterCityAndSkipIntro(page, url)
    envInfo = await getEnvironmentInfo(page)

    await suite.test('C1', 'Mouse orbit rotates camera smoothly, clamps pitch, and preserves idle hero heading', async () => {
      await page.keyboard.press('r')
      await page.waitForTimeout(200)
      const before = await page.evaluate(() => ({
        yaw: window.review.renderer.camera.rotation.y,
        pitch: window.review.renderer.camera.rotation.x,
        heroHeading: window.review.hero.root.rotation.y,
      }))

      // Drag right and slightly down
      await page.mouse.move(720, 450)
      await page.mouse.down()
      await page.mouse.move(900, 390, { steps: 10 })
      await page.mouse.up()
      await page.waitForTimeout(280)

      const afterDrag = await page.evaluate(() => ({
        yaw: window.review.renderer.camera.rotation.y,
        pitch: window.review.renderer.camera.rotation.x,
        heroHeading: window.review.hero.root.rotation.y,
      }))
      assert.ok(Math.abs(afterDrag.yaw - before.yaw) > 0.15, `Yaw did not respond: ${before.yaw} -> ${afterDrag.yaw}`)
      assert.ok(Math.abs(afterDrag.pitch - before.pitch) > 0.05, `Pitch did not respond: ${before.pitch} -> ${afterDrag.pitch}`)
      assert.equal(afterDrag.heroHeading, before.heroHeading, 'Orbiting while idle must not turn protagonist')

      // Extreme vertical mouse drags should clamp within [-1.14, 0.34]
      const clampCheck = await page.evaluate(() => {
        const { control: c } = window.review
        document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: 0, movementY: -5000 }))
        const maxDesiredPitch = c.desired.y
        document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: 0, movementY: 5000 }))
        const minDesiredPitch = c.desired.y
        return { maxDesiredPitch, minDesiredPitch }
      })
      assert.ok(Math.abs(clampCheck.maxDesiredPitch - 0.34) < 0.001, `Upper pitch clamp mismatch: ${clampCheck.maxDesiredPitch}`)
      assert.ok(Math.abs(clampCheck.minDesiredPitch - -1.14) < 0.001, `Lower pitch clamp mismatch: ${clampCheck.minDesiredPitch}`)
      return { before, afterDrag, clampCheck }
    })

    await suite.test('C2', 'Camera follows protagonist without unexpected yaw/pitch drift', async () => {
      const follow = await page.evaluate(() => {
        const { control: c, physics: p, renderer: r, pause } = window.review
        pause(true)
        c.reset()
        const startYaw = r.camera.rotation.y
        const startPitch = r.camera.rotation.x
        const startFov = r.camera.fov
        let maxYawDrift = 0
        let maxPitchDrift = 0

        // Sprint south along clear path
        c.keys.add('ShiftLeft')
        c.keys.add('KeyS')
        for (let i = 0; i < 90; i++) {
          c.update(1 / 60, i / 60)
          maxYawDrift = Math.max(maxYawDrift, Math.abs(r.camera.rotation.y - startYaw))
          maxPitchDrift = Math.max(maxPitchDrift, Math.abs(r.camera.rotation.x - startPitch))
        }
        const sprintFov = r.camera.fov
        const distAtSprint = r.camera.position.distanceTo(p.feet)
        const feetAfter = p.feet.toArray()
        const eyeAfter = r.camera.position.toArray()

        // Release keys and let FOV settle back toward 56
        c.keys.clear()
        for (let i = 0; i < 90; i++) c.update(1 / 60, i / 60)
        const settledFov = r.camera.fov
        return {
          maxYawDrift,
          maxPitchDrift,
          startFov: +startFov.toFixed(2),
          sprintFov: +sprintFov.toFixed(2),
          settledFov: +settledFov.toFixed(2),
          distAtSprint: +distAtSprint.toFixed(3),
          feetAfter,
          eyeAfter,
        }
      })
      assert.ok(follow.maxYawDrift < 0.001, `Unexpected yaw drift during straight sprint: ${follow.maxYawDrift}`)
      assert.ok(follow.maxPitchDrift < 0.001, `Unexpected pitch drift during straight sprint: ${follow.maxPitchDrift}`)
      assert.ok(follow.sprintFov > 59.0 && follow.sprintFov <= 60.05, `Expected sprint FOV ~60, got ${follow.sprintFov}`)
      assert.ok(follow.settledFov < 56.5, `Expected FOV to return toward 56, got ${follow.settledFov}`)
      assert.ok(Math.abs(follow.eyeAfter[2] - (follow.feetAfter[2] + 3.71)) < 0.35, 'Camera did not follow player Z')
      return follow
    })

    await suite.test('C3', 'Camera handles nearby obstacles, walls, fountain bowls, and tight corners', async () => {
      const obstacles = await page.evaluate(() => {
        const { control: c, physics: p, hero: h, renderer: r } = window.review
        const place = (x, z, ground = 0.15) => {
          c.reset()
          p.feet.set(x, ground + 0.021, z)
          p.previous.copy(p.feet)
          p.player.setTranslation({ x, y: p.feet.y + 0.88, z }, true)
          p.world.step()
          c.focus.set(x, p.feet.y + 1.476, z)
          c.update(1 / 60, 0)
        }
        const tick = (n) => {
          for (let i = 0; i < n; i++) c.update(1 / 60, i / 60)
        }

        // 1. Building wall close behind camera (east building front at x ≈ 8.58, z = -41.85)
        place(7.4, -41.85, 0.15)
        c.desired.x = Math.PI / 2 // camera looks -X so boom points +X into wall
        tick(45)
        const wallDist = +c.distance.toFixed(3)
        const wallEyeX = +r.camera.position.x.toFixed(3)

        // Spin away from wall and verify smooth extension back to 3.73
        c.desired.x = -Math.PI / 2
        tick(15)
        const midRecovery = +c.distance.toFixed(3)
        tick(60)
        const fullRecovery = +c.distance.toFixed(3)

        // 2. Very tight squeeze right up against wall -> boom < 0.51 hides hero to avoid interior clipping
        place(8.15, -41.85, 0.15)
        c.desired.x = Math.PI / 2
        tick(45)
        const tightDist = +c.distance.toFixed(3)
        const heroHiddenWhenTight = !h.root.visible

        // 3. Tall inside corner: Meridian Research main building (z=-46.88, h=11.4m) + B1 wing (x=106.63, h=4.8m)
        place(105.6, -45.5, 0.15)
        c.desired.x = -Math.PI * 0.75 // camera looks SW so boom points NE straight into the 90-degree tall corner
        tick(45)
        const cornerWallDist = +c.distance.toFixed(3)
        const cornerEye = r.camera.position.toArray().map((n) => +n.toFixed(3))

        // 4. Fountain bowls / spray protection on north side of fountain
        place(0, -3.7, 0.15)
        c.desired.x = 0 // boom points +Z into fountain center
        tick(40)
        const fountainDist = +c.distance.toFixed(3)

        // 5. Look maximally upward (+0.34 rad) on road level (y = 0) -> camera must stay above ground
        place(0, -26, 0)
        c.desired.y = 0.34
        tick(50)
        const lowAngleEyeY = +r.camera.position.y.toFixed(3)

        return {
          wallDist,
          wallEyeX,
          midRecovery,
          fullRecovery,
          tightDist,
          heroHiddenWhenTight,
          cornerWallDist,
          cornerEye,
          fountainDist,
          lowAngleEyeY,
        }
      })

      assert.ok(obstacles.wallDist < 1.5, `Camera did not retract before building wall: ${obstacles.wallDist}`)
      assert.ok(obstacles.wallEyeX < 8.6, `Camera clipped into building wall at X=${obstacles.wallEyeX}`)
      assert.ok(obstacles.midRecovery > obstacles.wallDist && obstacles.midRecovery < obstacles.fullRecovery)
      assert.ok(obstacles.fullRecovery > 3.7, `Camera did not recover boom: ${obstacles.fullRecovery}`)
      assert.ok(
        obstacles.cornerWallDist < 1.5 && obstacles.cornerEye[0] < 106.7 && obstacles.cornerEye[2] > -46.9,
        `Tall inside corner clip: dist=${obstacles.cornerWallDist}, eye=${JSON.stringify(obstacles.cornerEye)}`,
      )
      assert.ok(obstacles.fountainDist < 1.6, `Fountain spray boom failed to retract: ${obstacles.fountainDist}`)
      assert.ok(obstacles.lowAngleEyeY > 0.15, `Camera clipped near/below road when pitched up: ${obstacles.lowAngleEyeY}`)
      return obstacles
    })

    await suite.test('C4', 'Camera remains stable during jumping and rapid 180-degree direction reversals', async () => {
      const stability = await page.evaluate(() => {
        const { control: c, renderer: r } = window.review
        c.reset()
        // Jump stability
        let prevY = r.camera.position.y
        let maxJumpStepY = 0
        let minBoomJump = 99
        c.jump = true
        for (let i = 0; i < 80; i++) {
          c.update(1 / 60, i / 60)
          maxJumpStepY = Math.max(maxJumpStepY, Math.abs(r.camera.position.y - prevY))
          prevY = r.camera.position.y
          minBoomJump = Math.min(minBoomJump, c.distance)
        }

        // Sharp direction reversals while sprinting on open road (0, -26)
        c.reset()
        window.review.physics.feet.set(0, 0.021, -26)
        window.review.physics.previous.copy(window.review.physics.feet)
        window.review.physics.player.setTranslation({ x: 0, y: 0.901, z: -26 }, true)
        window.review.physics.world.step()
        c.focus.set(0, 1.497, -26)
        c.update(1 / 60, 0)

        const startYaw = r.camera.rotation.y
        let maxTurnYawDrift = 0
        let maxEyeStep = 0
        const prevEye = r.camera.position.clone()
        const sequence = [
          ['ShiftLeft', 'KeyW'],
          ['ShiftLeft', 'KeyS'],
          ['ShiftLeft', 'KeyA'],
          ['ShiftLeft', 'KeyD'],
          ['ShiftLeft', 'KeyW'],
        ]
        for (const seq of sequence) {
          c.keys.clear()
          for (const k of seq) c.keys.add(k)
          for (let i = 0; i < 20; i++) {
            c.update(1 / 60, i / 60)
            maxTurnYawDrift = Math.max(maxTurnYawDrift, Math.abs(r.camera.rotation.y - startYaw))
            maxEyeStep = Math.max(maxEyeStep, r.camera.position.distanceTo(prevEye))
            prevEye.copy(r.camera.position)
          }
        }
        return {
          maxJumpStepY: +maxJumpStepY.toFixed(4),
          minBoomJump: +minBoomJump.toFixed(3),
          maxTurnYawDrift: +maxTurnYawDrift.toFixed(5),
          maxEyeStep: +maxEyeStep.toFixed(4),
        }
      })

      assert.ok(stability.maxJumpStepY < 0.09, `Jump caused sudden camera vertical pop: ${stability.maxJumpStepY}`)
      assert.ok(stability.minBoomJump > 3.6, `Boom falsely retracted during open jump: ${stability.minBoomJump}`)
      assert.ok(stability.maxTurnYawDrift < 0.001, `Sharp reversals rotated camera yaw: ${stability.maxTurnYawDrift}`)
      assert.ok(stability.maxEyeStep < 0.25, `Sharp reversals caused camera teleport/pop: ${stability.maxEyeStep}`)
      return stability
    })

    await suite.test('C5', 'Free camera (F2) toggles cleanly on/off and preserves protagonist position', async () => {
      await page.evaluate(() => window.review.pause(false))
      await page.keyboard.press('r')
      await page.waitForTimeout(150)
      const heroBefore = await page.evaluate(() => window.review.physics.feet.toArray())

      await page.keyboard.press('F2')
      await page.waitForTimeout(120)
      const inFree = await page.evaluate(() => ({
        mode: window.review.control.mode,
        heroVisible: window.review.hero.root.visible,
      }))
      assert.equal(inFree.mode, 'free')
      assert.equal(inFree.heroVisible, true)

      // Fly upward and forward
      await page.keyboard.down('e')
      await page.keyboard.down('w')
      await page.waitForTimeout(450)
      await page.keyboard.up('e')
      await page.keyboard.up('w')
      const flown = await page.evaluate(() => ({
        eye: window.review.renderer.camera.position.toArray(),
        heroFeet: window.review.physics.feet.toArray(),
      }))
      assert.ok(flown.eye[1] > 4.5, `Free cam did not ascend with E: Y=${flown.eye[1]}`)
      assert.ok(
        Math.hypot(flown.heroFeet[0] - heroBefore[0], flown.heroFeet[2] - heroBefore[2]) < 0.01,
        'Protagonist moved while in free camera mode',
      )

      // Test extreme pitch in free cam (>0.34), then exit F2 and verify pitch clamps back to walk limits
      await page.evaluate(() => {
        window.review.control.desired.y = 1.0
      })
      await page.keyboard.press('F2')
      await page.waitForTimeout(180)
      const returned = await page.evaluate(() => ({
        mode: window.review.control.mode,
        eye: window.review.renderer.camera.position.toArray(),
        heroFeet: window.review.physics.feet.toArray(),
        pitch: window.review.control.desired.y,
      }))
      assert.equal(returned.mode, 'walk')
      assert.ok(returned.pitch <= 0.341, `Walk pitch was not clamped on exit from free cam: ${returned.pitch}`)
      assert.ok(
        Math.hypot(returned.eye[0] - returned.heroFeet[0], returned.eye[2] - returned.heroFeet[2]) < 4.5,
        'Camera did not snap back to protagonist after exiting F2',
      )
      return { inFree, flown, returned }
    })

    await suite.test('C6', 'Opening Settings and moving mouse does not cause unwanted camera movement', async () => {
      await page.keyboard.press('r')
      await page.waitForTimeout(180)
      const before = await page.evaluate(() => ({
        eye: window.review.renderer.camera.position.toArray(),
        rot: [window.review.renderer.camera.rotation.x, window.review.renderer.camera.rotation.y],
        desired: window.review.control.desired.toArray(),
      }))

      await page.keyboard.press('Tab')
      await page.waitForSelector('dialog[open]')
      await page.mouse.move(400, 400)
      await page.mouse.down()
      await page.mouse.move(950, 200, { steps: 8 })
      await page.mouse.up()
      await page.evaluate(() => {
        document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: 250, movementY: -120 }))
      })
      await page.locator('.done').click()
      await page.waitForFunction(() => !document.querySelector('dialog').open)
      await page.waitForTimeout(180)

      const after = await page.evaluate(() => ({
        eye: window.review.renderer.camera.position.toArray(),
        rot: [window.review.renderer.camera.rotation.x, window.review.renderer.camera.rotation.y],
        desired: window.review.control.desired.toArray(),
      }))

      assert.ok(Math.abs(after.rot[0] - before.rot[0]) < 0.001, 'Camera pitch moved during Settings')
      assert.ok(Math.abs(after.rot[1] - before.rot[1]) < 0.001, 'Camera yaw moved during Settings')
      assert.ok(Math.abs(after.desired[0] - before.desired[0]) < 0.001)
      assert.ok(Math.abs(after.desired[1] - before.desired[1]) < 0.001)
      return { before, after }
    })

    await suite.test('C7', 'Zero console or page errors during Group C', async () => {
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
  console.log('Running Test Group C (Camera)...')
  const report = await runGroupC({ url: DEFAULT_URL })
  if (process.env.OUT_JSON) await writeJsonReport(process.env.OUT_JSON, report)
  console.log(`Group C complete: ${report.passed}/${report.total} passed, ${report.failed} failed, ${report.skipped} skipped`)
  if (report.failed > 0) process.exitCode = 1
}

