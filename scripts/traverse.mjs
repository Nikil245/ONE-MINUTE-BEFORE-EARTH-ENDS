// Repeat a high-altitude orbit to exercise shadow updates, reflections and detail culling.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  await page.keyboard.press('F2')
  const samples = await page.evaluate(async () => {
    const { renderer, control } = window.review
    const laps = []
    for (let lap = 0; lap < 3; lap++) {
      const intervals = []
      let time = await new Promise(requestAnimationFrame)
      const start = time
      while (time - start < 20000) {
        const t = Math.PI * (time - start) / 10000
        const from = [171 * Math.sin(t), 37 + Math.cos(t * 2) * 25, 171 * Math.cos(t)]
        control.pose(from, [0, 5, 0])
        const next = await new Promise(requestAnimationFrame)
        intervals.push(next - time)
        time = next
      }
      const info = renderer.gl.info
      laps.push({
        lap: lap + 1,
        fps: +(intervals.length * 1000 / (time - start)).toFixed(1),
        p95: +intervals.sort((a,b)=>a-b)[Math.floor(.95*intervals.length)].toFixed(1),
        ...info.memory,
        programs: info.programs.length,
      })
    }
    return laps
  })
  console.table(samples)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
