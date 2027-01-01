import { session } from './browser.mjs'
import { storyRoutes } from './routes.mjs'
import assert from 'node:assert/strict'
// Vary the start against signals, braking, lane changes and the evacuation.
await session(async (page) => {
  for (const delay of [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12]) {
    await page.evaluate(storyRoutes, { delay })
    const info = await page.evaluate(async () => {
      window.runStory('family')
      let info
      do info = await window.nextStory()
      while (info.shot !== 'done')
      document.querySelector('#replay').click()
      review.render(0)
      return info
    })
    console.log({ delay, launch: info.launch, closest: info.closest })
    assert.equal(info.ending, 'family')
    assert.ok(info.launch < 60)
  }
})
