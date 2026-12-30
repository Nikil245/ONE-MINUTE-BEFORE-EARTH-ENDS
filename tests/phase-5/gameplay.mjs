import { chromium } from 'playwright-core'
import { startRoute } from './routes.mjs'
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
  await page.evaluate(startRoute)
  const capture = async (name) => {
    if (process.env.STILLS)
      await page.screenshot({ path: 'docs/screenshots/phase-5/' + name + '.jpg', quality: 92 })
  }
  const ids =
    process.argv.length > 2 ? process.argv.slice(2) : ['humanity', 'bunker', 'scientist', 'break-loop', 'car']
  for (const id of ids) {
    let completed = false
    await page.evaluate((id) => run(id), id)
    for (let i = 0; i < 30; i++) {
      const state = await page.evaluate(() => next())
      console.log(state.shot || id, state.phase, state.elapsed.toFixed(2), state.launch.toFixed(2))
      if (state.shot) await capture(state.shot)
      else {
        assert.equal(state.id, id === 'car' ? 'break-loop' : id)
        assert.ok(state.finished && state.launch < 60)
        completed = true
        await capture(id)
        if (id === 'break-loop' && ids.includes('bunker') && ids.includes('humanity')) {
          await page.keyboard.press('j')
          assert.equal(await page.locator('#percentFound').innerText(), '100%')
          await capture('journal')
          await page.keyboard.press('j')
          await page.waitForFunction(() => !review.game.clock.paused)
        }
        await page.keyboard.press('Enter')
        await page.evaluate(() => review.render(0))
        break
      }
    }
    assert.ok(completed)
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('t60.progress.v1')))
  await page.reload()
  await page.waitForSelector('#enter:visible')
  const after = await page.evaluate(() => [...review.game.clock.endings])
  assert.deepEqual(after.sort(), saved.endings.sort())
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
