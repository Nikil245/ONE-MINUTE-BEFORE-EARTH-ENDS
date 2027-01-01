// Keep this smoke test on the real production clock. No development hooks.
import { chromium, firefox } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch(
    engine === chromium
      ? {
          executablePath: process.env.CHROME || '/usr/bin/google-chrome',
          args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
        }
      : { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } },
  )
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await p.goto(url)
    await p.waitForSelector('#enter:visible')
    assert.equal(await p.evaluate(() => 'review' in window), false)
    assert.ok((await p.isDisabled('#resumeStory')) && (await p.isDisabled('#explore')))
    await p.click('#newStory')
    await p.waitForSelector('#film:visible')
    await p.keyboard.press('j')
    assert.ok(await p.isHidden('#switchBook'))
    await p.keyboard.press('j')
    await p.waitForSelector('dialog', { state: 'hidden' })
    await p.keyboard.press('Space')
    await p.waitForSelector('#chapterCard:visible')
    await p.waitForSelector('#speech:visible')
    assert.match(await p.innerText('#speech'), /warning/)
    assert.ok(await p.isHidden('#clock'))
    await p.waitForSelector('#clock:visible')
    assert.match(await p.innerText('#clock'), /01:00/)
    await p.keyboard.press('j')
    assert.equal(await p.locator('#timeline .locked').count(), 7)
    assert.equal(await p.innerText('#overall'), '0%')
    await p.reload()
    await p.click('#openJournal')
    await p.click('#switchBook')
    await p.waitForSelector('#choices:visible')
    await p.click('#back')
    await p.click('#resumeStory')
    assert.ok(await p.isHidden('#film'))
    await p.keyboard.press('j')
    await p.waitForSelector('#journal:visible')
    assert.ok(await p.isHidden('#switchBook'))
    await p.keyboard.press('j')
    await p.waitForSelector('dialog', { state: 'hidden' })
    await p.keyboard.press('Space')
    await p.waitForSelector('#chapterCard:visible')
    await p.keyboard.press('Space')
    await p.waitForSelector('#clock:visible')
    assert.match(await p.innerText('#objective'), /PROLOGUE/i)
    assert.equal(await p.evaluate(() => localStorage.getItem('t60.progress.v1')), null)
    assert.deepEqual(errors, [])
    console.log(
      engine.name(),
      browser.version(),
      'PASS production campaign, automatic and skipped transitions, captions, reload and Journal isolation',
    )
  } finally {
    await browser.close()
  }
}
