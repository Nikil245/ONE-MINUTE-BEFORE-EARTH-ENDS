// Drive the live controllers with keyboard and mouse events. No pose, time or progress writes.
export function startRoute() {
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
    for (let i = 0; i < Math.round(t * 60); i++) yield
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
  function* bunker() {
    yield* walk(...north, [26, -26], [26, -78], [35.45, -78], [35.45, -83.3])
    yield 'order'
    interact('evacuation')
    yield* wait(0.52)
    yield 'code'
    yield* walk([35.45, -78], [78, -78], [78, -130], [75.85, -139.6])
    yield 'vault'
    interact('Unlock')
    yield* wait(1.15)
    yield 'open'
    yield* walk([78, -140.35])
    interact('Enter bunker')
    yield* wait(1.3)
    yield 'shelter'
    yield* wait(2.94)
    yield 'collapse'
    yield* wait(3.33)
    yield 'radio'
  }
  function* humanity() {
    yield* walk(...north, [95, -26], [95, -31.7])
    interact('tracking')
    yield* walk([95, -26], [-95, -26], [-95, -31.7])
    interact('Launch')
    yield* wait(0.36)
    yield 'silo'
    yield* wait(0.99)
    yield 'launch'
    yield* wait(3.25)
    yield 'intercept'
  }
  function* badge() {
    yield* walk([0, 19], [0, 26], [78, 26], [78, 78], [99, 78], [99, 73.53])
    yield 'briefcase'
    interact('briefcase')
    yield* wait(0.5)
    yield 'badge'
    yield* wait(72 - l.elapsed)
  }
  function* drive(east) {
    const { drive } = review.vehicle
    const sign = east ? 1 : -1
    const goal = east ? 101 : 95
    interact('Enter Vehicle')
    yield* wait(1.97)
    for (let i = 0; i < 1200; i++) {
      const { x, z } = review.comet.root.position
      const speed = Math.abs(drive.speed)
      if (sign * x + (speed * speed) / 36 >= goal) break
      const target = Math.atan2(z + 26, Math.max(8, speed * 0.68)) * sign
      const diff = (target - drive.yaw) * sign
      const steer = diff > 0.018 ? ['KeyD'] : diff < -0.018 ? ['KeyA'] : []
      keys(east ? 'KeyS' : 'KeyW', ...steer)
      yield
    }
    for (let i = 0; i < 120 && Math.abs(drive.speed) > 0.31; i++) {
      keys(east ? 'KeyW' : 'KeyS')
      yield
    }
    keys()
    yield
    tap('KeyE')
    yield* wait(1.72)
    if (c.mode !== 'walk') throw Error('Could not exit at ' + review.comet.root.position.toArray())
  }
  function* enterLab(car = false) {
    if (car) {
      yield* walk(...north.slice(0, 2), [0, -19.5])
      yield* drive(true)
      yield* walk([105.7, -23.5], [105.7, -34.46])
    } else yield* walk(...north, [105.6, -26], [105.6, -34.46])
    yield 'reader'
    interact('Scan')
    yield* wait(0.42)
    yield* walk([105.6, -39], [107.69, -42.12])
    yield 'shutter'
    interact('Open B1')
    yield* wait(0.94)
    yield 'lift'
    interact('Take lift')
    yield* wait(0.21)
    yield 'lab'
    yield* walk([111, -50.02])
  }
  function* scientist() {
    yield* badge()
    yield* enterLab()
    interact('personal')
    yield* wait(1.67)
    yield 'identity'
    yield* wait(4.56)
    yield 'anchor'
    yield* wait(3.24)
    yield 'chronos'
  }
  function* final(car = false) {
    if (!l.authorized) {
      yield* walk(...north, [95, -26], [95, -31.7])
      interact('tracking')
      yield* wait(72 - l.elapsed)
    }
    yield* enterLab(car)
    interact('Disable')
    yield* wait(0.1)
    yield 'shutdown'
    if (car) {
      yield* walk([105.7, -30], [105.7, -23.4], [101, -23.94])
      yield* drive(false)
      yield* walk([-91.45, -23.7], [-91.45, -30], [-95, -31.62])
    } else yield* walk([104, -32], [93, -28.5], [-88, -28.5], [-95, -31.62])
    yield 'deadline'
    interact('Launch')
    yield* wait(4.35)
    yield 'deflection'
    yield* wait(4.54)
    yield 'offline'
    yield* wait(3.51)
    yield 'tomorrow'
  }
  const routes = { car: () => final(true), bunker, humanity, scientist, 'break-loop': final }
  window.run = (id) => {
    const path = routes[id]()
    let done = false
    window.next = (frames = 10000) => {
      for (let i = 0; i < frames; i++) {
        const step = done ? {} : path.next()
        done = done || step.done
        advance(1 / 60)
        if (step.value || (done && l.finished) || i === frames - 1) {
          render(0)
          return {
            shot: step.value,
            ticks: i + 1,
            finished: l.finished,
            id: l.ending,
            launch: l.launchTime,
            elapsed: l.elapsed,
            phase: l.phase,
          }
        }
      }
    }
  }
}
