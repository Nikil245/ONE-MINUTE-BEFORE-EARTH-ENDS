// Exercise the real settings handler at device pixel ratio two.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 }, deviceScaleFactor: 2 })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  const reports = await page.evaluate(() => {
    const { renderer: r, render, life } = review
    const menu = document.querySelector('select')
    const states = []
    const previous = JSON.parse(localStorage.getItem('t60.settings'))
    for (let i = 0; i < 5; i++)
      for (const preset of ['Low', 'Medium', 'High']) {
        menu.value = preset
        menu.dispatchEvent(new Event('change'))
        render(1 / 60)
        const cfg = JSON.parse(localStorage.getItem('t60.settings'))
        if (JSON.stringify(cfg) !== JSON.stringify({ ...previous, preset }))
          throw Error('Settings mismatch')
        const { width, height } = r.gl.domElement
        if (r.composer.readBuffer.width !== width || r.composer.readBuffer.height !== height)
          throw Error('Wrong target dimensions')
        states.push([
          preset,
          width,
          height,
          r.sun.shadow.map.width,
          r.bloom.enabled,
          r.aa.enabled,
          life.count,
          life.carCount,
          ...Object.values(r.gl.info.memory),
          r.gl.info.programs.length,
        ])
      }
    return states
  })
  console.log(reports.slice(-3))
  assert.deepEqual(
    reports.slice(-3).map((a) => a.slice(0, 8)),
    [
      ['Low', 780, 468, 1024, false, true, 25, 12],
      ['Medium', 1000, 600, 2048, true, true, 32, 15],
      ['High', 1500, 900, 4096, true, true, 40, 18],
    ],
  )
  assert.deepEqual(reports.slice(-3), reports.slice(-6, -3))
} finally {
  await browser.close()
}
