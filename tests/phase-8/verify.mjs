import { session } from './browser.mjs'
import { storyRoutes } from './routes.mjs'
import assert from 'node:assert/strict'
const live = !!process.env.LIVE
for (const id of process.argv.slice(2)) {
  await session(
    async (page) => {
      await page.evaluate(storyRoutes, { live, glance: !!process.env.GLANCE })
      await page.evaluate((id) => window.runStory(id), id)
      const log = {}
      for (;;) {
        const info = await page.evaluate(() => window.nextStory())
        log[info.shot] = info
        console.log(id, JSON.stringify(info))
        if (process.env.OUT)
          await page.screenshot({
            path: process.env.OUT + '/' + (info.shot === 'done' ? id : info.shot) + '.jpg',
            quality: 96,
          })
        if (info.shot === 'done') break
      }
      if (id === 'witness') {
        for (const key of ['milo', 'question', 'reply']) assert.equal(log[key].line, key)
        return
      }
      if (id === 'reset') {
        assert.equal(log.restored.active, false)
        assert.deepEqual(log.waiting.group, log.escort.group)
        assert.ok(log.rewind.group[1][2] > log.waiting.group[1][2])
        assert.deepEqual(log.restored.group, log.residential.group)
        return
      }
      assert.equal(log.done.ending, id)
      assert.ok(log.done.launch < 60)
      if (id === 'sacrifice') {
        assert.equal(log.fault.line, 'warning')
        assert.equal(log.promise.line, 'promise')
        assert.equal(log.stars.line, 'stars')
        assert.equal(log.done.total, 5)
      }
      if (id === 'second') {
        assert.equal(log.done.total, 3)
        assert.equal(log.reading.line, 'path')
        assert.equal(log.plot.line, 'sync')
        assert.equal(log.home.line, 'home')
      }
      if (id === 'family') {
        assert.equal(log.thanks.line, 'thanks')
        assert.equal(log.safe.line, 'safe')
        assert.equal(log.done.total, 1)
      }
      await page.click('#watch')
      if (!live) await page.evaluate(() => review.render(1))
      assert.equal(await page.evaluate(() => review.game.clock.finished), false)
      assert.equal(await page.evaluate(() => review.game.clock.ending), id)
    },
    { live, prior: id === 'sacrifice' },
  )
}
