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
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  const shot = async (name) => {
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/' + name + '.jpg', quality: 94 })
  }
  const step = (dt) => page.evaluate((dt) => review.render(dt), dt)
  await step(1.5)
  assert.equal(await page.locator('#mapKnown circle').count(), 0)
  assert.equal(await page.locator('#mapCar').getAttribute('visibility'), 'visible')
  await shot('greeting')
  await page.keyboard.press('KeyM')
  await step(0.1)
  assert.equal(await page.locator('#radar').getAttribute('aria-pressed'), 'true')
  await shot('overview')
  await page.keyboard.press('Tab')
  await shot('settings')
  await page.click('#minimap')
  await page.click('button.done')
  await page.waitForTimeout(60)
  await step(0.1)
  assert.ok(await page.locator('#radar').isHidden())
  await page.keyboard.press('Tab')
  await page.click('#minimap')
  await page.click('button.done')
  await page.waitForTimeout(60)
  await page.keyboard.press('KeyJ')
  await page.getByText('Downtown notice', { exact: true }).click()
  await page.waitForTimeout(60)
  await step(0.1)
  assert.match(await page.locator('#mapTarget').getAttribute('transform'), /35.450 -85.110/)
  console.log(
    await page.evaluate(() => {
      const { game, render, control, physics, vehicle, k } = review
      game.clock.discover('7304')
      render(0.1)
      if (document.querySelectorAll('#mapKnown circle').length !== 1) throw Error('discovery')
      physics.reset(physics.feet.clone().set(0, 0.171, -19.5))
      for (let i = 0; i < 8; i++) control.update(1 / 60, 0)
      control.interactions.trigger()
      render(2.1)
      if (
        control.mode !== 'driving' ||
        document.querySelector('#mapCar').getAttribute('visibility') !== 'hidden'
      )
        throw Error('driving')
      const origin = document.querySelector('#mapPlayer').getAttribute('transform')
      if (!origin.includes(vehicle.car.root.position.z.toFixed(3))) throw Error('car coordinate')
      return { origin, buildings: k.footprints.length }
    }),
  )
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('j')
    await page.click('#back')
    await page.keyboard.press('Tab')
    await page.click('.done', { timeout: 2500 })
    await page.waitForTimeout(80)
    assert.ok(await page.locator('dialog').isHidden())
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
