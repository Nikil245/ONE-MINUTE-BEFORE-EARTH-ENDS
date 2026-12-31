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
  await page.keyboard.press('Space')
  console.log(
    await page.evaluate(() => {
      const { physics, control, vehicle, tyres, advance, render, game } = review
      physics.reset(physics.feet.clone().set(0, 0.171, -19.5))
      for (let i = 0; i < 8; i++) control.update(1 / 60, 0)
      control.interactions.trigger()
      render(1.963)
      if (control.mode !== 'driving' || Math.abs(vehicle.remainder - 0.013) > 0.00001)
        throw Error('entry phase')
      control.keys.add('KeyW')
      for (let i = 0; i < 93; i++) advance(1 / 60)
      control.keys.clear()
      control.keys.add('Space')
      for (let i = 0; i < 24; i++) advance(1 / 60)
      render(0)
      const n = tyres.marks.count,
        smoke = tyres.smoke.mesh.geometry.instanceCount
      if (n < 10 || !smoke) throw Error('no smoke or tyre marks')
      control.keys.clear()
      render(6)
      if (tyres.marks.count || tyres.smoke.mesh.visible) throw Error('marks should have faded')
      advance(59.999 - game.clock.elapsed)
      if (game.clock.phase !== 'playing') throw Error('early impact')
      render(0.002)
      if (game.clock.phase !== 'impact') throw Error('late impact')
      return { n, smoke }
    }),
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
