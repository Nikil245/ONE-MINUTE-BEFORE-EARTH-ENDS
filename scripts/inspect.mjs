// Run with the Vite dev server open. The review handle is stripped in production.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.T60_URL || 'http://127.0.0.1:5173/'
const dir = process.env.T60_STILLS
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: true,
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = [],
  warnings = new Set()
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
  if (msg.type() === 'warning') warnings.add(msg.text())
})
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (r) => {
  if (!r.ok() && r.status() >= 400) errors.push(r.url())
})
page.on('requestfailed', (r) => errors.push(r.url() + ': ' + r.failure()?.errorText))
const key = (name) => page.keyboard.press(name)
const wait = (t) => page.waitForTimeout(t)
const snapshot = async (name) => {
  if (!dir) return
  await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 95 })
}
const state = () =>
  page.evaluate(() => {
    const { renderer: r, physics: p, control: c } = window.review
    return {
      mode: c.mode,
      feet: p.feet.toArray(),
      grounded: p.grounded,
      eye: r.camera.position.toArray(),
      yaw: r.camera.rotation.y,
    }
  })
const hold = async (name, delay) => {
  await page.keyboard.down(name)
  await wait(delay)
  await page.keyboard.up(name)
}
const run = async (milliseconds) =>
  page.evaluate(async (ms) => {
    const d = [],
      r = window.review.renderer
    let now = await new Promise(requestAnimationFrame),
      start = now
    while (now - start < ms) {
      const t = await new Promise(requestAnimationFrame)
      d.push(t - now)
      now = t
    }
    const { calls, triangles } = r.gl.info.render
    return {
      fps: +((d.length * 1000) / (now - start)).toFixed(1),
      p95: +d.sort((a, b) => a - b)[Math.floor(d.length * 0.95)].toFixed(1),
      lastCalls: calls,
      lastTriangles: triangles,
    }
  }, milliseconds)
