// Dev-only checks use a deterministic clock. Frames use the production rig, controller and renderer.
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error' || e.type() === 'warning') errors.push(e.text())
})
const dir = 'docs/screenshots/phase-2/'
try {
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  await page.waitForTimeout(680)
  const report = await page.evaluate(() => {
    review.pause(true)
    const { control: c, physics: p, hero: h, renderer: r, audio } = review
    const states = new Set(),
      cues = []
    const cue = audio.cue.bind(audio)
    audio.cue = (kind, speed) => {
      cues.push([kind, speed, p.grounded])
      cue(kind, speed)
    }
    window.place = (x, z, ground = 0.15) => {
      c.reset()
      p.feet.set(x, ground + 0.021, z)
      p.previous.copy(p.feet)
      p.player.setTranslation({ x, y: p.feet.y + 0.88, z }, true)
      p.world.step()
      c.focus.set(x, p.feet.y + 1.476, z)
      c.update(1 / 60, 0)
    }
    window.hold = (codes, count, hz = 60) => {
      c.keys.clear()
      for (const code of codes.split(' ')) if (code) c.keys.add(code)
      let peak = p.feet.y
      for (let i = 0; i < count; i++) {
        c.update(1 / hz, 0)
        peak = Math.max(peak, p.feet.y)
        states.add(h.motion.state)
      }
      return { end: p.feet.toArray(), speed: p.speed, peak, state: h.motion.state }
    }
    const trials = []
    for (const hz of [30, 60, 144]) {
      c.reset()
      const walk = hold('ControlLeft KeyW', hz, hz)
      hold('KeyD', hz, hz)
      hold('KeyW', hz * 2, hz)
      const route = p.feet.toArray()
      c.reset()
      const jog = hold('KeyS', hz, hz)
      const sprint = hold('KeyS ShiftLeft', hz, hz)
      c.jump = true
      const jump = hold('', hz, hz)
      const grounded = p.grounded
      c.reset()
      const diagonal = hold('KeyA KeyW ControlRight', hz, hz)
      trials.push({
        hz,
        route,
        walk: walk.speed,
        jog: jog.speed,
        sprint: sprint.speed,
        jump: jump.peak - sprint.end[1],
        grounded,
        diagonal: diagonal.speed,
      })
    }
    c.reset()
    hold('KeyL', 55)
    const heading = h.root.rotation.y
    c.desired.x = Math.PI
    hold('', 60)
    if (h.root.rotation.y !== heading) throw Error('Orbit rotated player')
    c.reset()
    const basin = hold('KeyW', 120)
    const before = cues.length
    hold('KeyW', 60)
    hold('', 60)
    const blockedSteps = cues.length - before
    place(0, -18)
    const car = hold('KeyW', 90)
    place(3.95, 4.12)
    const bench = hold('KeyS', 74)
    place(6.56, 10)
    const tree = hold('KeyS', 76)
    place(5, -41.85, 0)
    const building = hold('KeyD', 110)
    place(7, -41.85)
    c.desired.x = Math.PI / 2
    hold('', 40)
    const obstructed = c.distance
    c.desired.x = -Math.PI / 2
    hold('', 17)
    const recovering = c.distance
    hold('', 55)
    const clear = c.distance
    place(0, -3.7)
    const spray = c.distance
    const normal = cameraHeight()
    function cameraHeight() {
      c.reset()
      hold('', 30)
      const bottom = h.root.position.clone().project(r.camera)
      const top = h.root.position.clone()
      top.y += 1.78
      top.project(r.camera)
      return (top.y - bottom.y) / 2
    }
    const steps = cues.filter(([name]) => name === 'step')
    return {
      joints: [...h.skeletons][0].bones.length,
      triangles: h.triangles,
      states: [...states],
      trials,
      basin,
      car,
      bench,
      tree,
      building,
      obstructed,
      recovering,
      clear,
      spray,
      normal,
      blockedSteps,
      steps: steps.length,
      airSteps: steps.filter(([, , grounded]) => !grounded).length,
      land: cues.filter(([kind]) => kind === 'land').length,
      takeoff: cues.filter(([kind]) => kind === 'takeoff').length,
    }
  })
  console.log(report)
  assert.equal(report.states.length, 10)
  assert.equal(report.triangles, 48913)
  assert.equal(report.joints, 23)
  assert.equal(report.blockedSteps, 0)
  assert.equal(report.airSteps, 0)
  assert.ok(report.steps > 12 && report.land >= 3 && report.takeoff === 3)
  assert.ok(report.normal >= 0.35 && report.normal <= 0.45)
  assert.ok(report.basin.end[2] > 3.55 && report.basin.end[2] < 3.8)
  assert.ok(report.car.end[2] > -20.44 && report.car.end[2] < -20)
  const clearance =
    (3.95 - report.bench.end[0]) * Math.sin(0.567) + (6.18 - report.bench.end[2]) * Math.cos(0.567)
  assert.ok(clearance > 0.64 && clearance < 0.75)
  assert.ok(report.tree.end[2] > 11.5 && report.tree.end[2] < 12.2)
  assert.ok(report.building.end[0] > 7.8 && report.building.end[0] < 8.7 && report.building.end[1] > 0.14)
  assert.ok(
    report.obstructed < 1.65 && report.recovering < report.clear && report.clear > 3.7 && report.spray < 1.5,
  )
  for (const trial of report.trials) {
    assert.ok(trial.jump > 0.8 && trial.jump < 1.0 && trial.grounded)
    for (const [key, value] of Object.entries({ walk: 1.8, jog: 3.8, sprint: 6.8, diagonal: 1.8 }))
      assert.ok(Math.abs(trial[key] - value) < 0.1, key)
    assert.ok(Math.hypot(...trial.route.map((v, i) => v - report.trials[0].route[i])) < 0.02)
  }
  if (process.env.STILLS) {
    await mkdir(dir, { recursive: true })
    async function still(name, setup, eye, target) {
      await page.evaluate(setup)
      await page.evaluate(
        ([eye, target]) => {
          const { control: c, render } = review
          if (eye) c.pose(eye, target)
          document.querySelector('#hint').hidden = true
          render(0)
        },
        [eye, target],
      )
      await page.screenshot({ path: dir + name + '.jpg', quality: 96 })
    }
    await still('01-fountain', () => {
      review.control.reset()
      hold('', 64)
    })
    await still(
      '02-rear',
      () => {
        hold('', 35)
      },
      [0.81, 1.48, 9.28],
      [0, 1.1, 6.9],
    )
    await still(
      '03-front',
      () => {
        review.control.reset()
        hold('', 36)
      },
      [0.52, 1.36, 4.54],
      [0, 1.1, 6.9],
    )
    await still(
      '04-profile',
      () => {
        review.control.reset()
        hold('', 120)
      },
      [2.36, 1.33, 6.9],
      [0, 1.1, 6.9],
    )
    await still(
      '05-walk',
      () => {
        review.control.reset()
        hold('KeyW ControlLeft', 65)
      },
      [2.81, 1.31, 6.04],
      [0, 1.14, 5.06],
    )
    await still(
      '06-run',
      () => {
        place(-1.5, 5.12)
        hold('KeyD', 44)
      },
      [1.08, 1.25, 8.08],
      [0.7, 1.08, 5.1],
    )
    await still(
      '07-sprint',
      () => {
        place(0, 16)
        hold('KeyW ShiftLeft', 61)
      },
      [2.53, 1.17, 13.03],
      [0, 1.1, 10.5],
    )
    await still(
      '08-jump',
      () => {
        place(0, 16)
        hold('KeyW ShiftLeft', 34)
        review.control.jump = true
        hold('KeyW ShiftLeft', 28)
      },
      [2.64, 1.45, 13.08],
      [0, 1.47, 10.48],
    )
    await still(
      '09-comet',
      () => {
        place(-1.58, -19.39)
        hold('', 35)
      },
      [0.95, 1.66, -16.14],
      [-0.38, 1.17, -20.45],
    )
    await still('10-bridge', () => {
      place(0, -137, 0.158)
      hold('', 35)
      review.control.desired.y = 0.012
      hold('', 38)
    })
    await still(
      '11-look-up',
      () => {
        place(0, -144, .158)
        hold('KeyL', 63)
      },
      [2.61, 0.57, -145.29],
      [0, 1.29, -144],
    )
    await page.keyboard.press('r')
    await page.keyboard.press('F3')
    await page.evaluate(() => {
      document.querySelector('#hint').hidden = true
      review.pause(false)
    })
    await page.waitForTimeout(1250)
    assert.match(await page.locator('#debug').textContent(), /48,913 tris/)
    await page.screenshot({ path: dir + '12-performance.jpg', quality: 96 })
  }
  assert.deepEqual(errors, [])
  console.log('Phase 2 passed')
} finally {
  await browser.close()
}
