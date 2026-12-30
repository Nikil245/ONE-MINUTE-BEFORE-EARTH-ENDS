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
  await page.addInitScript(() => {
    // Apply one exceptional timestamp only to the real frame callback.
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) =>
      request((now) => {
        if (window.stall && cb.name === 'frame') {
          window.stall = false
          const l = review.game.clock
          const before = l.elapsed
          cb(now + 75000)
          window.delta = l.elapsed - before
          review.pause(true)
        } else cb(now)
      })
  })
  const ready = async () => {
    await page.waitForSelector('#enter:visible')
    await page.evaluate(() => review.pause(true))
  }
  const play = async () => {
    await page.click('#enter')
    await page.keyboard.press('Space')
    await page.evaluate(() => review.render(0))
  }
  const capture = async (name) => {
    if (process.env.STILLS)
      await page.screenshot({ path: 'docs/screenshots/phase-5/' + name + '.jpg', quality: 92 })
  }
  await page.goto('http://127.0.0.1:5173/')
  await ready()
  await page.click('#openJournal')
  assert.equal(await page.locator('#shelf .unknown').count(), 4)
  assert.doesNotMatch(await page.locator('#journal').innerText(), /Vale|Scientist|Chronos|Beneath|7304|4917/i)
  await capture('unexplored')
  await page.click('#back')
  await page.waitForFunction(() => !review.game.clock.paused)
  await play()
  await page.evaluate(() => {
    window.stall = true
    review.pause(false)
  })
  await page.waitForFunction(() => window.delta !== undefined)
  assert.equal(await page.evaluate(() => window.delta), 0.25)
  console.log('PASS clean journal and 75 second live frame spike')
  await page.evaluate(() =>
    localStorage.setItem(
      't60.progress.v1',
      JSON.stringify({ number: 7, clues: ['4917'], endings: ['humanity'] }),
    ),
  )
  await page.reload()
  await ready()
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('t60.progress.v1'))), {
    version: 2,
    total: 7,
    number: 7,
    clues: ['4917'],
    endings: ['humanity'],
  })
  await play()
  await page.keyboard.press('j')
  await page.waitForFunction(() => review.audio.audio.state === 'suspended')
  await page.keyboard.press('r')
  assert.equal(
    await page.evaluate(() => {
      review.advance(20)
      return review.game.clock.elapsed
    }),
    0,
  )
  await page.getByText('Downtown notice', { exact: true }).click()
  await page.waitForFunction(() => !review.game.clock.paused)
  await page.evaluate(() => review.render(0))
  assert.match(await page.locator('#objective').textContent(), /Downtown/)
  console.log('PASS legacy migration, journal pauses clock and sound, pin a lead')
  const report = await page.evaluate(() => {
    const {
      control: c,
      game,
      game: { clock: l },
      physics: p,
      secrets: s,
      render,
      advance,
    } = review
    const checks = []
    const check = (name, ok) => {
      if (!ok) throw Error(name + ' at ' + p.feet.toArray() + ', t=' + l.elapsed)
      checks.push(name)
    }
    const key = (code) => {
      dispatchEvent(new KeyboardEvent('keydown', { code }))
      dispatchEvent(new KeyboardEvent('keyup', { code }))
    }
    const place = (x, z) => {
      p.reset(p.feet.clone().set(x, 0.192, z))
      render(0.15)
    }
    const use = () => {
      key('KeyE')
      render(0.02)
    }
    const clear = (x, z, x2, z2) =>
      p.clearPath(p.feet.clone().set(x, 1.5, z), p.feet.clone().set(x2, 1.5, z2))
    place(75.8, -139.85)
    use()
    check('no shelter without code', !l.shelter() && !Number.isFinite(s.unlocked))
    check('vault wall blocks sight', !clear(78, -140, 78, -144))
    place(105.6, -34.5)
    use()
    check('locked without badge', !clear(104, -34, 104, -39) && !l.identify())
    place(35.45, -83.35)
    use()
    place(99, 73.48)
    use()
    check('both leads discovered', l.clues.has('vale-id') && l.clues.has('7304'))
    place(75.8, -139.85)
    use()
    render(0.41)
    key('KeyR')
    check('R interrupts opening doors', !Number.isFinite(s.unlocked))
    place(105.6, -34.5)
    use()
    render(0.77)
    check('arm and collider open', s.site.arm.rotation.z > 1.4 && clear(104, -34, 104, -39))
    place(107.68, -42.17)
    use()
    render(0.34)
    check('shutter in motion', s.site.shutter.scale.y < 1 && s.site.shutter.scale.y > 0.1)
    advance(l.remaining + 0.3)
    check('impact interrupts shutter', l.phase === 'impact' && !p.sublevel)
    advance(12)
    render(0.01)
    check('rewind resets doors', !clear(104, -34, 104, -39) && s.site.shutter.scale.y === 1)
    function enter() {
      place(105.6, -34.5)
      use()
      advance(0.8)
      place(107.68, -42.17)
      use()
      advance(0.92)
      use()
    }
    enter()
    check('interactive lab below street', p.sublevel && p.feet.y < -17 && s.research.room.visible)
    key('KeyE')
    check('premature shutdown rejected', !l.shutdown() && !l.final)
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    advance(1.4)
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
    check('console collider stops player', p.feet.z > -52 && p.feet.z < -50)
    key('KeyR')
    check('R restores daylight and gate', !p.sublevel && p.feet.z === 6.9 && !clear(104, -34, 104, -39))
    for (let i = 0; i < 20; i++) {
      enter()
      if (!p.sublevel) throw Error('failed B1 cycle ' + i)
      key('KeyR')
      if (p.sublevel || clear(104, -34, 104, -39)) throw Error('failed reset ' + i)
      if (l.remaining < 5) advance(l.remaining + 12)
    }
    check('20 lab and reset cycles', !c.interactions.busy && p.world.bodies.len() === 2)
    enter()
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    advance(0.7)
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
    use()
    check(
      'mid-cinematic save',
      JSON.parse(localStorage.getItem('t60.progress.v1')).endings.includes('scientist'),
    )
    return { checks, number: game.clock.number }
  })
  console.log('PASS', report)
  await page.reload()
  await ready()
  await play()
  await page.evaluate(() => {
    const {
      physics: p,
      game: { clock: l },
      render,
      advance,
    } = review
    if (!l.canShutdown || l.number < 8) throw Error('reload lost discoveries')
    const use = (x, z) => {
      if (x !== undefined) p.reset(p.feet.clone().set(x, 0.192, z))
      render(0.15)
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }))
      dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }))
    }
    use(105.6, -34.5)
    advance(0.8)
    use(107.68, -42.17)
    advance(0.92)
    use()
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    advance(0.7)
    use()
    if (!l.final || p.sublevel || l.shelter()) throw Error('shutdown not exclusive')
    render(100)
    if (!l.failed || l.endings.has('break-loop') || !l.finished || document.pointerLockElement)
      throw Error('expected failed timeline')
  })
  await capture('lost')
  await page.keyboard.press('Enter')
  await page.evaluate(() => review.render(0.02))
  await page.waitForTimeout(250)
  assert.ok(
    await page.evaluate(() => {
      const {
        game: { clock: l },
        audio,
      } = review
      return (
        l.phase === 'playing' &&
        !l.final &&
        l.canShutdown &&
        audio.warnings.buses.every((b) => b.gain.value < 0.001)
      )
    }),
  )
  console.log('PASS reload, terminal failure, replay and audio cleanup')
  await page.keyboard.press('j')
  await page.click('#fresh')
  await page.click('#cancelErase')
  assert.equal(await page.locator('#percentFound').innerText(), '50%')
  await page.click('#fresh')
  await page.click('#confirmErase')
  await page.waitForFunction(() => !review.game.clock.paused)
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('t60.progress.v1'))), {
    version: 2,
    total: 1,
    number: 1,
    clues: [],
    endings: [],
  })
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F3' }))
  })
  assert.ok(await page.locator('#debug').isHidden())
  assert.deepEqual(errors, [])
  console.log('PASS confirmation, fresh adventure and listener teardown')
} finally {
  await browser.close()
}
