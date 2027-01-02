// Run from the project root with Vite on 5173. Only writes to the offline work area.
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { storyRoutes } from '../../tests/phase-8/routes.mjs'
const preview = !!process.env.PREVIEW
const dir = '.phase12/' + (preview ? 'preview' : 'raw')
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
const shots = {
  film: [
    [0, 3, 'fall'],
    [3, 6, 'impact'],
    [6, 10, 'reverse'],
    [10, 12, 'street'],
    [12, 15, 'wake'],
    [15, 17.5, 'city'],
    [24.5, 25.67, 'watch'],
    [25.67, 27, 'warning'],
    [27, 29, 'meridian'],
    [29, 30, 'lift'],
    [30, 32, 'lab'],
    [32, 34, 'earth'],
    [34, 36, 'badge'],
    [36, 37.5, 'portrait'],
    [37.5, 40, 'anchor'],
    [40, 42, 'family'],
    [46, 47.5, 'panic'],
    [47.5, 50, 'vault'],
    [50, 51, 'alert'],
    [51, 52.5, 'meteor'],
    [59.5, 61.25, 'roof'],
  ],
  escort: [
    [17.5, 19, 'sprint'],
    [42, 43.5, 'ask'],
    [43.5, 46, 'escort'],
  ],
  car: [
    [19, 21.1, 'enter'],
    [21.1, 22.75, 'drift'],
  ],
  crash: [[22.75, 24.5, 'side']],
  race: [[52.5, 54.5, 'speed']],
  defense: [
    [54.5, 56, 'control'],
    [56, 57.5, 'launch'],
    [57.5, 58.5, 'flight'],
    [58.5, 59.5, 'burst'],
  ],
}
function install(mode) {
  const {
    renderer: r,
    film: f,
    effects: e,
    secrets,
    physics,
    control: c,
    game,
    hero,
    advance,
    render,
    vehicle: v,
    life,
  } = review
  const cam = r.camera,
    d = v.drive,
    clock = game.clock
  const gl = r.gl.getContext()
  console.log(
    gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    gl.drawingBufferWidth,
    gl.drawingBufferHeight,
  )
  e.prefs.reduceShake = true
  const shot = (fov, x, y, z, a, b, h) => {
    cam.position.set(x, y, z)
    cam.lookAt(a, b, h)
    cam.fov = fov
    cam.updateProjectionMatrix()
  }
  const tap = (code) => {
    for (const type of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(type, { code }))
  }
  function wait(n) {
    for (let i = 0; i < n; i++) advance(1 / 60)
  }
  function player(x, z) {
    physics.reset(physics.feet.clone().set(x, 0.171, z))
    c.focus.set(x, 1.647, z)
    wait(10)
  }
  function road(x, z, yaw, speed) {
    d.position.set(x, 0, z)
    d.yaw = yaw
    d.body.setTranslation(d.position, true)
    d.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    d.park()
    physics.world.step()
    d.speed = speed
    d.body.setLinvel({ x: -speed * Math.cos(yaw), y: 0, z: speed * Math.sin(yaw) }, true)
    Object.assign(v.camera, { yaw: yaw + Math.PI / 2, distance: 5.3, lift: 0 })
  }
  let id,
    u,
    tick = 0,
    peak = 0,
    slip = 0
  if (mode === 'film') {
    const update = f.update.bind(f),
      draw = f.draw.bind(f)
    f.update = () => {
      update(0, false)
      if (id === 'wake') f.clock.elapsed = 2 * u
      if (id === 'reverse') f.clock.elapsed = 0.46 + 3.76 * u
      if (id === 'street') f.clock.elapsed = 4.22 + 2.18 * u
      if (id === 'impact') f.clock.elapsed = 3.6 * u
      if (id === 'fall') f.clock.elapsed = 57 + 3 * u
      if (id === 'meteor') f.clock.elapsed = 52 + 5 * u
      if (id === 'roof') f.clock.elapsed = 2 * u
    }
    f.draw = () => {
      draw()
      const rock = e.rock.body.position
      if (id === 'fall')
        shot(41 + 10 * u, -3 + 4 * u, 60 - 20 * u, -63 + 40 * u, rock.x, rock.y - 5, rock.z)
      if (id === 'meteor') shot(41, 17 - 12 * u, 73 - 8 * u, -97, rock.x, rock.y - 9, rock.z)
      if (id === 'meridian') shot(42, 107 - 4 * u, 4 + 1.7 * u, -29 - 4 * u, 99, 5.5, -45)
      if (id === 'panic') shot(42, 1.7 - 1.1 * u, 1.74, -12 - u, 0, 1.39, -21)
      if (id === 'lift') {
        const s = secrets.site.shutter
        const a = u * u * (3 - 2 * u)
        s.position.y = 0.15 + a * 3.53
        s.scale.y = Math.max(0.001, 1 - a)
        shot(48, 111 + 0.3 * u, 2.48, -38.9 - 1.8 * u, 111.42, 2.8 - 0.55 * u, -45.7)
      }
      if (['lab', 'earth', 'anchor', 'badge'].includes(id)) {
        f.lab.spin(
          11 + { lab: 0, earth: 2, badge: 4, anchor: 7.5 }[id] + u * (id === 'anchor' ? 2.5 : 2),
          1,
        )
        const aim = (fov, ...a) => {
          f.lab.room.aim(cam, ...a)
          cam.fov = fov
          cam.updateProjectionMatrix()
        }
        if (id === 'lab') aim(62, -1.08 + u, 1.5 + 0.7 * u, 5 - 2 * u, 0, 1.91, -2.9)
        if (id === 'earth') aim(47, 1.5 - 1.7 * u, 2.63, -0.34 - u * 0.41, 0, 2.25, -2.86)
        if (id === 'badge') aim(43, -0.65 + 0.68 * u, 1.56, -0.39 - 0.26 * u, -0.42 + 0.42 * u, 1.43, -1.33)
        if (id === 'anchor') {
          hero.root.visible = true
          hero.motion.intro(8 + u * 2.5)
          hero.place(physics.feet.clone().set(110.18, -17.966, -50.78), Math.PI - 0.42)
          aim(52, -1.98 + 1.7 * u, 1.67 + 0.78 * u, 2.1 + 2.2 * u, 0, 1.87, -2.13)
        }
      }
      if (id === 'roof') {
        secrets.terrace.visible = true
        hero.root.visible = true
        hero.motion.intro(10 + u * 2)
        hero.place(secrets.terrace.position, Math.PI - 0.12)
        shot(50, -5.73 + 1.35 * u, 20.49 + 0.94 * u, 39.88 + 1.65 * u, -3.68, 20.41 - 0.6 * u, 36.5)
      }
    }
  } else {
    if (mode === 'escort') runStory('family')
    if (mode === 'defense') {
      advance(48)
      clock.discover()
      player(-95, -28.65)
    }
    if (['car', 'crash', 'race'].includes(mode)) {
      if (mode === 'race') advance(41)
      player(0, -19.5)
      if (mode !== 'car') {
        tap('KeyE')
        wait(118)
        if (c.mode !== 'driving') throw Error(c.mode)
        if (mode === 'crash') {
          const target = life.cars[6]
          road(target.x - 13, target.z - 4, Math.PI, 19)
        } else road(0, -36, -Math.PI / 2, 21)
      }
    }
    const sample = secrets.sample.bind(secrets)
    secrets.sample = (r) => {
      sample(r)
      r.focusFilm(0, true)
      if (id === 'side') {
        const pos = review.comet.root.position
        shot(48, pos.x - 5.1 + 1.68 * u, 3.41 - 0.81 * u, pos.z + 5.8, pos.x + 1.8, 1, pos.z - 0.8)
      }
      if (id === 'control') shot(42, -93.34 - u * 0.23, 1.76, -27.3 - u * 3.81, -95, 1.46, -33.4)
      if (id === 'ask') shot(43, 70.83 - 0.55 * u, 1.54, 33.82, 69.72, 1.31, 37.1)
    }
  }
  window.grab = ([name, index, len, first, last]) => {
    id = name
    u = index / len
    if (mode === 'film') {
      f.time = {
        fall: 28 + 1.99 * u,
        impact: 30 + 1.74 * u,
        reverse: 31.76 + 2.17 * u,
        street: 33.6 + 0.34 * u,
        wake: 35.5 + 1.5 * u,
        city: 2.8 + 2.5 * u,
        watch: 18 + 1.45 * u,
        warning: 25.25 + 2.55 * u,
        meridian: 4 + u,
        lift: 5 + u,
        lab: 39.1 + 0.78 * u,
        earth: 39.91 + 0.78 * u,
        badge: 39.2 + 0.65 * u,
        portrait: 11.44 + 1.92 * u,
        anchor: 39.1 + 0.76 * u,
        family: 38 + 1.09 * u,
        panic: 23 + 2 * u,
        vault: 37 + u,
        alert: 16 + 1.5 * u,
        meteor: 28 + 1.9 * u,
        roof: 3 + u,
      }[id]
      render(0)
    } else {
      const start = {
        sprint: 42,
        ask: 957,
        escort: 1079,
        enter: 0,
        drift: 151,
        side: 0,
        speed: 0,
        control: 0,
        launch: 90,
        flight: 180,
        burst: 240,
      }[id]
      while (tick <= start + index) {
        if (mode === 'escort') {
          const info = stepStory()
          if (info) console.log(tick, info.shot, info.t)
        } else {
          if (mode === 'car') {
            if (tick === 7) tap('KeyE')
            c.keys.clear()
            const j = tick - 130
            if (j === 0) road(1.7, -51.5, -Math.PI / 2, 18)
            if (j >= 0) c.keys.add('KeyW')
            if (j >= 27 && j < 95) c.keys.add('KeyD')
            if (j >= 44 && j < 72) c.keys.add('Space')
          }
          if (mode === 'race') c.keys.add('KeyW')
          if (mode === 'defense') {
            if (tick < 39) c.keys.add('KeyW')
            else c.keys.clear()
            if (tick === 90) {
              tap('KeyE')
              if (clock.phase !== 'victory') throw Error('Launch failed ' + physics.feet.toArray())
            }
          }
          advance(1 / 60)
          peak = Math.max(peak, d.impact)
          slip = Math.max(slip, Math.abs(d.slip))
        }
        tick++
      }
      if (id === 'launch') clock.elapsed = 0.15 + 1.84 * u
      if (id === 'flight') clock.elapsed = 2.04 + 2.24 * u
      if (id === 'burst') clock.elapsed = 4.3 + 0.42 * u
      render(0)
      if (id === 'control' && !document.querySelector('#interact').hidden && !window.noted) {
        window.noted = true
        console.log('prompt', index, document.querySelector('#interact').textContent)
      }
      if (first || last)
        console.log(
          id,
          index,
          c.mode,
          physics.feet.toArray().join(','),
          d.speed,
          peak,
          slip,
          game.family.active,
        )
    }
    return r.gl.domElement.toDataURL('image/jpeg', 0.985).split(',')[1]
  }
}
try {
  for (const [mode, group] of Object.entries(shots)) {
    if (process.env.MODES && !process.env.MODES.split(',').includes(mode)) continue
    const p = await browser.newPage({
      viewport: preview ? { width: 960, height: 540 } : { width: 1920, height: 1080 },
    })
    p.on('pageerror', (e) => console.error(e))
    p.on('console', (m) => {
      if (['log', 'error'].includes(m.type())) console.log(m.text())
    })
    await p.goto('http://127.0.0.1:5173')
    await p.waitForSelector('#enter:visible')
    await p.evaluate(() => review.pause(true))
    if (mode === 'film') {
      await p.click('#watchIntro')
      await p.waitForFunction(() => review.film.mix.ready)
    } else {
      await p.click('#enter')
      await p.keyboard.press('Space')
      if (mode === 'escort') await p.evaluate(storyRoutes, { glance: true })
    }
    await p.evaluate(install, mode)
    for (const [a, b, name] of group) {
      if (process.env.SHOTS && !process.env.SHOTS.split(',').includes(name)) continue
      const start = Math.round(a * 60),
        len = Math.round(b * 60) - start
      const frames = preview
        ? [0, Math.floor(len * 0.32), Math.floor(len * 0.67), len - 1]
        : Array.from({ length: len }, (_, i) => i)
      const now = Date.now()
      for (const i of frames) {
        const data = await p.evaluate((args) => grab(args), [name, i, len, i === 0, i === len - 1])
        writeFileSync(dir + '/' + String(i + start).padStart(4, '0') + '.jpg', Buffer.from(data, 'base64'))
      }
      console.log(name, start, len, Date.now() - now)
    }
    await p.close()
  }
} finally {
  await browser.close()
}
