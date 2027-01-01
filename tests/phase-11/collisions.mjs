import { session } from './browser.mjs'
import assert from 'node:assert/strict'

// Start each probe from a fresh Classic loop. Only the starting poses
// are fixtures. The controller, street simulation and Rapier run normally.
await session(async (p) => {
  for (const name of ['sprint', 'exit', 'wall', 'chain', 'head', 'side', 'family', 'rewind', 'crossing']) {
    const result = await p.evaluate(async (name) => {
      const { depth, overlap, box } = await import('/src/life/Footprint.ts')
      const { vehicle: v, life, control: c, physics: ph, game, k, advance, render } = review
      const d = v.drive,
        pi = Math.PI
      const check = (condition, label) => {
        if (!condition) throw Error(name + ' ' + label + ' at ' + life.time)
      }
      const count = () => [ph.world.bodies.len(), ph.world.colliders.len()].join('/')
      const counts = count()
      const sedan = k.parking.find((a) => Math.abs(a.body.x - 4.68) < 0.01 && a.body.z === -49)
      const moving = life.cars[6]
      const start = life.cars.map((a) => [a.x, a.z, a.dx, a.dz])
      const people = life.people.map((a) => a.p.clone())
      const park = () => Math.hypot(sedan.body.x - 4.68, sedan.body.z + 49)
      const dist = (a) => Math.hypot(a.contact.x, a.contact.z)
      const loop = () => {
        advance(72 - game.clock.elapsed)
        render(0)
        check(game.clock.phase === 'playing', 'loop')
        check(park() < 0.0001 && Math.abs(sedan.collider.translation().z + 49) < 0.0001, 'parked return')
        check(!v.stopping && !d.speed && !d.slip && c.mode === 'walk' && !ph.street.landing, 'driving return')
        check(
          k.parking.every((a) => !a.motion.vx && !a.motion.vz && !a.motion.spin && !a.yaw),
          'park motion',
        )
        check(
          life.cars.every(
            (a, i) =>
              !a.motion.spin &&
              !a.motion.vx &&
              !a.motion.vz &&
              !a.contact.hit &&
              [a.x, a.z, a.dx, a.dz].every((n, j) => Math.abs(n - start[i][j]) < 0.001),
          ),
          'traffic return',
        )
        check(
          life.people.every((a, i) => a.p.distanceTo(people[i]) < 0.001 && !a.contact.hit),
          'pedestrian return',
        )
        check(counts === count(), 'physics growth')
      }
      let report = {}
      if (name === 'crossing') {
        // Preserve the original benchmark input as a collision test. Its
        // later turn takes the Comet across a walker and into a sedan.
        c.reset()
        ph.reset(ph.feet.clone().set(0, 0.171, -19.5))
        for (let i = 0; i < 4; i++) c.update(1 / 60, 0)
        c.interactions.trigger()
        for (let i = 0; i < 120; i++) c.update(1 / 60, 0)
        check(c.mode === 'driving', 'entry')
        let min = Infinity,
          impact = 0,
          dodge = 0
        for (const [ticks, keys] of [
          [79, ['KeyW']],
          [25, ['KeyW', 'KeyD']],
          [56, ['KeyD']],
          [35, []],
          [160, ['KeyW']],
          [80, ['KeyS']],
        ]) {
          for (let i = 0; i < ticks; i++) {
            steps(1, keys)
            const car = box(d.position.x, d.position.z, d.yaw)
            for (const w of life.people) min = Math.min(min, -depth(car, w.p.x, w.p.z, 2.345, 1.028))
            dodge = Math.max(dodge, dist(life.people[12]))
            impact = Math.max(impact, d.impact)
          }
        }
        report = { min, impact, dodge }
        check(min > 0.3 && dodge > 0.1 && impact > 0.5, JSON.stringify(report))
      } else if (name === 'sprint') {
        for (const car of [life.cars[7], life.cars[16]]) {
          const speed = car.track.speed
          ph.reset(ph.feet.clone().set(car.x - car.dz * 1.78, 0.021, car.z + car.dx * 1.78))
          let min = 10
          for (let i = 0; i < 16; i++) {
            c.yaw = c.desired.x = Math.atan2(-car.dz, car.dx)
            steps(1, ['KeyW', 'ShiftLeft'])
            const gap = -depth(car, ph.feet.x, ph.feet.z, 2.28, 1.05)
            min = Math.min(min, gap)
            check(
              gap >= 0.31 && dist(car) < 0.0001,
              'human displaced car or penetrated ' + [car.id, gap, dist(car)],
            )
          }
          check(min < 0.5, 'missed sprint ' + min)
          report[car.id] = { speed, min }
        }
      } else {
        board()
        if (name === 'exit') {
          road(0, -49, -pi / 2, 20)
          tap('KeyE')
          steps(12, ['KeyW'])
          check(
            v.stopping &&
              d.speed < 17 &&
              document.querySelector('#notice').textContent === 'Stopping to exit',
            'autobrake',
          )
          tap('KeyE')
          check(!v.stopping, 'cancel')
          for (const key of ['KeyW', 'KeyS']) {
            tap('KeyE')
            check(v.stopping, 're-request')
            tap(key)
            check(!v.stopping, 'cancel via ' + key)
          }
          tap('KeyE')
          let i = 0
          while (c.mode === 'driving' && i++ < 80) steps(1)
          check(c.mode === 'exiting' && i < 60, 'brake delay')
          steps(94)
          check(c.mode === 'walk' && ph.grounded, 'landing')
          report.brakeSeconds = i / 60
          c.reset()
          board()
          road(0, -40, -pi / 2, 1.5)
          const door = v.car.anchors.ExitDriver.getWorldPosition(ph.feet.clone())
          const bystander = life.people[12]
          const prior = bystander.p.clone()
          bystander.p.copy(door)
          check(!v.space(1, false), 'occupied driver side')
          bystander.p.copy(prior)
          tap('KeyE')
          check(c.mode === 'exiting' && !d.speed, 'quick exit')
        } else if (name === 'wall') {
          road(7.36, -41.85, pi / 2, 1)
          tap('KeyE')
          steps(95)
          check(c.mode === 'walk' && v.side === -1 && ph.grounded, 'passenger side')
          report.x = ph.feet.x
        } else if (name === 'chain') {
          const other = k.parking.find((a) => Math.abs(a.body.x - 4.68) < 0.01 && a.body.z === -59)
          other.pose(4.68, -55.2, 0, 0)
          const wall = ph.box(4.68, 1, -58.1, 6, 2, 0.15)
          road(4.68, -39, -pi / 2, 24)
          let furthest = 0
          for (let i = 0; i < 120; i++) {
            steps(1)
            furthest = Math.max(furthest, -55.2 - other.body.z)
            check(other.body.z - 2.24 >= -58.025, 'wall')
            check(overlap(sedan.body, other.body, 2.24, 0.92, 2.24, 0.92) < 0.001, 'chain overlap')
          }
          check(furthest > 0.05 && park() > 1, 'momentum ' + [furthest, park()])
          report = { furthest, parked: park() }
          ph.world.removeCollider(wall, true)
        } else if (name === 'head' || name === 'side') {
          const b = moving
          if (name === 'head') road(b.x, b.z - 11, pi / 2, 20)
          else road(b.x - 10, b.z - 2.5, pi, 20)
          let hit = 0,
            shift = 0,
            angle = 0,
            closest = 99
          for (let i = 0; i < 120; i++) {
            steps(1)
            const separation = -overlap(box(d.position.x, d.position.z, d.yaw), b, 2.345, 1.028)
            closest = Math.min(closest, separation)
            check(separation > -0.02, 'penetration ' + separation)
            hit = Math.max(hit, b.contact.hit)
            shift = Math.max(shift, dist(b))
            angle = Math.max(angle, Math.abs(b.contact.yaw))
          }
          check(hit > 0.8 && shift > 0.08 && shift < 5, 'impact ' + [hit, shift, angle, closest])
          road(0, -47, 0)
          const old = b.track.distance
          steps(600)
          report = { hit, shift, angle, closest, resumed: b.track.distance - old }
          check(report.resumed > 1 && dist(b) < 0.1, 'recovery ' + JSON.stringify(report))
        } else if (name === 'family') {
          const group = game.family.group
          road(70.06, 45, -pi / 2, 16)
          const closest = [99, 99, 99],
            offset = [0, 0, 0],
            reaction = [0, 0, 0]
          for (let i = 0; i < 100; i++) {
            steps(1)
            for (const [j, w] of group.entries()) {
              const gap = -depth(box(d.position.x, d.position.z, d.yaw), w.p.x, w.p.z, 2.345, 1.028)
              closest[j] = Math.min(closest[j], gap)
              offset[j] = Math.max(offset[j], dist(w))
              reaction[j] = Math.max(reaction[j], w.contact.hit)
              check(gap > 0.31 && ph.streetClear(w.p.x, w.p.z, w.p.x, w.p.z), 'family clipping ' + [j, gap])
            }
          }
          report = { closest, offset, reaction }
          check(
            closest.every((g) => g < 2) && offset.every((x) => x > 0.1),
            'family approach ' + JSON.stringify(report),
          )
          road(0, -40, 0)
          steps(120)
          check(
            group.every((w) => dist(w) < 0.06 && !w.contact.hit),
            'recovery',
          )
        } else {
          road(4.29, -39, -pi / 2, 22)
          steps(60)
          check(park() > 0.5 && Math.abs(sedan.yaw) > 0.01, 'displacement')
          report = { parked: park(), yaw: sedan.yaw }
          loop()
          board()
          road(4.68, -39, -pi / 2, 20)
          steps(50)
          check(park() > 1, 'second impact')
        }
      }
      loop()
      return { ...report, counts }
    }, name)
    console.log(name, result)
    assert.equal(typeof result.counts, 'string')
  }
})
