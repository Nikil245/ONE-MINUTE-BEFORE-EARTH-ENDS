// Interactive checks using the real title buttons and settings. Seek the
// presentation clock only. Leave the campaign clock and mission state alone.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const cues = JSON.parse(readFileSync('src/opening/cues.json'))
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const requests = []
  p.on('request', (r) => requests.push(r.url()))
  await p.addInitScript(() => {
    localStorage.setItem(
      't60.campaign.v1',
      JSON.stringify({
        version: 2,
        number: 3,
        total: 3,
        chapter: 2,
        endings: ['bunker'],
        clues: ['7304', 'blueprint'],
      }),
    )
    localStorage.setItem(
      't60.progress.v1',
      JSON.stringify({ version: 2, total: 4, number: 2, endings: ['family'], clues: ['7304'] }),
    )
  })
  await p.goto('http://127.0.0.1:5173/')
  await p.waitForSelector('#watchIntro:visible')
  await p.evaluate(() => review.pause(true))
  const saves = () =>
    p.evaluate(() => [localStorage.getItem('t60.campaign.v1'), localStorage.getItem('t60.progress.v1')])
  const before = await saves()
  assert.ok(!requests.some((url) => url.includes('opening-') || url.endsWith('.mp4')))
  const tick = (dt = 0) => p.evaluate((dt) => review.render(dt), dt)
  const at = async (t) =>
    p.evaluate((t) => {
      review.film.time = t
      review.render(0)
    }, t)
  const state = () =>
    p.evaluate(() => {
      const {
        film,
        game: { clock },
      } = review
      return {
        t: film.time,
        phase: clock.phase,
        remaining: clock.remaining,
        chapter: clock.chapter,
        n: film.mix.sources.length,
        active: film.active,
        subtitle: film.titles.canvas.getAttribute('aria-label'),
      }
    })
  const watch = async () => {
    await p.click('#watchIntro')
    await p.waitForFunction(() => review.film.mix.ready)
    await tick()
  }
  for (const [time, key] of [
    [1.4, 'Space'],
    [31.44, 'Escape'],
    [39.81, 'button'],
    [41.22, 'Space'],
    [44.96, 'end'],
  ]) {
    await watch()
    await at(time)
    assert.equal((await state()).phase, 'intro')
    if (key === 'button') await p.click('#filmSkip')
    else if (key === 'end') await tick(0.05)
    else await p.keyboard.press(key)
    await tick()
    await p.waitForSelector('#title:visible')
    assert.deepEqual(await saves(), before)
    assert.equal((await state()).n, 0)
    assert.ok(
      await p.evaluate(
        () =>
          !review.effects.rock.body.visible &&
          !review.hero.root.visible &&
          !review.secrets.research.room.visible &&
          !review.effects.missile.hull.visible,
      ),
    )
  }
  await watch()
  // No subtitle or flash changes here. The eyelid transition still needs a redraw.
  for (const [time, alpha] of [[35.2, 0], [35.5, 255], [35.92, 0]]) {
    await at(time)
    const opacity = await p.evaluate(() => {
      const layer = review.film.titles.canvas
      return layer.getContext('2d').getImageData(layer.width / 2, layer.height / 2, 1, 1).data[3]
    })
    assert.equal(opacity, alpha)
  }
  for (const cue of cues) {
    await at(cue.start - 0.02)
    assert.equal((await state()).subtitle, '')
    await at(cue.start + 0.04)
    assert.equal((await state()).subtitle, cue.text)
    assert.equal((await state()).n, 2)
  }
  await at(19.25)
  await p.click('#filmPause')
  await tick(1)
  assert.equal((await state()).t, 19.25)
  assert.equal((await state()).n, 0)
  await p.keyboard.press('p')
  await tick(0.1)
  assert.equal((await state()).t, 19.35)
  await p.click('#filmSettings')
  await tick(1)
  assert.equal((await state()).t, 19.35)
  await p.uncheck('#sound')
  await p.uncheck('#subtitles')
  await p.evaluate(() => {
    for (const id of ['musicVolume', 'narratorVolume']) {
      const e = document.getElementById(id)
      e.value = id === 'musicVolume' ? 0.35 : 0.55
      e.dispatchEvent(new Event('input'))
    }
  })
  await p.click('.done')
  await p.waitForFunction(() => !review.game.clock.paused)
  await at(21)
  assert.equal((await state()).n, 0)
  assert.equal((await state()).subtitle, '')
  await p.keyboard.press('Tab')
  await p.check('#sound')
  await p.check('#subtitles')
  await p.click('.done')
  await p.waitForFunction(() => !review.game.clock.paused)
  await tick()
  await p.waitForTimeout(250)
  assert.equal((await state()).n, 2)
  assert.equal((await state()).subtitle, cues[3].text)
  assert.ok(
    await p.evaluate(() =>
      review.film.mix.tracks.every(
        (a) => Math.abs(a.gain.gain.value - (a.volume === 'musicVolume' ? 0.35 : 0.55)) < 0.002,
      ),
    ),
  )
  await p.click('#filmSkip')
  await tick()
  await p.click('#resumeStory')
  assert.equal((await state()).active, false)
  await p.keyboard.press('Space')
  await tick(0.2)
  assert.equal((await state()).chapter, 2)
  assert.equal((await state()).remaining, 60)
  assert.deepEqual(await saves(), before)
  assert.equal(requests.filter((url) => url.endsWith('.ogg') && url.includes('opening-')).length, 2)
  assert.deepEqual(errors, [])
  console.log(
    'PASS preview skips, natural end, cleanup, pause, resume, 10 subtitle cues, mute, volume, two stem requests, save isolation and continue',
  )
} finally {
  await browser.close()
}