async function pose(eye, target) {
  await page.evaluate(
    ([a, b]) => {
      window.review.control.pose(a, b)
      document.querySelector('#hint').hidden = true
    },
    [eye, target],
  )
  await wait(355)
}
try {
  if (dir) await mkdir(dir, { recursive: true })
  await page.goto(url)
  await page.waitForSelector('#enter:visible')
  console.log(
    'Ready',
    await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      return [
        gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        Math.round(performance.now()) + ' ms',
        performance.getEntriesByType('resource').filter((r) => r.name.match(/jpg|glb/)).length +
          ' images/models',
      ]
    }),
  )
  await wait(300)
  if (process.env.PREVIEW) {
    await page.locator('#enter').click()
    await wait(600)
    await key('Space')
    await key('F3')
    await wait(1000)
    assert.ok(await page.locator('#debug').isHidden())
    assert.ok(await page.locator('#clock').isVisible())
    assert.ok(await page.locator('#title').isHidden())
    assert.ok(await page.evaluate(() => window.review === undefined))
  } else {
    await snapshot('title')
    await page.locator('#settings').click()
    await page.locator('#sound').uncheck()
    await page.locator('input[aria-label="Mouse sensitivity"]').fill('1.2')
    await page.locator('.done').click()
    await page.locator('#audio').click()
    assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('t60.settings')).sound))
    await page.locator('#enter').click()
    await wait(340)
    const opening = await state()
    assert.equal(opening.mode, 'intro')
    assert.ok(opening.eye[1] > 42)
    await snapshot('aerial-city')
    const approach = await run(3350)
    const mid = await state()
    assert.ok(mid.eye[1] < 40 && mid.eye[1] > 13)
    await snapshot('park-descent')
    await page.waitForFunction(() => window.review.control.mode === 'walk', null, { timeout: 6500 })
    await wait(280)
    const spawn = await state()
    console.log('Intro', opening.eye, mid.eye, spawn.eye, approach)
    assert.ok(spawn.grounded && spawn.eye[1] < 2.1)
    await page.evaluate(() => (document.querySelector('#hint').hidden = true))
    await snapshot('central-park')
    for (const preset of ['High', 'Medium', 'Low', 'High']) {
      if (preset !== 'High' || (await page.locator('select').inputValue()) !== 'High') {
        await key('Tab')
        await page.locator('select').selectOption(preset)
        await page.locator('.done').click()
        if (preset === 'High') break
      }
      await wait(450)
      console.log(preset, await run(2500))
    }
    await key('F3')
    await wait(700)
    assert.match(await page.locator('#debug').textContent(), /14 resources loaded/)
    await key('F3')
    await hold('w', 1200)
    let pos = await state()
    assert.ok(pos.feet[2] > 3.5 && pos.feet[2] < 3.87, 'Fountain must stop motion')
    await hold('d', 1280)
    pos = await state()
    assert.ok(pos.feet[0] > 3.5, 'Fountain must allow lateral movement')
    await key('r')
    await wait(285)
    await key('Space')
    await wait(305)
    assert.ok((await state()).feet[1] > 0.77)
    await wait(600)
    assert.ok((await state()).grounded)
    await page.keyboard.down('Shift')
    await hold('s', 1240)
    await page.keyboard.up('Shift')
    pos = await state()
    assert.ok(pos.feet[2] > 11, 'Sprint')
    await key('r')
    await wait(130)
    await hold('a', 720)
    assert.ok((await state()).feet[0] < -1.65)
    await key('r')
    await wait(225)
    await page.mouse.move(550, 515)
    await page.mouse.down()
    await page.mouse.move(686, 496, { steps: 5 })
    await page.mouse.up()
    await wait(235)
    assert.ok(Math.abs((await state()).yaw) > 0.08, 'Mouse rotation')
    await key('F2')
    await hold('e', 460)
    pos = await state()
    assert.equal(pos.mode, 'free')
    assert.ok(pos.eye[1] > 5)
    await hold('q', 250)
    assert.ok((await state()).eye[1] < pos.eye[1] - 1)
    await key('F2')
    await wait(200)
    assert.equal((await state()).mode, 'walk')
    await key('r')
    await wait(205)
    assert.ok(Math.abs((await state()).feet[2] - 6.9) < 0.1)
    const fixed = await page.evaluate(() => {
      const p = window.review.physics
      const travel = (z, n) => {
        for (let i = 0; i < n; i++) p.step({ x: 0, z, y: 0 }, false)
      }
      p.reset()
      travel(4.8, 90)
      const after90 = p.feet.z
      p.reset()
      travel(-4.8, 100)
      const wall = p.feet.z
      const near = p.boom({ x: 0, y: 0.68, z: 5 }, { x: 0, y: 0, z: -1 })
      const clear = p.boom({ x: 0, y: 1.58, z: 5 }, { x: 0, y: 0, z: 1 })
      p.reset()
      return { after90, wall, near, clear }
    })
    console.log('Fixed steps and boom', fixed)
    assert.ok(
      Math.abs(fixed.after90 - 14.1) < 0.15 &&
        Math.abs(fixed.wall - 3.69) < 0.14 &&
        fixed.near < 2 &&
        fixed.clear > 3.7,
    )
    for (const [name, eye, target] of [
      ['street-level', [4.62, 1.47, -17.99], [-0.19, 1.01, -22.18]],
      ['downtown', [0.35, 2.11, -45.8], [0, 8.4, -104]],
      ['waterfront-bridge', [89, 3.8, -142.1], [-14, 14, -230]],
      ['research-facility', [96.92, 3.47, -22.8], [105, 5.14, -49]],
      ['military', [-96, 10.59, -17], [-104, 5, -51]],
      ['residential', [102, 2.29, 77], [110, 3, 91]],
      ['golden-hour-skyline', [-85, 19.4, -216], [4, 15, -83]],
    ]) {
      await pose(eye, target)
      await snapshot(name)
      if (name === 'waterfront-bridge' || name === 'downtown') console.log(name, await run(2100))
    }
    // The default title action is New Story until a Story save exists.
    // Check that path, then exercise both fly-in skips through Continue.
    await page.reload()
    await page.locator('#newStory').waitFor()
    await key('Enter')
    await page.locator('#film').waitFor()
    assert.ok(await page.locator('#clock').isHidden())
    await key('Space')
    await page.locator('#chapterCard').waitFor()
    assert.equal(await page.evaluate(() => window.review.game.clock.remaining), 60)
    for (const skip of ['Enter', 'Space']) {
      await page.reload()
      await page.locator('#enter').waitFor()
      assert.equal(await page.locator('input[aria-label="Mouse sensitivity"]').inputValue(), '1.2')
      await key('Enter')
      await wait(245)
      assert.equal((await state()).mode, 'intro')
      await key(skip)
      await wait(245)
      assert.equal((await state()).mode, 'walk')
    }
  }
  assert.deepEqual(errors, [])
  console.log('Passed')
} finally {
  console.log('Warnings', Array.from(warnings), 'Errors', errors)
  await browser.close()
}
