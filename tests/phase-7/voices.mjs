import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  console.log(
    await page.evaluate(async () => {
      const { audio, render, game, renderer, life, effects } = review
      const v = audio.voices,
        caption = document.querySelector('#speech')
      const check = (a, m) => {
        if (!a) throw Error(m)
      }
      await v.ready
      check(v.bank?.duration > 30, 'decode')
      render(0.8)
      check(v.source && caption.innerText.includes('first day'), 'greeting')
      const greeting = caption.innerText
      document.querySelector('#settings').click()
      check(caption.hidden && !v.source, 'silence at pause')
      document.querySelector('#subtitles').click()
      const volume = document.querySelector('#voiceVolume')
      volume.value = '.35'
      volume.dispatchEvent(new Event('input'))
      document.querySelector('dialog').close()
      await new Promise((r) => setTimeout(r, 60))
      render(0.05)
      check(caption.hidden && v.source && effects.prefs.voiceVolume === 0.35, 'voice slider')
      document.querySelector('#subtitles').click()
      render(19.95)
      check(v.source && caption.innerText.includes('waterfront'), 'PA')
      render(39.5)
      check(!v.source && caption.hidden, 'impact')
      render(4)
      check(!v.source && caption.hidden, 'rewind')
      render(8.5)
      check(v.source && caption.innerText === greeting, 'loop reset')
      const { Voices } = await import('/src/life/Voices.ts')
      const ctx = new OfflineAudioContext(2, 48000 * 4, 48000)
      const mix = new Voices(ctx)
      await mix.ready
      mix.update(life, game.clock, renderer.camera, effects.prefs, 0)
      mix.stop(1.1)
      const pcm = await ctx.startRendering()
      const rms = (ch, a, b) =>
        Math.sqrt(
          pcm
            .getChannelData(ch)
            .slice(a, b)
            .reduce((s, x) => s + x * x, 0) /
            (b - a),
        )
      const left = rms(0, 0, 48000),
        right = rms(1, 0, 48000)
      check(Math.max(left, right) > 0.002 && Math.abs(left - right) > 0.001, 'spatial playback')
      check(rms(0, 56000, 120000) === 0 && rms(1, 56000, 120000) === 0, 'silent tail')
      const notes = () => JSON.parse(localStorage.getItem('t60.overheard.v1') ?? '[]')
      check(notes().length === 0, 'no discoveries from skipping conversations')
      for (let i = 0; i < 252; i++) render(0.1)
      check(
        notes().length === 4 && game.clock.clues.size === 0,
        'rumours without mission unlocks ' + JSON.stringify([notes(), life.time, game.clock.clues.size]),
      )
      document.querySelector('#openJournal').click()
      check(
        !document.querySelector('#conversations').hidden &&
          document.querySelectorAll('#heard p').length === 4,
        'journal',
      )
      document.querySelector('dialog').close()
      await new Promise((r) => setTimeout(r, 60))
      render(46)
      check(notes().length === 4, 'rumour persistence')
      // Visit the same point in successive loops. All previous sources must
      // finish, while the buffer, spatializer and filter graph remain shared.
      const { bank, pan, radio } = v
      let ended = 0
      render(0.8)
      for (let i = 0; i < 10; i++) {
        check(v.source?.buffer === bank && v.pan === pan && radio === v.radio, 'voice pool')
        v.source.addEventListener('ended', () => ended++, { once: true })
        render(59.4)
        check(!v.source && caption.hidden, 'source survived impact')
        render(12.6)
        check(caption.innerText === greeting && notes().length === 4, 'changed greeting or repeated hint')
      }
      for (let i = 0; i < 100 && ended < 10; i++) await new Promise((r) => setTimeout(r, 20))
      check(ended === 10, 'unreleased voices')
      game.clock.phase = 'victory'
      v.update(life, game.clock, renderer.camera, effects.prefs)
      check(!v.source && caption.hidden, 'victory silence')
      return { duration: v.bank.duration, greeting, left, right, ended }
    }),
  )
  // Confirm the same knowledge survives a reload and is removed by the
  // two-step Fresh action. Hold off on gameplay so nothing is re-earned.
  await page.reload()
  await page.waitForSelector('#enter:visible')
  await page.click('#openJournal')
  assert.equal(await page.locator('#heard p').count(), 4)
  await page.click('#conversations summary')
  if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/journal.jpg', quality: 94 })
  await page.click('#fresh')
  await page.click('#confirmErase')
  await page.waitForSelector('dialog', { state: 'hidden' })
  assert.equal(await page.evaluate(() => localStorage.getItem('t60.overheard.v1')), null)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
