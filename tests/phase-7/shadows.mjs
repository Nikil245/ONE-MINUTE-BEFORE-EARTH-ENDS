// Count real atlas renders while the eye oscillates across old and new
// cell boundaries. Driver movement still needs fresh shadows on long trips.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  const counts = await page.evaluate(() => {
    const { renderer: r, hero, render } = review
    render(0)
    const draw = (x) => {
      r.camera.position.set(x, 2, 0)
      r.draw(hero)
    }
    draw(0)
    // The player depth pass calls the global shadow renderer with an empty
    // light list. Count the actual directional light updates instead.
    const shadows = r.sun.shadow
    const original = shadows.updateMatrices
    let count = 0
    shadows.updateMatrices = function (...args) {
      count++
      return original.apply(this, args)
    }
    const oscillate = (x) => {
      for (let i = 0; i < 20; i++) draw(x + (i % 2 ? 0.15 : -0.15))
    }
    try {
      oscillate(8.5)
      oscillate(11)
      const atRest = count
      draw(14.1)
      oscillate(11)
      const afterCrossing = count
      draw(7.9)
      return { atRest, afterCrossing, afterReturn: count }
    } finally {
      shadows.updateMatrices = original
    }
  })
  console.log(counts)
  assert.deepEqual(counts, { atRest: 0, afterCrossing: 1, afterReturn: 2 })
} finally {
  await browser.close()
}
