// High preset, single Chrome page. Capture presentation intervals while
// advancing the same controller paths used for the gameplay recordings.
import { session } from './browser.mjs'
import { storyRoutes } from './routes.mjs'
import assert from 'node:assert/strict'
await session(
  async (page) => {
    await page.evaluate(storyRoutes, { glance: true })
    const results = await page.evaluate(async () => {
      const { renderer, game } = review
      const raf = () => new Promise(requestAnimationFrame)
      const out = []
      async function sample(name, n) {
        const intervals = []
        let t = await raf(),
          calls = 0
        for (let i = 0; i < n; ++i) {
          const marker = window.stepStory()
          if (!marker) review.render(0)
          calls += renderer.gl.info.render.calls
          const now = await raf()
          intervals.push(now - t)
          t = now
        }
        intervals.sort((a, b) => a - b)
        out.push({
          name,
          n,
          fps: +((n * 1000) / intervals.reduce((a, b) => a + b)).toFixed(2),
          p95: +intervals[Math.floor(0.95 * n)].toFixed(2),
          max: +intervals.at(-1).toFixed(2),
          calls: Math.round(calls / n),
        })
      }
      async function reach(name) {
        for (let i = 0; i < 18; i++) {
          const { shot } = await window.nextStory()
          if (shot === name) return raf()
          if (shot === 'done') break
        }
        throw Error('Missed ' + name)
      }
      window.runStory('second')
      await reach('plot')
      await sample('Comparison and alignment', 180)
      await reach('approach')
      await sample('Deflection', 405)
      await reach('done')
      document.querySelector('#replay').click()
      review.render(0)
      window.runStory('family')
      await reach('residential')
      await sample('Family and crossing', 285)
      await sample('Northbound sprint', 900)
      await reach('thanks')
      await sample('Vault', 360)
      return { preset: renderer.preset, attempt: game.clock.total, out }
    })
    assert.equal(results.preset, 'High')
    console.log(results)
  },
  { viewport: { width: 1440, height: 900 } },
)
