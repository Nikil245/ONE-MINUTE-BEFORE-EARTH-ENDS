import { session } from './browser.mjs'
import assert from 'node:assert/strict'
await session(async (page) => {
  await page.evaluate(() => review.render(0.8))
  for (const [text, target] of [
    ['Talk to Milo', 'East bench'],
    ['Help the stranded family', 'Residential'],
    ['Investigate another defense', 'briefcase'],
    ['Discover your identity', 'briefcase'],
    ['Find emergency shelter', 'Evacuation order'],
    ['Investigate the asteroid', 'Meridian Research'],
  ]) {
    await page.keyboard.press('j')
    await page.waitForSelector('#choices:visible')
    const journal = await page.locator('#journal').innerText()
    assert.doesNotMatch(journal, /Vale|Chronos|7304|4917|Second Chance|The Last Family/i)
    assert.equal(await page.innerText('#overall'), '0%')
    if (process.env.OUT && text === 'Talk to Milo')
      await page.screenshot({ path: process.env.OUT + '/choices.jpg', quality: 94 })
    await page.locator('#choices button').filter({ hasText: text }).click()
    await page.waitForFunction(() => !review.game.clock.paused)
    await page.evaluate(() => review.render(0.05))
    assert.ok((await page.innerText('#objective')).includes(target), target)
  }
  console.log('Clean Journal, mission switching and objective markers passed')
})
