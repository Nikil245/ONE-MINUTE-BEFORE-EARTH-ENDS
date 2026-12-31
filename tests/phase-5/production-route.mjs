// Record an input trace with deterministic physics. Play it against the unmodified
// preview build using wall time and DOM input alone. Requires a steady 60 Hz GPU.
import { chromium } from 'playwright-core'
import { driveFromMap } from '../phase-7/hud-route.mjs'
import { startRoute } from './routes.mjs'
import assert from 'node:assert/strict'
// Use the tighter on-foot deadline by default. The Comet follows HUD feedback
// to compensate for steering drift when animation frames vary in length.
const route = process.env.COMET === '1' ? 'car' : 'break-loop'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(startRoute)
  const { trace, save } = await page.evaluate((route) => {
    run('humanity')
    while (!next().finished) {}
    document.querySelector('#continue').click()
    run('scientist')
    while (!next().finished) {}
    document.querySelector('#replay').click()
    const save = localStorage.getItem('t60.progress.v1')
    const l = review.game.clock
    const trace = []
    for (const type of ['keydown', 'keyup', 'mousemove']) {
      const target = type === 'mousemove' ? document : window
      target.addEventListener(type, (e) =>
        trace.push([Math.round(l.elapsed * 60), type, e.code ?? e.movementX]),
      )
    }
    run(route)
    while (l.phase === 'playing') next()
    if (l.ending !== 'break-loop') throw Error('Trace incomplete')
    return { trace, save }
  }, route)
  await page.close()
  const preview = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await preview.addInitScript((save) => localStorage.setItem('t60.progress.v1', save), save)
  preview.on('console', (m) => console.log(m.text()))
  await preview.goto('http://127.0.0.1:4173/')
  await preview.waitForSelector('#enter:visible')
  await preview.click('#enter')
  await preview.waitForTimeout(750)
  // Keep the original blind replay as an explicit timing diagnostic.
  // Both variants must earn the same ending inside the same minute.
  const replay = async (trace) => {
    if ('review' in window) throw Error('Production exposes test controls')
    const raf = () => new Promise(requestAnimationFrame)
    const start = await raf()
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
    let now = start,
      frames = 0
    const intervals = []
    while (now - start < 60000) {
      const tick = Math.round((now - start) * 0.06)
      while (trace.length && trace[0][0] <= tick) {
        const [, event, value] = trace.shift()
        if (event === 'mousemove')
          document.dispatchEvent(new MouseEvent(event, { buttons: 1, movementX: value }))
        else {
          if (value === 'KeyE' && event === 'keydown')
            console.log(
              tick,
              document.querySelector('#interact').hidden
                ? 'No prompt'
                : document.querySelector('#interact').innerText,
              document.querySelector('#clock strong').innerText,
            )
          dispatchEvent(new KeyboardEvent(event, { code: value }))
        }
      }
      const next = await raf()
      intervals.push(next - now)
      now = next
      frames++
      if (JSON.parse(localStorage.getItem('t60.progress.v1')).endings.includes('break-loop')) break
    }
    return {
      seconds: (now - start) / 1000,
      fps: (frames * 1000) / (now - start),
      p95: intervals.sort((a, b) => a - b)[Math.floor(0.95 * frames)],
      endings: JSON.parse(localStorage.getItem('t60.progress.v1')).endings,
    }
  }
  const result =
    route === 'car' && process.env.OPEN_LOOP !== '1'
      ? await preview.evaluate(driveFromMap)
      : await preview.evaluate(replay, trace)
  console.log(route, result)
  assert.ok(result.endings.includes('break-loop') && result.seconds < 60)
} finally {
  await browser.close()
}
