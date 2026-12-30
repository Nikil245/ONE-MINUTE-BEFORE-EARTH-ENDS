// Capture the route tests at 30 fps, cutting only travel and repeat waits.
// All media comes from the browser and the game's own Web Audio graphs.
import { chromium } from 'playwright-core'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { startRoute } from '../tests/phase-5/routes.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
const scratch = await mkdtemp(tmpdir() + '/t60-story-')
const cuts = {
  humanity: [
    [18, 22],
    [49, 61.3],
  ],
  bunker: [
    [17, 22],
    [35, 51.1],
  ],
  scientist: [
    [24, 29],
    [92, 112.5],
  ],
  car: [
    [2, 9],
    [21, 66.5],
  ],
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(startRoute)
  for (const [id, spans] of Object.entries(cuts)) {
    const ticks = spans.flatMap(([a, b]) =>
      Array.from({ length: Math.round((b - a) * 30) }, (_, i) => a * 60 + 2 * i + 2),
    )
    await page.evaluate(
      async ({ id, frames }) => {
        const { Ambience } = await import('/src/core/Ambience.ts')
        const { audio, game, renderer } = review
        const ctx = new OfflineAudioContext(1, frames * 1600, 48000)
        const offline = new Ambience()
        const motor = offline.connect(ctx)
        let tick = 0,
          time = 0,
          sound = false
        audio.cue = (kind, speed) => {
          if (sound) offline.play(ctx, time, kind, speed)
        }
        audio.update = () => {}
        for (const method of ['door', 'ignite', 'stop', 'update']) {
          audio.motor[method] = (...args) => {
            if (sound) motor[method](...args, time)
          }
        }
        run(id)
        window.captureFrame = (goal) => {
          if (goal - tick > 2) {
            sound = false
            while (goal - tick > 2) {
              // Route markers can break a multi-tick call early.
              const n = goal - tick - 2
              const step = next(n)
              tick += step.ticks
            }
          }
          sound = true
          while (tick < goal) {
            const step = next(goal - tick)
            tick += step.ticks
            offline.warnings.update(game.clock, time)
            offline.levels(renderer.camera.position, time)
            time += step.ticks / 60
          }
          return game.clock.finished ? game.clock.ending : null
        }
        window.samples = async () => {
          const bytes = new Uint8Array((await ctx.startRendering()).getChannelData(0).buffer)
          let b = ''
          for (let i = 0; i < bytes.length; i += 16384)
            b += String.fromCharCode(...bytes.subarray(i, i + 16384))
          return btoa(b)
        }
      },
      { id, frames: ticks.length },
    )
    const name = id === 'car' ? 'break-loop' : id
    const encoder = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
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
        '20',
        '-pix_fmt',
        'yuv420p',
        scratch + '/image.mp4',
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    )
    const done = once(encoder, 'close')
    let ending
    try {
      for (const tick of ticks) {
        ending = await page.evaluate((goal) => captureFrame(goal), tick)
        const frame = await page.screenshot({ type: 'jpeg', quality: 94 })
        if (!encoder.stdin.write(frame)) await once(encoder.stdin, 'drain')
      }
    } finally {
      encoder.stdin.end()
    }
    assert.equal((await done)[0], 0)
    assert.equal(ending, name)
    assert.deepEqual(errors, [])
    const samples = await page.evaluate(() => window.samples())
    await writeFile(scratch + '/audio.f32', Buffer.from(samples, 'base64'))
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-i',
      scratch + '/image.mp4',
      '-f',
      'f32le',
      '-ar',
      '48000',
      '-ac',
      '1',
      '-i',
      scratch + '/audio.f32',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '144k',
      '-movflags',
      '+faststart',
      'docs/recordings/phase-5-' + name + '.mp4',
    ])
    console.log(name, ticks.length, 'frames')
    if (id === 'humanity') await page.click('#continue')
    else await page.keyboard.press('Enter')
    await page.evaluate(() => review.render(0))
  }
} finally {
  await browser.close()
  await rm(scratch, { recursive: true, force: true })
}
