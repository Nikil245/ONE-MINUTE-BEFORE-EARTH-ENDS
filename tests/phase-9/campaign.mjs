import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { startRoute } from '../phase-5/routes.mjs'
import { storyRoutes } from '../phase-8/routes.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  const shot = async (name) => {
    if (process.env.OUT)
      await page.screenshot({
        path: process.env.OUT + '/' + name + '.jpg',
        animations: 'disabled',
        quality: 91,
      })
  }
  const render = (dt) => page.evaluate((dt) => review.render(dt), dt)
  const press = (key) => page.keyboard.press(key)
  const chapter = () => page.evaluate(() => review.game.clock.chapter)
  async function menu() {
    await page.waitForSelector('#enter:visible')
    await page.evaluate(() => review.pause(true))
  }
  async function play(button) {
    await page.click('#' + button)
    await press('Space')
    await page.evaluate(() => review.audio.narration.ready)
    await render(0.25)
  }
  async function briefing(i) {
    assert.equal(await chapter(), i)
    assert.equal(await page.evaluate(() => review.game.story.line?.key), 'ch' + i)
    assert.equal(await page.evaluate(() => review.game.clock.remaining), 60)
    if (i === 1 || i === 7) await shot('chapter-' + i)
    await press('Space')
    await render(0)
    assert.equal(await page.evaluate(() => review.game.clock.remaining), 60)
  }
  await page.goto('http://127.0.0.1:5173/')
  await menu()
  await page.evaluate(() =>
    localStorage.setItem(
      't60.progress.v1',
      JSON.stringify({ endings: ['bunker'], clues: ['7304'], number: 4 }),
    ),
  )
  await page.reload()
  await menu()
  assert.equal(await page.isDisabled('#explore'), true)
  await shot('menu')
  await play('newStory')
  await briefing(0)
  assert.equal(await page.evaluate(() => review.game.clock.endings.size), 0)
  await page.reload()
  await menu()
  await play('resumeStory')
  await briefing(0)
  await render(72.1)
  let i = 0
  for (const id of ['bunker', 'family', 'scientist', 'humanity', 'second', 'sacrifice', 'break-loop']) {
    i++
    console.log('chapter', i, id)
    await briefing(i)
    if (i === 1) {
      await render(72)
      assert.equal(await chapter(), 1)
    }
    await page.reload()
    await menu()
    assert.equal(await page.isDisabled('#explore'), true)
    await play('resumeStory')
    await briefing(i)
    if (i < 7) assert.equal(await page.evaluate(() => review.game.clock.shutdown()), false)
    if (i === 5) {
      await press('j')
      assert.equal(await page.innerText('#overall'), '63%')
      await shot('journal')
      await press('j')
      await page.waitForFunction(() => !review.game.clock.paused)
      await shot('objective')
    }
    const story = ['family', 'second', 'sacrifice'].includes(id)
    await page.evaluate(story ? storyRoutes : startRoute)
    await page.evaluate(({ id, story }) => (story ? runStory(id) : run(id)), { id, story })
    let state,
      retried = false
    for (let j = 0; j < 32; j++) {
      state = await page.evaluate((story) => (story ? nextStory() : next()), story)
      if (i === 7 && state.shot === 'shutdown' && !retried) {
        retried = true
        await render(65)
        assert.equal(await page.evaluate(() => review.game.clock.failed), true)
        assert.equal(await chapter(), 7)
        await page.click('#replay')
        await render(0)
        await page.evaluate(() => run('break-loop'))
      }
      if (i === 7 && state.shot === 'tomorrow') {
        await shot('tomorrow')
        await render(4.3)
        await shot('quay')
        await render(4)
        await shot('park')
      }
      if (state.finished || state.shot === 'done') break
    }
    console.log(id, state.launch, state.id || state.ending)
    assert.equal(state.id || state.ending, id)
    assert.equal(await chapter(), i + 1)
    if (i === 7) {
      assert.ok(retried)
      await shot('credits')
    }
    if (i === 3) {
      const before = await page.evaluate(() => review.game.clock.total)
      await page.reload()
      await menu()
      await page.click('#openJournal')
      await page.click('#timeline .screening')
      await page.waitForFunction(() => !review.game.clock.paused)
      await render(5)
      assert.equal(await page.evaluate(() => review.game.clock.phase), 'rewinding')
      await render(6)
      await page.waitForSelector('#journal:visible')
      assert.equal(await page.evaluate(() => review.game.clock.total), before)
      await page.click('#back')
      await page.waitForFunction(() => !review.game.clock.paused)
      await play('resumeStory')
      assert.equal(await page.evaluate(() => review.game.clock.total), before + 1)
    } else {
      await page.click('#replay')
      await render(0)
    }
  }
  await render(65)
  assert.equal(
    await page.evaluate(() => review.game.clock.exploring && document.querySelector('#clock').hidden),
    true,
  )
  await shot('exploration')
  await page.reload()
  await menu()
  await play('explore')
  assert.equal(await page.evaluate(() => review.game.clock.exploring), true)
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('t60.progress.v1')).endings), [
    'bunker',
  ])
  assert.deepEqual(errors, [])
  console.log('PASS campaign, retries, reloads, migration, isolation and exploration')
} finally {
  await browser.close()
}
