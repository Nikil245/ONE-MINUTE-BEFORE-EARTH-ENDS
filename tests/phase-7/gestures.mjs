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
  console.log(
    await page.evaluate(() => {
      const { life, crowd, render } = review
      const check = (ok, msg) => {
        if (!ok) throw Error(msg)
      }
      const w = life.people
      const capture = () => {
        render(6)
        const d = w[0].p.distanceTo(w[7].p)
        check(d < 2.5 && w[7].track.speed < 0.01, 'conversation')
        const phones = crowd.gestures.phones
        const n = phones.count
        check(n > 0, 'checking phone')
        render(19)
        check(phones.count > 0, 'recording')
        const snapshot = JSON.stringify([...phones.instanceMatrix.array.slice(0, phones.count * 16)])
        render(10)
        check(w[5].guide > 0.5 && w[5].p.distanceTo(w[4].p) < 3, 'helping')
        render(9)
        check(
          w.filter((a) => a.park && Math.max(Math.abs(a.p.x), Math.abs(a.p.z)) > 16).length >= 8,
          'park exits',
        )
        return [n, d, snapshot]
      }
      const first = capture()
      render(28)
      const second = capture()
      check(first[2] === second[2], 'phone and hand restoration')
      return { phones: first[0], conversationDistance: first[1] }
    }),
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
