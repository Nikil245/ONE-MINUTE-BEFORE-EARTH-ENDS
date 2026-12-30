// Run inside the development browser. Only position fixtures directly. Inputs,
// character motion, transitions, physics and renderer are the live game.
export async function gameplay() {
  const {
    control: c,
    physics: p,
    comet: car,
    vehicle: v,
    hero: h,
    renderer: r,
    audio,
    render,
    pause,
  } = window.review
  const d = v.drive,
    w = p.world,
    pi = Math.PI
  pause(true)
  const checks = []
  const check = (id, title, ok, details) => checks.push([id, title, !!ok, details])
  const near = (x, y, t = 0.001) => Math.abs(x - y) < t
  const key = (code, repeat = false) =>
    dispatchEvent(new KeyboardEvent('keydown', { code, repeat, cancelable: true }))
  const release = (code) => dispatchEvent(new KeyboardEvent('keyup', { code }))
  const press = (code) => {
    key(code)
    release(code)
  }
  const sim = (n, keys = [], hz = 60) => {
    keys.forEach((code) => key(code))
    for (let i = 0; i < n; i++) c.update(1 / hz, 0)
    keys.forEach(release)
  }
  const visible = (id) => !document.querySelector('#' + id).hidden
  // Compare the animated skin with the chrome geometry. The hand joint itself
  // sits at the wrist and is a poor proxy for the distance to the fingers.
  const handleGap = (side) => {
    const hand = h.root.getObjectByName(side > 0 ? 'RightHand' : 'LeftHand')
    const handle = car.anchors.HandleDriver.position.clone()
    handle.z *= side
    const chrome = []
    const point = p.feet.clone()
    car.doors[side > 0 ? 0 : 1].traverse((mesh) => {
      if (mesh.material?.name !== 'Comet_Chrome') return
      const positions = mesh.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i)
        if (point.distanceTo(handle) < 0.15) chrome.push(mesh.localToWorld(point.clone()))
      }
    })
    h.root.updateMatrixWorld(true)
    let min = Infinity
    h.root.traverse((mesh) => {
      if (!mesh.isSkinnedMesh) return
      const bone = mesh.skeleton.bones.indexOf(hand)
      const { skinIndex, skinWeight } = mesh.geometry.attributes
      for (let i = 0; i < skinIndex.count; i++) {
        for (let j = 0; j < 4; j++) {
          if (skinIndex.getComponent(i, j) !== bone || skinWeight.getComponent(i, j) <= 0.5) continue
          mesh.localToWorld(mesh.getVertexPosition(i, point))
          for (const v of chrome) min = Math.min(min, v.distanceTo(point))
        }
      }
    })
    return min
  }
  const meter = (gear, kmh, lights = false) =>
    visible('speedometer') &&
    document.querySelector('#speedometer span').textContent === gear &&
    document.querySelector('#speedometer strong').textContent === String(kmh) &&
    document.querySelector('#speedometer b').hidden === !lights
  const place = (z = -19.5, x = 0) => {
    c.reset()
    p.reset(p.feet.clone().set(x, 0.171, z))
    c.focus.set(x, 1.647, z)
    sim(5)
  }
  const start = () => {
    place()
    press('KeyE')
    sim(117)
  }
  const road = (x = 0, z = -35, yaw = -pi / 2, speed = 0) => {
    d.reset()
    d.position.set(x, 0, z)
    d.yaw = yaw
    d.body.setTranslation(d.position, true)
    d.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    d.park()
    w.step()
    d.speed = speed
    d.body.setLinvel({ x: -speed * Math.cos(yaw), y: 0, z: speed * Math.sin(yaw) }, true)
  }
  const single = () => {
    let actors = 0,
      cars = 0
    r.scene.traverse((o) => {
      if (o.name === 'Hips') actors++
      if (o.name === 'CometRoot') cars++
    })
    return actors === 1 && cars === 1 && h.root.visible
  }
  const pack = h.root.getObjectByName('Pack')
  const restored = () =>
    c.mode === 'walk' &&
    p.capsule.isEnabled() &&
    p.grounded &&
    pack.scale.x === 1 &&
    near(p.feet.z, 6.9) &&
    near(d.position.z, -21.62) &&
    near(d.yaw, 0.025) &&
    !d.speed &&
    !d.steer &&
    !car.doors.some((o) => o.rotation.y) &&
    !d.lights &&
    !visible('speedometer') &&
    !c.keys.size &&
    near(r.camera.fov, 56) &&
    near(c.distance, 3.73)
  place()
  check(
    'INT-01',
    'Driver-side prompt',
    visible('interact') && document.querySelector('#interact span').textContent === 'Enter Vehicle',
  )
  p.reset(p.feet.clone().set(0, 0.171, -17.9))
  sim(4)
  const sticky = visible('interact')
  sim(20, ['KeyS'])
  check('INT-02', 'Hysteresis and retreat', sticky && !visible('interact'))
  place()
  const wall = p.box(0, 1, -20.06, 3, 2, 0.12)
  sim(4)
  const blocked = !visible('interact')
  w.removeCollider(wall, true)
  sim(4)
  const clear = visible('interact')
  sim(17, ['Space'])
  press('KeyE')
  const airborne = !p.grounded && !visible('interact') && c.mode === 'walk'
  place(-23.5)
  sim(18)
  check(
    'INT-03',
    'Wall, airborne and passenger-side rejection',
    blocked && clear && airborne && !visible('interact'),
    [blocked, clear, airborne],
  )
  place()
  press('F2')
  const y = r.camera.position.y
  sim(20, ['KeyE'])
  check(
    'INT-04',
    'F2 retains E ascend',
    c.mode === 'free' && !visible('interact') && r.camera.position.y > y + 2,
  )
  place()
  press('Tab')
  press('KeyE')
  check('INT-06', 'Settings suppress interaction', !visible('interact') && c.locked && c.mode === 'walk')
  const dialog = document.querySelector('dialog')
  dialog.close()
  await new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }))
  sim(3)
  const one = single(),
    before = p.feet.clone()
  key('KeyE')
  sim(6)
  for (let i = 0; i < 5; i++) key('KeyE', true)
  check('INT-05', 'Held E fires once', c.mode === 'entering' && near(v.elapsed, 0.1))
  release('KeyE')
  press('KeyR')
  check('INT-07', 'R releases interaction and restores foot controls', restored() && !c.interactions.busy)
  place()
  press('KeyE')
  sim(18)
  press('KeyR')
  check('RST-02', 'R 300 ms into entry', restored())
  place()
  press('KeyE')
  const path = [r.camera.position.clone()]
  let aligned = false,
    atDoor = false
  for (let i = 0; i < 117; i++) {
    if (i < 5) press('KeyE')
    sim(1, i < 26 ? ['KeyW', 'Space'] : [])
    path.push(r.camera.position.clone())
    if (i === 10) check('ENT-04', 'Rapid taps do not restart entry', near(v.elapsed, 11 / 60))
    if (i === 19) aligned = h.root.position.distanceTo(v.landing) < 0.2 && Math.cos(h.root.rotation.y) < -0.98
    if (i === 25)
      atDoor = h.root.position.distanceTo(car.anchors.EntryDriver.getWorldPosition(p.feet.clone())) < 0.2
    if (i === 29) {
      const reach = h.root
        .getObjectByName('RightHand')
        .getWorldPosition(p.feet.clone())
        .distanceTo(car.anchors.HandleDriver.getWorldPosition(p.feet.clone()))
      const gap = handleGap(1)
      check(
        'ENT-01',
        'Align on pavement, approach sill and reach handle',
        aligned && atDoor && reach < 0.2 && gap < 0.04,
        {
          gap,
          aligned,
          atDoor,
          reach,
        },
      )
    }
    if (i === 60)
      check(
        'ENT-02',
        'No walking or jumping while boarding',
        p.feet.distanceTo(before) < 0.01 &&
          !p.capsule.isEnabled() &&
          single() &&
          car.doors[0].rotation.y < -1,
      )
  }
  check('ENT-03', 'Seated capsule suspended', c.mode === 'driving' && !p.capsule.isEnabled() && single())
  const maxStep = Math.max(...path.slice(1).map((p, i) => p.distanceTo(path[i])))
  check(
    'ENT-05',
    'Continuous chase blend',
    near(c.distance, 5) && near(r.camera.fov, 60) && maxStep < 0.4,
    maxStep,
  )
  const joint = (name) => car.root.worldToLocal(h.root.getObjectByName(name).getWorldPosition(p.feet.clone()))
  const hips = joint('Hips'),
    head = joint('Head')
  check(
    'ASSET-07',
    'Seated skeleton, knees, footwell, pack and hands',
    hips.distanceTo(car.anchors.SeatDriver.position) < 0.005 &&
      head.y < 0.97 &&
      pack.scale.x < 0.002 &&
      ['Left', 'Right'].every((side) => {
        const foot = joint(side + 'Foot')
        return (
          foot.x < -0.38 &&
          foot.y > 0.29 &&
          foot.y < 0.39 &&
          joint(side + 'Leg').y > 0.45 &&
          joint(side + 'Hand').distanceTo(car.steering.position) < 0.21
        )
      }),
    [hips, head],
  )
  const initialYaw = r.camera.rotation.y
  document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: 280 }))
  sim(20)
  const orbit = Math.abs(r.camera.rotation.y - initialYaw) > 0.45
  press('KeyF')
  sim(1)
  const lit = car.lamps.Headlights.emissiveIntensity >= 5 && meter('N', 0, true)
  road()
  sim(60, ['KeyW'])
  let ghost = false
  w.forEachCollider((col) => {
    const pos = col.translation()
    if (Math.abs(pos.x) < 1 && Math.abs(pos.z + 21.62) < 0.5 && pos.y > 0.2) ghost = true
  })
  const first = d.speed
  sim(120, ['KeyW'])
  check(
    'DRV-01',
    'Acceleration and mouse orbit',
    !ghost && orbit && lit && first > 9 && first < 13 && d.speed > 22 && d.speed <= 24.01,
    [first, d.speed],
  )
  sim(180, ['KeyW'])
  check(
    'DRV-06',
    'Six seconds on Bridge Avenue',
    d.speed >= 23.9 && d.speed <= 24.01 && d.position.z < -145 && meter('D', 86) && r.camera.fov > 67.5,
    d.position.z,
  )
  press('KeyE')
  check('EXT-05', 'Unsafe exit refused', c.mode === 'driving' && visible('notice'))
  sim(10, ['KeyS'])
  const braking = car.lamps.BrakeLights.emissiveIntensity >= 5 && d.speed < 22
  sim(71, ['KeyS'])
  check('DRV-02', 'Brake to zero before reversing', braking && near(d.speed, 0), d.speed)
  const spin = d.spin
  sim(120, ['KeyS'])
  check(
    'DRV-03',
    'Reverse speed, spin and white lamps',
    near(d.speed, -8) && d.spin < spin && car.lamps.ReverseLights.emissiveIntensity >= 4 && meter('R', 29),
    d.speed,
  )
  const turn = (speed, code, hand = false) => {
    road(0, -60, -pi / 2, speed)
    sim(25, hand ? [code, 'Space'] : [code])
    return [d.yaw + pi / 2, Math.abs(d.slip)]
  }
  const turns = ['KeyA', 'KeyD'].map((k) => [turn(10, k)[0], turn(22, k)[0]])
  check(
    'DRV-04',
    'Both steering directions with speed attenuation',
    turns.every(([a, b], i) => Math.abs(a) > Math.abs(b) && b * (1 - 2 * i) > 0.18),
    turns,
  )
  const grip = turn(18, 'KeyA'),
    drift = turn(18, 'KeyA', true)
  check('DRV-05', 'Controlled handbrake slip', drift[1] > grip[1] && drift[1] <= 6 && drift[0] < 1, [
    grip,
    drift,
  ])
  road()
  sim(60, ['KeyW'])
  const distance = -35 - car.root.position.z
  const rolling = car.wheels.every((o) => near(o.rotation.z, distance / 0.351))
  sim(30, ['KeyA'])
  check(
    'DRV-07',
    'Wheel travel, steering and fixed calipers',
    rolling &&
      car.knuckles.every((o) => o.rotation.y > 0.5 && o.rotation.y <= 0.52) &&
      car.root.getObjectByName('BrakeCaliper_FL').rotation.z === 0 &&
      car.steering.quaternion.angleTo(car.base) > 1,
  )
  const impact = (...args) => {
    road(...args)
    sim(60, ['KeyW'])
    return d.position.clone()
  }
  road(0, -40)
  sim(90)
  const obstruction = p.box(0, 2, -36.7, 6, 4, 0.3)
  sim(3)
  const shorter = c.distance < 4 && r.camera.position.z < -37
  w.removeCollider(obstruction, true)
  sim(60)
  const recovered = near(c.distance, 5)
  const wallHit = impact(0, -41.85, pi, 24)
  check(
    'DRV-08',
    'Downtown facade stops the chassis',
    shorter && recovered && wallHit.x > 3 && wallHit.x < 6.3 && Math.abs(d.speed) < 1,
    wallHit,
  )
  const carHit = impact(4.68, -39, -pi / 2, 20)
  sim(65, ['KeyS'])
  check(
    'DRV-09',
    'Parked sedan collision and release',
    near(carHit.z, -44.415, 0.08) && d.position.z > carHit.z + 1,
    carHit,
  )
  const coast = [
    impact(140, 0, pi, 24).x,
    impact(0, 140, pi / 2, 24).z,
    -impact(30, -140, -pi / 2, 24).z,
    -impact(-140, 0, 0, 24).x,
  ]
  check(
    'DRV-10',
    'All four waterfront boundaries',
    coast.every((x) => x > 146 && x < 146.6),
    coast,
  )
  const gates = [-104, 104].map((x) => impact(x, -26, -pi / 2, 24).z)
  check(
    'DRV-11',
    'Both locked facility gates',
    gates.every((z) => z > -34 && z < -33),
    gates,
  )
  const paths = [30, 60, 144].map((hz) => {
    road()
    sim(hz, ['KeyW'], hz)
    sim(hz / 3, ['KeyW', 'KeyD'], hz)
    return d.position.clone()
  })
  check(
    'DRV-12',
    '30, 60 and 144 Hz agree',
    paths.every((pt) => pt.distanceTo(paths[0]) < 0.05),
    paths,
  )
  road(0, -40)
  const barriers = [-1, 1].map((side) => p.box(side * 1.4, 1, -40, 0.1, 2, 5))
  sim(2)
  press('KeyE')
  const trapped = c.mode === 'driving' && visible('notice') && !p.capsule.isEnabled()
  barriers.forEach((b) => w.removeCollider(b, true))
  sim(2)
  press('KeyE')
  sim(99)
  check('ENT-06', 'Single protagonist and car throughout', one && single())
  check(
    'EXT-01',
    'Reject boxed-in exit then use clear driver side',
    trapped && c.mode === 'walk' && p.feet.x < -1.4 && p.grounded && p.capsule.isEnabled(),
  )
  check(
    'EXT-06',
    'IDLE and pack restored',
    h.motion.state === 'IDLE' && pack.scale.toArray().every((x) => x === 1),
  )
  check('EXT-08', 'Walking camera restored', near(c.distance, 3.73) && near(r.camera.fov, 56))
  const view = r.camera.rotation.y
  document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: 35 }))
  sim(56, ['KeyS', 'KeyC'])
  const slow = p.speed
  sim(45, ['KeyS', 'ShiftLeft'])
  const fast = p.speed
  sim(20, ['Space'])
  check(
    'EXT-07',
    'Walk, sprint, jump and orbit after exit',
    slow > 1.5 && slow < 2 && fast > 6 && !p.grounded && Math.abs(r.camera.rotation.y - view) > 0.05,
    [slow, fast],
  )
  for (const [id, x, z, title] of [
    ['EXT-02', 7.36, -41.85, 'Building'],
    ['EXT-03', 2.55, -49, 'Sedan'],
    ['EXT-04', 147.55, 10, 'Rail'],
  ]) {
    start()
    road(x, z, pi / 2)
    press('KeyE')
    sim(50)
    const passengerExit = car.doors[1].rotation.y > 1 && car.doors[0].rotation.y === 0
    sim(55)
    const safe = v.side === -1 && c.mode === 'walk' && p.feet.x < x - 1.3 && p.grounded && visible('interact')
    press('KeyE')
    sim(30)
    const gap = handleGap(-1)
    sim(30)
    const passengerEntry = car.doors[1].rotation.y > 1 && car.doors[0].rotation.y === 0
    sim(57)
    check(
      id,
      title + ' blocks driver door, passenger exit and re-entry',
      safe &&
        passengerExit &&
        passengerEntry &&
        gap < 0.04 &&
        c.mode === 'driving' &&
        joint('Hips').distanceTo(car.anchors.SeatDriver.position) < 0.005,
      { feet: p.feet.toArray(), passengerExit, passengerEntry, gap },
    )
  }
  // A narrow post can block the door swing without obstructing the exit capsule.
  // Check that walking away and back still permits entry, then drive clear and
  // recover normal driver-side access without a reset between trips.
  start()
  road(0, -40)
  const post = p.box(-2.08, 1, -39.6, 0.15, 2, 0.15)
  sim(3)
  press('KeyE')
  sim(105)
  const byPost = v.side === -1 && c.mode === 'walk' && p.grounded
  sim(60, ['KeyS'])
  const away = !visible('interact')
  sim(60, ['KeyW'])
  press('KeyE')
  sim(117)
  const returned = c.mode === 'driving'
  sim(64, ['KeyW'])
  sim(75, ['Space'])
  press('KeyE')
  sim(105)
  const normal = c.mode === 'walk' && v.side === 1 && p.grounded && visible('interact')
  press('KeyE')
  sim(117)
  check(
    'EXT-09',
    'Walk away, return through passenger door and park clear of post',
    byPost && away && returned && normal && c.mode === 'driving',
    { byPost, away, returned, normal },
  )
  w.removeCollider(post, true)
  start()
  road(50, -80, 0, 20)
  press('KeyF')
  sim(2, ['KeyW', 'KeyA'])
  press('KeyR')
  check(
    'RST-01',
    'Moving reset clears pose, lights, motion and inputs',
    restored() &&
      car.wheels.every((o) => o.rotation.z === 0) &&
      near(d.body.linvel().x, 0) &&
      near(d.body.angvel().y, 0) &&
      !d.braking &&
      car.lamps.Headlights.emissiveIntensity < 1,
  )
  start()
  press('KeyE')
  sim(12)
  press('KeyR')
  check('RST-03', 'R 200 ms into exit', restored())
  const counts = () => [
    w.bodies.len(),
    w.colliders.len(),
    r.gl.info.memory.geometries,
    r.gl.info.memory.textures,
    r.gl.info.programs.length,
  ]
  const graph = audio.motor
  let cycles = 0,
    baseline,
    stable = true
  for (let i = -1; i < 10; i++) {
    start()
    road()
    sim(120, ['KeyW', 'KeyH'])
    render(0)
    sim(120, ['Space'])
    press('KeyE')
    sim(100)
    render(0)
    if (
      i >= 0 &&
      c.mode === 'walk' &&
      single() &&
      p.grounded &&
      near(d.speed, 0) &&
      !visible('speedometer')
    ) {
      press('KeyE')
      sim(117)
      if (c.mode === 'driving') cycles++
    }
    press('KeyR')
    render(0)
    stable &&= restored() && audio.motor === graph
    if (i === -1) baseline = counts()
  }
  const after = counts()
  check('RST-04', 'Ten drive, stop, exit and re-entry cycles', cycles === 10, cycles)
  check(
    'RST-05',
    'No physics growth',
    after.slice(0, 2).every((x, i) => x === baseline[i]),
    [baseline, after],
  )
  check(
    'RST-08',
    'No GPU resource growth',
    after.slice(2).every((x, i) => x === baseline[i + 2]),
    [baseline, after],
  )
  start()
  press('KeyF')
  sim(1)
  check('RST-06', 'One toggle after ten resets', d.lights)
  sim(6, ['KeyW', 'KeyH'])
  await new Promise((resolve) => setTimeout(resolve, 100))
  const audible = graph.engine.gain.value > 0.01 && graph.horn.gain.value > 0.01
  const parkedAt = car.root.position.clone()
  press('Tab')
  press('KeyR')
  const protectedDrive = dialog.open && c.locked && c.mode === 'driving' && car.root.position.equals(parkedAt)
  audio.enable(false)
  await new Promise((resolve) => setTimeout(resolve, 100))
  const muted = audio.audio.state === 'suspended'
  audio.enable(true)
  const stillPaused = audio.audio.state === 'suspended'
  const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }))
  dialog.close()
  await closed
  press('KeyR')
  const modalReset = protectedDrive && stillPaused && restored()
  await new Promise((resolve) => setTimeout(resolve, 150))
  check(
    'RST-07',
    'One engine graph, horn, mute and reset only after closing Settings',
    stable &&
      modalReset &&
      audible &&
      muted &&
      graph.engine.gain.value < 0.001 &&
      graph.horn.gain.value < 0.001,
    [stable, modalReset, audible, muted],
  )
  return checks
}
