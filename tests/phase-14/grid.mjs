import { session } from '../phase-8/browser.mjs'
await session(async (page) => {
  console.log(
    await page.evaluate(() => {
      const { physics: p, advance } = review
      const grid = p.grid,
        empty = grid.empty.bind(grid)
      let checked = 0,
        skipped = 0,
        walk = 0,
        cars = 0
      // Observe every candidate and still execute both original Rapier queries.
      let candidate = false
      grid.empty = (...args) => {
        candidate = empty(...args)
        return false
      }
      const query = p.streetClear.bind(p)
      p.streetClear = (...args) => {
        const actual = query(...args)
        checked++
        if (candidate) {
          if (!actual) throw Error('False clear ' + JSON.stringify(args))
          skipped++
          if (args[4] === undefined) walk++
          else cars++
        }
        return actual
      }
      // Deterministic mixture of short moves, long diagonals and outside-map queries.
      let seed = 14
      const unit = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
      for (let i = 0; i < 25000; i++) {
        const x = unit() * 330 - 165,
          z = unit() * 330 - 165,
          length = i % 5 === 0 ? 12 : 0.9
        p.streetClear(
          x,
          z,
          x + length * (unit() - 0.5),
          z + length * (unit() - 0.5),
          i % 2 ? unit() * Math.PI : undefined,
        )
      }
      const random = { checked, skipped, walk, cars }
      checked = skipped = walk = cars = 0
      for (let i = 0; i < 3600; i++) advance(1 / 60)
      if (!walk || !cars) throw Error('Broad phase did not exercise both shapes')
      return { random, minute: { checked, skipped, walk, cars } }
    }),
  )
})
