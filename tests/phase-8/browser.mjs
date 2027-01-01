import { storyRoutes } from './routes.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
export async function session(
  test,
  { live = false, prior = false, viewport = { width: 1280, height: 720 } } = {},
) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
  })
  try {
    const page = await browser.newPage({ viewport })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
      if (m.type() === 'log') console.log(m.text())
    })
    await page.goto('http://127.0.0.1:5173/')
    await page.waitForSelector('#enter:visible')
    if (!live || prior) await page.evaluate(() => review.pause(true))
    await page.click('#enter')
    await page.keyboard.press('Space')
    await page.evaluate(() => Promise.all([review.audio.narration.ready, review.audio.voices.ready]))
    if (prior) {
      await page.evaluate(storyRoutes)
      for (const id of ['second', 'family']) {
        await page.evaluate(async (id) => {
          window.runStory(id)
          let state
          do state = await window.nextStory()
          while (state.shot !== 'done')
          if (state.ending !== id) throw Error('Prerequisite failed')
        }, id)
        await page.waitForFunction(() => !document.pointerLockElement)
        await page.click('#replay')
        await page.evaluate(() => {
          review.render(0)
          if (review.game.clock.phase !== 'playing') throw Error('Replay failed')
        })
      }
      if (live) await page.evaluate(() => review.pause(false))
    }
    await test(page)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
