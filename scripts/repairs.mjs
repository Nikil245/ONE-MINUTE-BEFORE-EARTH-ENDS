// Additional fixed-step regressions for Phase 2.7. Run against the development build.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  page.on('requestfailed', (r) => errors.push(r.url()))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  await page.evaluate(() => {
    review.pause(true)
    const { control: c, physics: p } = review
    window.place = (x, z, ground = 0.15, yaw = 0) => {
      c.reset()
      p.feet.set(x, ground + 0.021, z)
      p.previous.copy(p.feet)
      p.player.setTranslation({ x, y: p.feet.y + 0.88, z }, true)
      p.world.step()
      c.focus.set(x, p.feet.y + 1.476, z)
      c.desired.x = c.yaw = yaw
      c.heading = Math.PI + yaw
      c.update(1 / 60, 0)
    }
  })
  if (process.env.PROFILE) {
    for (const [name, x, z, ground, yaw, key] of [
      ['Research', 104, -33, 0.15, 0],
      ['Defense', -104, -33, 0.15, 0],
      ['Jog', 0, -32, 0, 0, 'KeyW'],
      ['Wall camera', 7, -41.85, 0.15, Math.PI / 2],
      ['Comet', 0, -18.1, 0.15, 0],
    ]) {
      const perf = await page.evaluate(
        async ([x, z, ground, yaw, key]) => {
          const { control: c, physics: p, renderer: r } = review
          place(x, z, ground, yaw)
          review.pause(false)
          const frame = () => new Promise(requestAnimationFrame)
          for (let i = 0; i < 30; i++) await frame()
          if (key) c.keys.add(key)
          const times = []
          let t = await frame()
          const start = t
          while (t - start < 2500) {
            const next = await frame()
            times.push(next - t)
            t = next
          }
          review.pause(true)
          const { calls, triangles } = r.gl.info.render
          return {
            fps: ((1000 * times.length) / (t - start)).toFixed(1),
            p95: times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1].toFixed(1),
            calls,
            triangles,
            boom: c.distance.toFixed(2),
            speed: p.speed.toFixed(2),
          }
        },
        [x, z, ground, yaw, key],
      )
      console.log(name, perf)
    }
  }
  console.log(
    await page.evaluate(() => {
      const { physics: p, control: c, audio, hero, gates } = review
      function check(ok, label) {
        if (!ok) throw new Error(label + ' at ' + p.feet.toArray())
      }
      for (const name of ['comet', 'sedan']) {
        let parts = 0
        review.k.assets.cars[name].traverse((o) => {
          if (!o.isMesh || o.material === review.k.contact) return
          const g = o.geometry
          g.computeBoundingBox()
          g.computeBoundingSphere()
          const { center, radius } = g.boundingSphere
          check(
            !g.boundingBox.isEmpty() &&
              center.toArray().every(Number.isFinite) &&
              Number.isFinite(radius) &&
              radius > 0 &&
              radius < 3,
            name + ' invalid bounds',
          )
          parts++
        })
        check(parts === (name === 'comet' ? 46 : 5), name + ' missing parts')
      }
      const pi = Math.PI
      function sprint(jumpTick, ticks = 100, key = 'KeyW') {
        c.keys.add(key)
        c.keys.add('ShiftLeft')
        let peak = -Infinity
        for (let i = 0; i < ticks; i++) {
          if (i === jumpTick) c.jump = true
          c.update(1 / 60, 0)
          peak = Math.max(peak, p.feet.y)
        }
        return peak
      }
      const onRail = () => {
        const edge = Math.max(Math.abs(p.feet.x), Math.abs(p.feet.z))
        check(edge > 148 && edge < 148.5 && p.grounded && p.feet.y < 0.2, 'Rail')
      }
      for (const sign of [-1, 1]) {
        for (const offset of [0, 30]) {
          if (sign > 0 || offset !== 0) {
            place(offset, 145 * sign, 0.158, sign > 0 ? pi : 0)
            check(sprint(10) > 1, 'Z jump')
            onRail()
          }
          place(145 * sign, offset, 0.158, (-sign * pi) / 2)
          check(sprint(10) > 1, 'X jump')
          onRail()
        }
        for (const side of [-1, 1]) {
          place(146 * side, 146 * sign, 0.158, Math.atan2(-side, -sign))
          check(sprint(10) > 1, 'Corner jump')
          onRail()
          check(Math.min(Math.abs(p.feet.x), Math.abs(p.feet.z)) > 148, 'Corner')
        }
        place(7 * sign, -146, 0, -sign * 0.2)
        sprint(10)
        check(Math.abs(p.feet.x) < 8.5 && p.feet.z < -149, 'Bridge joint')
        place(8 * sign, -146, 0, -sign * 0.45)
        sprint(10)
        onRail()
      }
      place(18, 144.92, 1.029, pi)
      check(sprint(0) > 1.9, 'Bench jump')
      onRail()
      // Camera sees the actual rail and gate arm, never the upper guard.
      for (const [x, z, dz] of [
        [30, 147, 1],
        [104, -34, -1],
        [-104, -34, -1],
      ]) {
        const probe = (y) => p.boom({ x, y, z }, { x: 0, y: 0, z: dz })
        check(probe(1.9) === 3.73 && probe(0.8) < 2, 'Camera groups')
      }
      // Assist from a test platform as high as the tallest car, directly at each boundary.
      for (const [x, z, yaw] of [
        [60, 145.5, pi],
        [104, -33, 0],
        [-104, -33, 0],
      ]) {
        p.box(x, 0.741, z, 2, 1.482, 2.4)
        place(x, z, 1.482, yaw)
        check(sprint(0) > 2.39, 'Raised jump')
        if (x === 60) onRail()
        else check(p.feet.z > -36 && p.feet.z < -35 && p.grounded, 'Raised gate')
      }
      for (const [name, x] of [
        ['research', 104],
        ['defense', -104],
      ]) {
        for (const locked of [false, true]) {
          place(x + 2, -33)
          // Explorer.reset now relocks Meridian. Toggle after placing the test actor.
          gates.get(name)(locked)
          sprint(-1, 60)
          check(locked ? p.feet.z > -36 && p.feet.z < -35 : p.feet.z < -37, name)
        }
      }
      for (const [x, z, height] of [
        [0, -21.62, 1.256],
        [4.68, -59, 1.482],
      ]) {
        place(x, z, 2.8)
        for (let i = 0; i < 60; i++) c.update(1 / 60, 0)
        check(p.grounded && Math.abs(p.feet.y - height - 0.02) < 0.005, 'Roof support')
      }
      for (const [x, z, y, key] of [
        [0, -25, 0, 'KeyS'],
        [-5, -21.62, 0, 'KeyD'],
        [5, -21.62, 0, 'KeyA'],
        [0, -19, 0.15, 'KeyW'],
        [2, -59, 0, 'KeyD'],
        [7, -59, 0.15, 'KeyA'],
      ]) {
        for (let tick = 0; tick < 30; tick++) {
          place(x, z, y)
          const peak = sprint(tick, 120, key)
          check(
            peak > 0.8 && peak < 1.2 && p.grounded && p.feet.y < 0.2,
            'Car jump ' + tick + ' peak ' + peak,
          )
          check(Math.hypot(p.feet.x - x, p.feet.z - z) < 4, 'Car crossing')
        }
      }
      // A running jump with sufficient elevation can still reach and cross a roof.
      for (const [x, z, height] of [
        [0, -21.62, 1.256],
        [4.68, -59, 1.482],
      ]) {
        const start = z - 4.6
        p.box(x, 0.5, start, 1.8, 1, 2.4)
        place(x, start, 1, pi)
        check(sprint(5, 43) > 1.9, 'Raised takeoff')
        c.keys.clear()
        for (let i = 0; i < 45; i++) c.update(1 / 60, 0)
        check(p.grounded && Math.abs(p.feet.y - height - 0.02) < 0.005, 'Raised jump to roof')
        sprint(-1, 60)
        check(p.grounded && p.feet.y < 0.2 && p.feet.z > z + 3, 'Leave roof')
      }
      // Trigger a real fall with a non-default camera and held sprint on a multi-step frame.
      place(0, 160, 0, pi)
      c.keys.add('KeyW')
      c.keys.add('ShiftLeft')
      const cues = []
      audio.cue = (kind) => cues.push(kind)
      for (let i = 0; i < 40 && p.feet.z > 150; i++) {
        c.jump = true
        c.distance = 0.2
        c.update(1 / 30, 0)
      }
      check(Math.abs(p.feet.z - 6.9) < 0.001 && p.grounded && !p.speed && !p.vertical, 'Recovery')
      check(
        !c.velocity.length() && !c.keys.size && !c.jump && !c.jumpTime && !c.airTime && !c.accumulator,
        'Inputs',
      )
      check(
        c.heading === pi && c.distance === 3.73 && c.focus.z === 6.9 && c.camera.position.z < 11,
        'Camera',
      )
      check(hero.motion.state === 'IDLE' && hero.motion.phase === 0.84, 'Animation')
      for (let i = 0; i < 60; i++) c.update(1 / 60, 0)
      check(cues.length === 0 && p.feet.z === 6.9, 'Unexpected motion or audio')
      return 'Boundary, camera, gate, roof, 180 jump timings and recovery checks passed'
    }),
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
