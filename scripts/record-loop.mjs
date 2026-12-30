import { route } from './loop-route.mjs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const scratch = await mkdtemp(tmpdir() + '/t60-loop-')
const path = 'docs/screenshots/phase-4/'
// Trim only long street runs. The uncut last seconds, impact, reversal,
// wake-up and interception play back at the game's original speed.
const spans = [
  [0, 6],
  [17, 26],
  [39, 77],
  [89, 103],
]
const ticks = spans.flatMap(([a, b]) => Array.from({ length: (b - a) * 30 }, (_, i) => a * 60 + 2 * i + 2))
const frames = ticks.length
try {
  await mkdir(path, { recursive: true })
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  await page.evaluate(route.toString().replace('function route()', 'window.route=function()'))
  await page.evaluate(async (frames) => {
    const {
      control: c,
      audio,
      render,
      advance,
      game: { clock: l },
    } = review
    const { Ambience } = await import('/src/core/Ambience.ts')
    const offline = new Ambience()
    const ctx = new OfflineAudioContext(1, frames * 1600, 48000)
    offline.connect(ctx)
    const run = window.route()
    run.to(1)
    let tick = 0,
      output = 0,
      sound = false
    audio.update = (pos) => offline.levels(pos, output / 60)
    audio.cue = (kind, speed) => {
      if (sound) offline.play(ctx, output / 60, kind, speed)
    }
    window.next = (end, skip = false) => {
      while (tick < end) {
        if (tick === 24 * 60) run.returnToPark()
        if (tick === 72 * 60) run.to(-1)
        run.step()
        if (tick >= 39 * 60 && tick < 60 * 60 && run.done) {
          c.desired.x = 0
          if (tick >= 42 * 60 && tick < 58 * 60) c.keys.add('KeyL')
          else {
            c.keys.clear()
            if (tick >= 40 * 60 && tick < 40.65 * 60) c.keys.add('KeyW')
          }
        }
        sound = tick >= end - 2
        if (tick === end - 1 && !skip) render(1 / 60)
        else advance(1 / 60)
        if (sound) {
          offline.warnings.update(l, output / 60)
          output++
        }
        tick++
      }
      return [l.phase, l.elapsed, l.number, l.authorized, review.physics.feet.toArray()]
    }
    window.finish = async () => {
      const samples = new Uint8Array((await ctx.startRendering()).getChannelData(0).buffer)
      let out = ''
      for (let i = 0; i < samples.length; i += 16384)
        out += String.fromCharCode(...samples.subarray(i, i + 16384))
      return btoa(out)
    }
  }, frames)
  const shots = new Map([
    [18, '01-park'],
    [1248, '02-research'],
    [1320, '03-authorization'],
    [2760, '04-asteroid'],
    [3294, '05-countdown'],
    [3644, '06-shockwave'],
    [3696, '07-collapse'],
    [3920, '08-rewind'],
    [4060, '09-restoration'],
    [4236, '10-memory'],
    [4340, '11-retry'],
    [5568, '12-defense'],
    [5660, '13-launch'],
    [5780, '14-approach'],
    [5896, '15-interception'],
    [6116, '16-saved'],
  ])
  if (process.env.STILLS) {
    for (const tick of shots.keys()) {
      console.log(tick, await page.evaluate((t) => window.next(t), tick))
      await page.screenshot({ path: '/tmp/loop-' + shots.get(tick) + '.jpg', quality: 90 })
    }
    assert.deepEqual(errors, [])
  } else {
    const encoder = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        '30',
        '-vcodec',
        'mjpeg',
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        scratch + '/run.mp4',
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    )
    const done = once(encoder, 'close')
    try {
      for (const tick of ticks) {
        const state = await page.evaluate((t) => window.next(t), tick)
        if (shots.has(tick)) console.log(tick, state)
        if (tick === 3696) assert.ok(state[0] === 'impact' && state[3])
        if (tick === 3920) assert.equal(state[0], 'rewinding')
        if (tick === 6116) assert.ok(state[0] === 'victory' && state[1] === 8 && state[2] === 2)
        const frame = await page.screenshot({ type: 'jpeg', quality: 95 })
        if (shots.has(tick)) await writeFile(path + shots.get(tick) + '.jpg', frame)
        if (!encoder.stdin.write(frame)) await once(encoder.stdin, 'drain')
      }
    } finally {
      encoder.stdin.end()
    }
    assert.equal((await done)[0], 0)
    assert.deepEqual(errors, [])
    const samples = await page.evaluate(() => window.finish())
    await writeFile(scratch + '/game.f32', Buffer.from(samples, 'base64'))
    const mux = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-i',
        scratch + '/run.mp4',
        '-f',
        'f32le',
        '-ar',
        '48000',
        '-ac',
        '1',
        '-i',
        scratch + '/game.f32',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '144k',
        '-movflags',
        '+faststart',
        'docs/recordings/phase-4.mp4',
      ],
      { stdio: 'inherit' },
    )
    assert.equal((await once(mux, 'close'))[0], 0)
  }
} finally {
  await browser.close()
  await rm(scratch, { recursive: true, force: true })
}
