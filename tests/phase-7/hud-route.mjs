// Runs entirely in the preview document. Read the same SVG transforms,
// speedometer and prompt text the player sees. Use only mouse/key events.
export async function driveFromMap() {
  if ('review' in window) throw Error('Production exposes test controls')
  const $ = (s) => document.querySelector(s)
  const player = $('#mapPlayer').transform.baseVal
  const view = $('#mapLook').transform.baseVal
  const speed = () => Number($('#speedometer strong').textContent) / 3.6
  const position = () => player.getItem(0).matrix
  const angle = (list) => (list.getItem(1).angle * Math.PI) / 180
  const raf = () => new Promise(requestAnimationFrame)
  const start = await raf()
  let now = start
  const intervals = []
  const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code }))
  let held = []
  function hold(...keys) {
    for (const k of held) if (!keys.includes(k)) key('keyup', k)
    for (const k of keys) if (!held.includes(k)) key('keydown', k)
    held = keys
  }
  const tap = (k) => {
    hold(k)
    hold()
  }
  async function frame() {
    const previous = now
    now = await raf()
    intervals.push(now - previous)
    if (now - start >= 60000) throw Error('60 s exceeded at ' + $('#mapPlayer').getAttribute('transform'))
  }
  async function wait(ms) {
    hold()
    const end = now + ms
    while (now < end) await frame()
  }
  async function interact(label) {
    const prompt = $('#interact')
    const deadline = now + 2000
    while (prompt.hidden || !prompt.textContent.includes(label)) {
      if (now > deadline)
        throw Error('Missing ' + label + ' near ' + $('#mapPlayer').getAttribute('transform'))
      await frame()
    }
    console.log(((now - start) / 1000).toFixed(2), prompt.innerText)
    tap('KeyE')
    await frame()
  }
  async function walk(...points) {
    let desired = -angle(view)
    for (const point of points) {
      const final = point === points.at(-1)
      while (true) {
        const { e: x, f: z } = position()
        const dx = point[0] - x,
          dz = point[1] - z
        const d = Math.hypot(dx, dz)
        if (d < (final ? 0.54 : 1.27)) break
        const yaw = Math.atan2(-dx, -dz)
        const delta = yaw - desired
        const movementX = Math.round(-Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.00222)
        if (movementX) {
          document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX }))
          desired -= movementX * 0.00222
        }
        if (Math.cos(yaw + angle(view)) > 0.65) hold('KeyW', ...(!final || d > 1.8 ? ['ShiftLeft'] : []))
        else hold()
        await frame()
      }
    }
    await wait(140)
  }
  async function drive(east) {
    const sign = east ? 1 : -1
    await interact('Enter Vehicle')
    while ($('#speedometer').hidden) await frame()
    while (true) {
      const { e: x, f: z } = position()
      const v = speed()
      if (sign * x + (v * v) / 36 >= (east ? 101 : 95)) break
      const yaw = -Math.PI / 2 - angle(player)
      const delta = Math.atan2(z + 26, Math.max(8, v * 0.68)) - sign * yaw
      const turn = delta > 0.018 ? ['KeyD'] : delta < -0.018 ? ['KeyA'] : []
      hold(east ? 'KeyS' : 'KeyW', ...turn)
      await frame()
    }
    while (speed() > 0) {
      hold(speed() < 2 ? 'Space' : east ? 'KeyW' : 'KeyS')
      await frame()
    }
    hold()
    await frame()
    const { e: x, f: z } = position()
    console.log('Parked', x, z)
    if (Math.abs(z + 26) > 1.25 || Math.abs(x - (east ? 101 : -95)) > 1.6)
      throw Error('Missed parking target')
    tap('KeyE')
    await wait(1760)
    if ($('#mapCar').getAttribute('visibility') !== 'visible') throw Error('Could not exit')
    return [x, z + 2.06]
  }
  tap('Space')
  await frame()
  await walk([4.3, 4.5], [4.3, -4.5], [0, -19.5])
  const door = await drive(true)
  await walk([105.7, -23.5], [105.7, -34.46])
  await interact('Scan')
  await wait(500)
  await walk([105.6, -39], [107.69, -42.12])
  await interact('Open B1')
  await wait(1000)
  await interact('Take lift')
  await wait(250)
  await walk([111, -50.02])
  await interact('Disable')
  await wait(180)
  if ($('#final').hidden) throw Error('Anchor still active')
  await walk([105.7, -30], [105.7, -23.4], door)
  await drive(false)
  await walk([-91.45, -23.7], [-91.45, -30], [-95, -31.62])
  await interact('Launch')
  const seconds = (now - start) / 1000
  return {
    seconds,
    fps: intervals.length / seconds,
    p95: intervals.sort((a, b) => a - b)[Math.floor(0.95 * intervals.length)],
    endings: JSON.parse(localStorage.getItem('t60.progress.v1')).endings,
  }
}
