// Browser regression. Step the same Timeline, agents, mixer, GPU palettes and
// instance buffers used in live play. No actor or clock relocation.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  const summary = await page.evaluate(async () => {
    const { life, traffic, crowd, game, physics, advance, render } = review
    const { light } = await import('/src/life/Lanes.ts')
    const check = (condition, message) => {
      if (!condition) throw Error(message + ' at ' + life.time)
    }
    const people = life.people,
      cars = life.cars
    const state = () =>
      JSON.stringify(
        [
          people.map((w) => [...w.p, w.yaw, w.track.speed, w.track.stride, w.look, w.sit, w.waiting]),
          cars.map((c) => [c.x, c.z, c.dx, c.dz, c.track.speed, c.track.distance, c.parked, c.brake]),
        ],
        (_, x) => (typeof x === 'number' ? Math.round(x * 1e5) : x),
      )
    const transforms = () =>
      JSON.stringify(
        [...crowd.batches, ...traffic.parts].map((b) => [
          b.count,
          ...b.instanceMatrix.array.slice(0, 16 * b.count),
          ...(b.geometry.attributes.wheel?.array.slice(0, 2 * b.count) ?? []),
        ]),
      )
    const poses = () => {
      const data = crowd.poses.image
      return JSON.stringify(
        crowd.batches.flatMap((b) =>
          Array.from({ length: b.count }, (_, j) => {
            const i = b.geometry.attributes.citizen.getX(j)
            return Array.from(data.data.slice(i * data.width * 4, (i + 1) * data.width * 4), (v) =>
              Math.round(v * 1e5),
            )
          }),
        ),
      )
    }
    const select = document.querySelector('select')
    for (const [preset, n, m] of [
      ['Low', 25, 12],
      ['Medium', 32, 15],
      ['High', 40, 18],
    ]) {
      select.value = preset
      select.dispatchEvent(new Event('change'))
      render(0)
      check(life.count === n && life.carCount === m, 'preset ' + preset)
    }
    render(8)
    check(game.clock.phase === 'playing', 'descent')
    const start = state(),
      initialMeshes = transforms(),
      initialBones = poses()
    const bodies = physics.world.bodies.len(),
      colliders = physics.world.colliders.len()
    const walked = new Set(),
      turned = new Set(),
      stopped = new Set()
    const initial = cars.map((c) => c.track.distance)
    check(people.filter((w) => w.sit === 1).length === 4, 'bench count')
    let look = 0,
      run = 0,
      fast = 0,
      mid
    for (let i = 1; i <= 1800; i++) {
      advance(1 / 30)
      if (i % 150 === 0) render(0)
      if (i === 900) mid = state()
      if (i === 780) look = people.filter((w) => w.look > 0.9).length
      if (i === 1110) run = people.filter((w) => w.track.speed > 2.5).length
      if (i === 300) {
        const snap = state()
        document.querySelector('#settings').click()
        render(1)
        check(state() === snap && game.clock.paused, 'pause')
        document.querySelector('dialog').close()
        await new Promise((resolve) => setTimeout(resolve, 60))
      }
      for (const w of people) {
        if (w.crossing) walked.add(w.id)
        if (i < 600) check(w.look === 0 && w.track.speed < 2, 'peaceful')
        if (i > 1110) check(w.sit === 0, 'evacuate benches')
        check(Number.isFinite(w.p.x + w.p.z + w.yaw), 'pedestrian transform')
      }
      for (const c of cars) {
        const { x, z, dx, dz, track } = c
        check(Math.abs(dx * dx + dz * dz - 1) < 1e-6, 'unit tangent')
        if (c.bend) turned.add(c.id)
        if (track.speed < 0.05 && light(life.time, c.horizontal) === 0) stopped.add(c.id)
        if (i > 1300 && track.speed > 12) fast++
        if (!c.bend && c.stop < 0 && c.stop > -track.speed / 30)
          check(light(life.time, c.horizontal) !== 0, 'ran red ' + c.id)
        for (const w of people) {
          const ox = w.p.x - x,
            oz = w.p.z - z
          check(
            Math.abs(ox * dx + oz * dz) >= 2.6 || Math.abs(ox * dz - oz * dx) >= 1.36,
            'zebra ' + c.id + '/' + w.id,
          )
        }
        for (const d of cars)
          if (c.id < d.id) {
            const ox = d.x - x,
              oz = d.z - z
            if (ox * ox + oz * oz > 30) continue
            // Separating axes of both vehicle footprints, including turns.
            const cosine = Math.abs(c.dx * d.dx + c.dz * d.dz)
            const sine = Math.abs(c.dx * d.dz - c.dz * d.dx)
            const clear = (a) =>
              Math.abs(a.dx * ox + a.dz * oz) > 2.28 * (1 + cosine) + 1.05 * sine ||
              Math.abs(a.dx * oz - a.dz * ox) > 1.05 * (1 + cosine) + 2.28 * sine
            check(clear(c) || clear(d), 'cars ' + c.id + '/' + d.id)
          }
      }
    }
    const parked = cars.filter((c) => c.parked)
    check(parked.length >= 2 && parked.every((c) => c.road === 130 && !c.bend), 'abandonment')
    check(look >= 25 && run >= 20 && fast > 0, 'escalation')
    check(turned.size >= 12 && walked.size >= 14 && stopped.size > 10, 'traffic and crossings')
    check(
      cars.every((c, i) => c.track.distance - initial[i] > 70),
      'blocked lane',
    )
    render(3.6 + 4.05 + (6.4 - 4.05) / 2)
    check(game.clock.phase === 'rewinding' && state() === mid, 'rewind path')
    render(72 - 60 - 3.6 - 4.05 - (6.4 - 4.05) / 2)
    for (let n = 2; n <= 4; n++) {
      if (n > 2) render(72)
      check(game.clock.number === n && state() === start, 'restored paths')
      check(transforms() === initialMeshes, 'restored instances and wheel angles')
      check(poses() === initialBones, 'restored skeletal poses')
      check(
        physics.world.bodies.len() === bodies && physics.world.colliders.len() === colliders,
        'physics stability',
      )
    }
    // Compare fixed and variable render cadence including a full step
    // across the warning threshold. Replay the end of a skipped rewind.
    advance(30)
    check(state() === mid, 'single-step replay')
    advance(34)
    game.clock.skip()
    render(2)
    check(state() === start && poses() === initialBones, 'skip to park')
    for (let i = 0; i < 30 * 144; i++) advance(1 / 144)
    check(state() === mid, '144 Hz replay')

    // Exercise a different history in isolation. A slow Comet on the
    // centre line should cause passing vehicles to move towards the kerb.
    const { Simulation } = await import('/src/life/Simulation.ts')
    const { StreetSound } = await import('/src/life/StreetSound.ts')
    const root = { position: { x: 0, z: -21.62 }, rotation: { y: 0.025 } }
    const test = new Simulation(physics.feet, { root })
    const clock = {
      number: 1,
      phase: 'playing',
      approach: 0,
      get state() {
        return this.phase
      },
    }
    const context = new OfflineAudioContext(1, 62 * 8000, 8000)
    const street = new StreetSound(context)
    const path = () => test.cars.map((c) => [c.x, c.z, c.track.speed, c.track.clearance])
    let peak = 0,
      altered,
      tick
    for (let i = 0; i <= 1800; i++) {
      const t = (clock.approach = i / 30)
      if (t > 10 && t < 25) {
        root.position.z = -26
        root.position.x = -(t - 10) * 0.25
        root.rotation.y = 0
      }
      test.advance(clock, 'High', 8)
      street.update(test, clock, physics.feet, t)
      for (const c of test.cars) {
        if (c.track.clearance > peak) {
          peak = c.track.clearance
          tick = t
          altered = JSON.stringify(path())
        }
      }
    }
    check(peak > 0.5, 'make room for Comet')
    clock.phase = 'rewinding'
    clock.approach = tick
    test.advance(clock, 'High', 8)
    check(JSON.stringify(path()) === altered, 'preserve yielding on rewind')
    street.update(test, clock, physics.feet, 60)
    const mix = (await context.startRendering()).getChannelData(0)
    const audible = (start, end) => mix.subarray(start * 8000, end * 8000).some((v) => Math.abs(v) > 0.001)
    check(audible(0, 10) && audible(41, 60) && !audible(61, 62), 'street sound and rewind silence')
    return {
      look,
      run,
      parked: parked.length,
      crossings: walked.size,
      turned: turned.size,
      stopped: stopped.size,
      bodies,
      colliders,
      loops: 3,
      clearance: peak,
    }
  })
  console.log(summary)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
