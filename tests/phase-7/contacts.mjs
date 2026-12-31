import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  console.log(
    await page.evaluate(() => {
      const { life, crowd, traffic, physics: p, vehicle: v, comet, renderer, render, advance } = review
      const check = (ok, msg) => {
        if (!ok) throw Error(msg + ' at ' + life.time)
      }
      const car = comet.root,
        pos = car.position.clone()
      const focus = (x, z) => {
        renderer.camera.position.set(x, 2, z + 6)
        renderer.camera.lookAt(x, 1, z)
      }
      const draw = () => {
        crowd.draw(life, renderer.camera)
        const eye = renderer.camera.position
        traffic.draw(life, eye, p.feet, comet, false)
        const cars = traffic.parts.find((b) => b.name === 'paint').count
        const bodies = sample().filter((i) => life.people[i].p.distanceTo(eye) <= 95)
        check(traffic.shadows.count === 2 * (cars + bodies.length), 'shadow count')
        const matrices = traffic.shadows.instanceMatrix.array
        for (const id of bodies) {
          const { x, z } = life.people[id].p
          let attached = false
          for (let i = cars * 2; i < traffic.shadows.count; i += 2)
            if (Math.hypot(matrices[i * 16 + 12] - x, matrices[i * 16 + 14] - z) < 0.001) attached = true
          check(attached, 'detached shadow on walker ' + id)
        }
      }
      const sample = () =>
        [...crowd.batches].flatMap((b) => Array.from(b.geometry.attributes.citizen.array.slice(0, b.count)))
      render(1)
      const w = life.people[4]
      focus(w.p.x, w.p.z)
      draw()
      check(sample().includes(4), 'setup')
      const shadows = traffic.shadows.count
      p.feet.copy(w.p)
      draw()
      check(sample().includes(4) && traffic.shadows.count === shadows, 'walker pop or detached shadow')
      advance(1 / 30)
      check(w.p.distanceTo(p.feet) > 0.6 && w.contact.hit > 0.9, 'stumble')
      p.reset()
      advance(2)
      check(w.contact.hit === 0 && Math.hypot(w.contact.x, w.contact.z) < 0.05, 'recovery')
      focus(w.p.x, w.p.z)
      car.position.set(w.p.x, 0, w.p.z)
      draw()
      check(sample().includes(4), 'Comet pedestrian pop')
      advance(1 / 30)
      draw()
      check(
        sample().includes(4) && w.contact.hit > 0.9 && w.p.distanceTo(car.position) > 1.3,
        'Comet separation',
      )
      car.position.copy(pos)
      advance(2)
      const c = life.cars.find((a) => a.track.speed > 4 && !a.bend)
      focus(c.x, c.z)
      draw()
      const batch = traffic.parts[0],
        count = batch.count
      const visible = () =>
        Array.from({ length: batch.count }, (_, i) => {
          const m = batch.instanceMatrix.array
          return Math.hypot(m[i * 16 + 12] - c.x, m[i * 16 + 14] - c.z)
        }).some((d) => d < 0.001)
      car.position.set(c.x, 0, c.z)
      draw()
      check(batch.count === count && visible(), 'sedan pop')
      advance(2 / 30)
      draw()
      check(c.track.speed === 0 && c.contact.hit > 0.8 && visible(), 'sedan stop')
      const stopped = c.track.distance
      car.position.copy(pos)
      advance(5)
      check(c.contact.hit === 0 && Math.hypot(c.contact.x, c.contact.z) < 0.05, 'sedan recovery')
      advance(12)
      check(c.track.distance > stopped + 1, 'traffic jam')
      v.side = -1
      for (const [x, y, z, side] of [
        [2.15, 0.022, 0.98, 1],
        [0, 0.45, 1.6, 1],
        [0, 0.02, -1.7, -1],
      ]) {
        p.feet.set(x, y, z)
        car.localToWorld(p.feet)
        check(v.available(side), 'Comet dead zone')
      }
      return { shadows, sedans: count, recovered: c.track.distance - stopped }
    }),
  )
  await page.keyboard.press('Tab')
  await page.waitForSelector('dialog[open]')
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector('dialog').scrollHeight <= document.querySelector('dialog').clientHeight + 1,
    ),
  )
  await page.click('button.done')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
