// Key art candidates. Same live scene and pose as the warning shot, new camera.
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('.phase12', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto('http://127.0.0.1:5173')
  await page.waitForSelector('#watchIntro:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#watchIntro')
  await page.waitForFunction(() => review.film.mix.ready)
  await page.evaluate(() => {
    const { film, renderer } = review
    const draw = film.draw.bind(film)
    film.draw = () => {
      draw()
      const [x, h, z, fov, pan, tilt] = window.aim
      const c = renderer.camera
      c.position.set(x, h, z)
      c.lookAt(x - pan, h + tilt, z - 1)
      c.fov = fov
      c.updateProjectionMatrix()
      renderer.focusFilm(0, true)
    }
  })
  const candidates = [
    [-0.37, 1.16, -15.51, 47, 0.28, 0.178],
    [-0.14, 1.14, -15.77, 45, 0.29, 0.176],
    [-0.41, 1.14, -15.96, 47, 0.23, 0.196],
    [0.36, 1.2, -15.91, 46, 0.339, 0.18],
    [-0.39, 1.63, -16.23, 41, 0.21, 0.212],
    [-0.2, 1.45, -16.37, 44, 0.24, 0.185],
    [-0.42, 1.4, -16.15, 42, 0.26, 0.175],
    [-0.11, 1.28, -15.59, 38, 0.2, 0.223],
  ]
  for (const [i, aim] of candidates.entries()) {
    const data = await page.evaluate(
      ([v, t]) => {
        window.aim = v
        review.film.time = t
        review.render(0)
        return review.renderer.gl.domElement.toDataURL('image/jpeg', 0.99).split(',')[1]
      },
      [aim, 29.02 + (i % 4) * 0.11],
    )
    writeFileSync('.phase12/key' + i + '.jpg', Buffer.from(data, 'base64'))
  }
} finally {
  await browser.close()
}
