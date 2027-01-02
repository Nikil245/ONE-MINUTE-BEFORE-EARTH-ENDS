import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { route } from '../../scripts/loop-route.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text())
    if (m.type() === 'log') console.log(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('requestfailed', (r) => errors.push(r.url()))
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.locator('#enter').click()
  await page.evaluate(() => {
    review.render(7.95)
  })
  assert.equal(await page.evaluate(() => review.game.clock.phase), 'intro')
  assert.equal(await page.locator('#loop').isVisible(), false)
  await page.keyboard.press('Space')
  await page.evaluate(route.toString().replace('function route()', 'window.route=function()'))
  await page.evaluate(async () => {
    const {
      game: { clock: l },
      physics: p,
      control: c,
      hero: h,
      renderer: r,
      comet,
      vehicle: v,
      render,
      advance,
      audio,
      k,
      effects,
    } = review
    const check = (name, ok) => {
      if (!ok) throw Error(name + ' at ' + l.phase + ' ' + l.elapsed + ' ' + p.feet.toArray())
      console.log('PASS ' + name)
    }
    const key = (code) => {
      dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
      dispatchEvent(new KeyboardEvent('keyup', { code }))
    }
    const until = async (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const start = () => {
      c.reset()
      p.reset(p.feet.clone().set(0, 0.171, -19.5))
      advance(0.1)
      key('KeyE')
    }
    const round = () => [
      p.world.bodies.len(),
      p.world.colliders.len(),
      r.gl.info.memory.geometries,
      r.gl.info.memory.textures,
      r.gl.info.programs.length,
    ]
    const graph = audio.warnings
    render(0)
    check(
      'skip starts exactly 01:00',
      l.remaining === 60 && document.querySelector('#clock strong').textContent === '01:00',
    )
    for (const hz of [30, 60, 144]) {
      const clock = new l.constructor()
      let seconds = 0,
        hits = 0
      clock.change = (phase) => {
        if (phase === 'impact') hits++
      }
      const play = (dt) => {
        seconds += dt
      }
      clock.begin()
      for (let i = 0; i < 60 * hz - 1; i++) clock.advance(1 / hz, play)
      check('no early impact ' + hz, clock.phase === 'playing' && Math.abs(clock.remaining - 1 / hz) < 1e-8)
      clock.advance(1 / hz, play)
      check('exact impact ' + hz, hits === 1 && clock.phase === 'impact' && Math.abs(seconds - 60) < 1e-8)
    }
    dispatchEvent(new Event('blur'))
    advance(30)
    check('blur pause', l.state === 'paused' && l.remaining === 60)
    dispatchEvent(new Event('focus'))
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    advance(3)
    check('hidden tab pause', l.paused && l.remaining === 60)
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    key('Tab')
    advance(7)
    check('settings pause', l.paused && l.remaining === 60)
    document.querySelector('dialog').close()
    await until(80)
    render(0.25)
    check('resume', l.remaining === 59.75)
    p.reset(p.feet.clone().set(-95, 0.17, -31.5))
    advance(0.15)
    key('KeyE')
    render(0)
    check(
      'launch denied without code',
      l.phase === 'playing' &&
        !l.authorized &&
        document.querySelector('#discovery').textContent.includes('Meridian'),
    )
    key('KeyR')
    const run = route()
    const sprint = () => {
      for (let i = 0; i < 2000 && !run.done; i++) {
        run.step()
        advance(1 / 60)
      }
      render(0)
      console.log('Route ' + l.phase + ' ' + l.elapsed + ' launch ' + l.launchTime)
    }
    run.to(1)
    sprint()
    check('Meridian acquired on foot', l.authorized && !document.querySelector('#discovery').hidden)
    const towers = k.towers,
      slot = towers[0].parts.find((a) => a.glass),
      m = comet.root.matrix.clone()
    const glass = () => {
      slot.mesh.getMatrixAt(slot.index, m)
      return Array.from(m.elements)
    }
    const intact = glass().join()
    render(l.remaining - 10)
    check(
      'final warning',
      document.querySelector('#clock').dataset.alert === 'red' && effects.rock.body.visible,
    )
    render(10)
    check('walk impact', l.phase === 'impact' && l.impacts === 1 && c.cinematic)
    render(1.8)
    const broken = glass().join()
    check(
      'shattered windows and collapse',
      intact !== broken && towers.length === 6 && effects.damage.debris.count > 50,
    )
    key('KeyR')
    key('KeyE')
    advance(1.8)
    key('Space')
    check('first rewind cannot be skipped', l.phase === 'rewinding')
    render(2.25)
    check('same damage in reverse', broken === glass().join() && Math.abs(l.damage - 1.8) < 1e-6)
    render(2.4)
    check('windows restored and rock retreats', glass().join() === intact && effects.rock.body.visible)
    render(1.75)
    check(
      'wake at fountain with code',
      l.phase === 'respawning' && l.authorized && l.number === 2 && p.feet.z === 6.9,
    )
    render(0.6)
    const head = h.root.getObjectByName('Head')
    const q = head.quaternion.clone()
    for (let i = 0; i < 10; i++) render(0)
    check('no pose drift', q.angleTo(head.quaternion) < 0.001)
    render(1.4)
    check(
      'new minute and daylight',
      l.remaining > 59.999999 && r.sun.intensity === 5.26 && !effects.rock.body.visible && !c.cinematic,
    )
    run.to(-1)
    sprint()
    check('persistent code launches on retry', l.phase === 'victory' && l.launchTime < 30)
    render(1.3)
    render(2.2)
    render(1)
    render(3.5)
    render(80)
    check(
      'ending and cancellation',
      l.finished && l.impacts === 1 && l.endings.has('humanity') && !document.querySelector('#ending').hidden,
    )
    document.querySelector('#replay').click()
    render(0)
    check(
      'clean replay keeps ending',
      l.number === 1 && !l.authorized && l.endings.size === 1 && l.remaining === 60,
    )
    run.to(1)
    sprint()
    run.cross()
    sprint()
    check('single loop win', l.phase === 'victory' && l.launchTime < 60 && l.impacts === 0)
    render(l.duration)
    key('Enter')
    const stopped = () =>
      p.capsule.isEnabled() &&
      p.grounded &&
      Math.abs(p.feet.z - 6.9) < 0.001 &&
      h.root.visible &&
      h.root.getObjectByName('Pack').scale.x === 1 &&
      h.motion.state === 'IDLE' &&
      !c.interactions.busy &&
      !v.drive.speed &&
      !v.drive.steer &&
      !v.drive.lights &&
      comet.doors.every((d) => d.rotation.y === 0) &&
      comet.wheels.every((d) => d.rotation.z === 0) &&
      Math.abs(comet.root.position.z + 21.62) < 0.001 &&
      v.drive.body.linvel().x === 0 &&
      v.drive.body.angvel().y === 0 &&
      c.mode === 'walk' &&
      r.camera.fov === 56
    let baseline
    for (const mode of [
      'entering',
      'driving',
      'exiting',
      'jumping',
      'running',
      'driving',
      'entering',
      'exiting',
      'driving',
      'jumping',
    ]) {
      if (['entering', 'driving', 'exiting'].includes(mode)) {
        advance(l.remaining - (mode === 'entering' ? 0.52 : 2.62))
        start()
        if (mode !== 'entering') {
          advance(1.95)
          if (mode === 'exiting') key('KeyE')
          else {
            key('KeyF')
            c.keys.add('KeyW')
            c.keys.add('KeyA')
            c.keys.add('KeyH')
          }
        }
      } else {
        advance(l.remaining - 0.48)
        if (mode === 'jumping') key('Space')
        else {
          c.keys.add('ShiftLeft')
          c.keys.add('KeyS')
        }
      }
      render(l.remaining)
      check(
        'interruption ' + mode,
        l.phase === 'impact' &&
          (mode === 'jumping' ? !p.grounded : mode === 'running' ? p.speed > 5 : c.mode === mode),
      )
      render(1.6)
      render(2)
      if (l.number > 1) key('Space')
      else render(6.4)
      check('respawn after rewind', l.phase === 'respawning')
      render(2)
      check('restoration ' + mode, stopped() && l.phase === 'playing' && l.impacts === l.number - 1)
      if (l.number === 4) baseline = round()
      if (l.number > 4)
        check('stable resources ' + l.number, round().join() === baseline.join() && graph === audio.warnings)
    }
    console.log('Post-warmup ' + baseline + ' final ' + round())
    await until(250)
    check(
      'all alarm and motor gains silent',
      graph.buses.every((b) => b.gain.value < 0.001) && audio.motor.engine.gain.value < 0.001,
    )
    check('saved ending', JSON.parse(localStorage.getItem('t60.progress.v1')).endings.includes('humanity'))
    l.discover()
    render(30)
    check('amber at 30 seconds', document.querySelector('#clock').dataset.alert === 'gold')
    render(20)
    await until(120)
    check('warning buses active', graph.buses[0].gain.value > 0.001 && graph.buses[2].gain.value > 0.001)
    key('Tab')
    document.querySelector('#reduceFlash').click()
    document.querySelector('#reduceShake').click()
    document.querySelector('#sound').click()
    document.querySelector('dialog').close()
    await until(150)
    check('muted audio context', audio.audio.state === 'suspended')
    const remaining = l.remaining
    key('KeyR')
    check('R preserves time and clues', l.remaining === remaining && l.authorized)
    render(9.999)
    check('last millisecond still playable', l.remaining > 0 && l.launch())
    render(5.2)
    check('intercept flash reduced', Number(document.querySelector('#flash').style.opacity) < 0.15)
    render(l.duration - l.elapsed)
    check('late win still cancels impact', l.finished && l.impacts === 10)
  })
  await page.reload()
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  await page.evaluate(() => {
    const {
      game: { clock: l },
      render,
      effects,
      renderer: r,
    } = review
    if (!l.authorized || l.number !== 11 || !l.endings.has('humanity'))
      throw Error('Save did not survive reload')
    console.log('PASS loop, knowledge and ending survive reload')
    if (!effects.prefs.reduceShake || !effects.prefs.reduceFlash || effects.prefs.sound)
      throw Error('Settings persistence')
    console.log('PASS accessibility and audio settings persist')
    const counts = []
    for (const preset of ['Low', 'Medium', 'High']) {
      const select = document.querySelector('select')
      select.value = preset
      select.dispatchEvent(new Event('change'))
      render(59 - l.elapsed)
      if (r.preset !== preset) throw Error('Graphics setting')
      counts.push(effects.ash.count)
    }
    if (!(counts[2] > counts[1] && counts[1] > counts[0])) throw Error('Preset scaling')
    console.log('PASS debris scaling across presets ' + counts.join('/'))
    const q = r.camera.quaternion.clone()
    effects.sample(l)
    if (q.angleTo(r.camera.quaternion) > 0.0001) throw Error('Camera shake on reduced setting')
    effects.restoreCamera()
    console.log('PASS reduced camera shake')
    render(l.remaining)
    if (l.launch() || l.phase !== 'impact') throw Error('Launch after deadline')
    console.log('PASS launch rejected at zero')
    if (Number(document.querySelector('#flash').style.opacity) > 0.16) throw Error('Impact flash reduction')
    console.log('PASS reduced impact flash')
  })
  assert.deepEqual(errors, [])
  console.log('No warnings or errors')
} finally {
  await browser.close()
}
