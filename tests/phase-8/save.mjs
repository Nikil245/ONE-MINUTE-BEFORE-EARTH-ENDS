import assert from 'node:assert/strict'
import { session } from './browser.mjs'
import { storyRoutes } from './routes.mjs'
await session(async (page) => {
  async function reload() {
    await page.reload()
    await page.waitForSelector('#enter:visible')
    await page.evaluate(() => review.pause(true))
    await page.click('#enter')
    await page.keyboard.press('Space')
    await page.evaluate(() => review.render(0.1))
  }
  await page.evaluate(storyRoutes)
  const saved = await page.evaluate(async () => {
    window.runStory('second')
    while ((await window.nextStory()).shot !== 'reading') {}
    return JSON.parse(localStorage.getItem('t60.progress.v1'))
  })
  assert.equal(saved.trackLoop, 2)
  await reload()
  assert.deepEqual(
    await page.evaluate(() => [
      review.game.clock.hasBaseline,
      review.game.story.memories.has('path'),
      review.game.clock.clues.has('vale-id'),
    ]),
    [false, true, true],
  )
  await page.evaluate(() => review.render(72))
  await reload()
  assert.equal(await page.evaluate(() => review.game.clock.hasBaseline), true)
  // Display fixture for the completed collection. Route tests earn each unlock separately.
  const count = await page.evaluate(async () => {
    const { endings } = await import('/src/loop/Endings.ts')
    const key = 't60.progress.v1'
    const data = JSON.parse(localStorage.getItem(key))
    data.endings = [...Object.keys(endings), 'unknown']
    data.clues = ['4917', '7304', 'vale-id', 'blueprint', 'chronos-shutdown']
    localStorage.setItem(key, JSON.stringify(data))
    return Object.keys(endings).length
  })
  await reload()
  await page.keyboard.press('j')
  await page.waitForSelector('#journal:visible')
  assert.equal(await page.innerText('#overall'), '100%')
  assert.equal(await page.locator('#shelf img,#alternatives img').count(), count)
  await page.evaluate(() =>
    Promise.all([...document.querySelectorAll('#journal img')].map((img) => img.decode())),
  )
  assert.equal(await page.evaluate(() => review.game.clock.endings.size), count)
  const state = () =>
    page.evaluate(() => [
      review.game.clock.phase,
      review.game.clock.elapsed,
      review.physics.feet.toArray(),
      localStorage.getItem('t60.progress.v1'),
    ])
  const before = await state()
  for (let i = 0; i < count; i++) {
    await page.locator('.screening').nth(i).click()
    await page.waitForFunction(() => !review.game.clock.paused)
    assert.equal(
      await page.evaluate(() => {
        review.render(0.6)
        return review.game.clock.phase
      }),
      'victory',
    )
    if (i === 1) await page.keyboard.press('Space')
    else await page.evaluate(() => review.render(20))
    await page.waitForSelector('#journal:visible')
    assert.deepEqual(await state(), before)
  }
  await page.click('#fresh')
  await page.click('#confirmErase')
  await page.waitForFunction(() => !review.game.clock.paused)
  await reload()
  assert.deepEqual(
    await page.evaluate(() => [
      review.game.story.memories.size,
      review.game.clock.endings.size,
      review.game.clock.trackLoop,
      review.game.clock.total,
    ]),
    [0, 0, undefined, 1],
  )
  console.log('PASS reload before and after rewind, full Journal, artwork, erase')
})
