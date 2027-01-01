// Drive the live controllers with keyboard and mouse events. No pose, time or progress writes.
export function storyRoutes({ live = false, delay = 0, glance = false } = {}) {
  const {
    physics: p,
    control: c,
    game: { clock: l },
    advance,
    render,
  } = review
  let held = []
  function keys(...next) {
    for (const code of held) if (!next.includes(code)) dispatchEvent(new KeyboardEvent('keyup', { code }))
    for (const code of next) if (!held.includes(code)) dispatchEvent(new KeyboardEvent('keydown', { code }))
    held = next
  }
  const tap = (code) => {
    keys(code)
    keys()
  }
  function* wait(t) {
    keys()
    const end = l.worldTime + t
    const phase = l.phase
    while (l.phase === phase && !l.finished && l.worldTime < end - 1e-6) yield
  }
  function* walk(...points) {
    for (const [x, z] of points) {
      for (let i = 0; ; i++) {
        const dx = x - p.feet.x,
          dz = z - p.feet.z,
          d = Math.hypot(dx, dz)
        const end = points.at(-1)[0] === x && points.at(-1)[1] === z
        if (d < (end ? 0.58 : 1.22)) break
        if (i > 2400 || l.phase !== 'playing')
          throw Error('Missed ' + [x, z] + ' from ' + p.feet.toArray() + ' at ' + l.elapsed)
        const yaw = Math.atan2(-dx, -dz)
        const delta = yaw - c.desired.x
        const movementX = Math.round(-Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.00222)
        if (movementX) document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX }))
        if (Math.cos(yaw - c.yaw) > 0.65) keys('KeyW', ...(!end || d > 1.8 ? ['ShiftLeft'] : []))
        else keys()
        yield
      }
    }
    yield* wait(0.13)
  }
  function interact(label) {
    const el = document.querySelector('#interact')
    if (el.hidden || !el.textContent.includes(label))
      throw Error(
        'Wanted ' +
          label +
          ' near ' +
          p.feet.toArray() +
          ' found ' +
          el.textContent +
          ' hidden ' +
          el.hidden +
          ' t=' +
          l.elapsed,
      )
    tap('KeyE')
  }
  const north = [
    [4.3, 4.5],
    [4.3, -4.5],
    [0, -18.8],
    [3.5, -21.6],
    [3.5, -26],
  ]
  const { family } = review.game
  function* meet() {
    yield* walk([0, 19], [0, 26], [70.06, 26], [69.32, 35.6])
    yield 'residential'
    yield* wait(1.72 + delay)
    interact('Escort')
  }
  function* rescue() {
    yield* meet()
    if (glance) {
      // Keep running north while looking back down the pavement.
      const delta = Math.PI - c.desired.x
      document.dispatchEvent(
        new MouseEvent('mousemove', {
          buttons: 1,
          movementX: Math.round(-Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.00222),
        }),
      )
      yield* wait(0.28)
      keys('KeyS', 'ShiftLeft')
      while (p.feet.z > 19 && l.phase === 'playing') yield
      yield 'crossing'
      keys()
    }
    yield* walk([70.06, -135.6], [75.85, -139.6])
    yield 'quay'
    interact('Unlock')
    yield* wait(1.15)
    yield* walk([78, -140.35])
    while (!family.ready && l.phase === 'playing') {
      if (l.elapsed > 59.9)
        throw Error(
          JSON.stringify([family.distance, review.life.cars.map((c) => [c.id, c.x, c.z, family.gap(c)])]),
        )
      yield
    }
    yield 'arrival'
    interact('Bring everyone')
    yield* wait(1.15)
    yield 'thanks'
    yield* wait(1.82)
    yield 'safe'
    yield* wait(2.76)
    yield 'seal'
  }
  function* reset() {
    yield* meet()
    yield* walk([70.06, -60])
    yield* wait(1)
    yield 'escort'
    yield* wait(2)
    yield 'waiting'
    while (l.phase !== 'rewinding') yield
    yield* waitFor(5.36)
    yield 'rewind'
    while (l.phase !== 'playing') yield
    yield 'restored'
  }
  function* waitFor(t) {
    while (l.elapsed < t) yield
  }
  function* nextMinute() {
    keys()
    const before = l.total
    while (l.total === before || l.phase !== 'playing') yield
  }
  function* station() {
    yield* walk(...north, [105.6, -26], [105.6, -34.46])
    interact('Scan')
    yield* wait(0.42)
    yield* walk([105.6, -39], [107.69, -42.12])
    interact('Open B1')
    yield* wait(0.94)
    interact('Take lift')
    yield* wait(0.35)
    yield* walk([108.92, -50.25])
  }
  function* second() {
    if (!l.clues.has('vale-id')) {
      yield* walk([0, 19], [0, 26], [78, 26], [78, 78], [99, 78], [99, 73.53])
      interact('briefcase')
      yield* wait(0.62)
      yield 'badge'
      yield* nextMinute()
    }
    yield* station()
    yield* wait(3.3)
    yield 'station'
    interact('Examine')
    yield* wait(1.28)
    yield 'reading'
    interact('Review')
    yield* wait(1)
    if (l.ending || l.total !== l.trackLoop) throw Error('Same-loop bypass')
    yield* nextMinute()
    yield* charge()
    tap('KeyX')
    if (review.game.deflection.manual) throw Error('Secret visible early')
    interact('Confirm')
    yield* wait(1.55)
    yield 'approach'
    yield* wait(2.36)
    yield 'arc'
    yield* wait(2)
    yield 'flyby'
    yield* wait(2.86)
    yield 'home'
  }
  function* charge() {
    yield* station()
    interact('Compare')
    yield* wait(1.44)
    yield 'plot'
    tap('KeyQ')
    yield* wait(0.32)
    interact('Check')
    yield* wait(0.35)
    if (l.ending) throw Error('Unsafe trajectory')
    for (let i = 0; i < 4; i++) {
      tap('KeyF')
      yield* wait(0.28)
    }
    yield 'course'
    interact('Activate')
    yield* wait(1.33)
    yield 'ready'
  }
  function* sacrifice() {
    yield* charge()
    tap('KeyX')
    if (!review.game.deflection.manual) throw Error('No manual mode')
    if (!live && !glance) {
      tap('KeyX')
      if (review.game.deflection.manual) throw Error('Cancel failed')
      tap('KeyX')
    }
    yield* wait(0.6)
    yield 'fault'
    yield* walk([111, -50.4])
    yield* wait(3.25)
    yield 'choice'
    interact('Stay behind')
    yield* wait(1.73)
    yield 'lock'
    yield* wait(1.28)
    yield 'promise'
    yield* wait(1.82)
    yield 'silence'
    yield* wait(4.75)
    yield 'clear'
    yield* wait(3.1)
    yield 'stars'
    yield* wait(2.46)
    yield 'after'
  }
  function* witness() {
    yield* walk([2.67, 5.26])
    interact('bench')
    yield* wait(0.72)
    yield 'milo'
    yield* wait(3.58)
    yield 'question'
    yield* wait(1.89)
    yield 'reply'
  }
  const routes = { family: rescue, reset, second, sacrifice, witness }
  window.runStory = (id) => {
    const path = routes[id]()
    let done = false,
      closest = 1e3
    window.stepStory = () => {
      const step = done ? {} : path.next()
      done = done || step.done
      if (!live) advance(1 / 60)
      if (family.active && l.phase === 'playing') {
        for (const { p } of family.group)
          for (const car of review.life.cars) {
            const x = car.x - p.x,
              z = car.z - p.z
            const gap = Math.max(
              Math.abs(x * car.dx + z * car.dz) - 2.45,
              Math.abs(x * car.dz - z * car.dx) - 1,
            )
            closest = Math.min(closest, gap)
            if (gap < 0.2) throw Error('Car near family ' + [l.elapsed, car.id, x, z, gap])
          }
      }
      if (!step.value && !(done && (l.finished || id === 'reset' || id === 'witness'))) return
      if (!live) render(0)
      return {
        shot: step.value || 'done',
        phase: l.phase,
        t: +l.elapsed.toFixed(3),
        ending: l.ending,
        launch: l.launchTime,
        total: l.total,
        closest,
        group: family.group.map((w) => w.p.toArray()),
        active: family.active,
        line: review.game.story.line?.key,
      }
    }
    window.nextStory = () =>
      new Promise((resolve, reject) => {
        function update() {
          try {
            do {
              const info = window.stepStory()
              if (info) return resolve(info)
            } while (!live)
            requestAnimationFrame(update)
          } catch (e) {
            reject(e)
          }
        }
        update()
      })
  }
}
