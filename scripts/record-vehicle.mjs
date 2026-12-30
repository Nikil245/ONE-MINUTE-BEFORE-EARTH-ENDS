// One continuous run from the fountain. Step the live game at 60 Hz and
// capture the browser compositor at 30 Hz so the actual DOM HUD is included.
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
const scratch = await mkdtemp(tmpdir() + '/t60-comet-')
const path = 'docs/screenshots/phase-3b/'
const frames = 630
try {
  await mkdir(path, { recursive: true })
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  await page.evaluate(async (frames) => {
    const { control: c, audio, render, pause } = review
    pause(true)
    c.reset()
    const { Ambience } = await import('/src/core/Ambience.ts')
    const offline = new Ambience()
    const ctx = new OfflineAudioContext(1, frames * 1600, 48000)
    const motor = offline.connect(ctx)
    let tick = 0
    audio.update = (pos) => offline.levels(pos, tick / 60)
    audio.cue = (kind, speed) => offline.play(ctx, tick / 60, kind, speed)
    for (const fn of ['stop', 'ignite', 'door', 'update'])
      audio.motor[fn] = (...args) => motor[fn](...args, tick / 60)
    const sequence = [
      [24, ''],
      [46, 'D!'],
      [104, 'W!'],
      [47, 'A!'],
      [145, 'W!'],
      [40, ''],
      [117, 'E'],
      [25, 'F'],
      [79, 'W'],
      [25, 'WD'],
      [56, 'D'],
      [35, ''],
      [60, 'W'],
      [15, 'WH'],
      [85, 'W'],
      [83, 'S'],
      [40, ''],
      [99, 'E'],
      [28, ''],
      [70, 'A'],
      [18, ''],
    ]
    const actions = new Map()
    let t = 0
    for (const [count, keys] of sequence) {
      actions.set(
        t,
        [...keys].map((k) => (k === '!' ? 'ShiftLeft' : 'Key' + k)),
      )
      t += count
    }
    let down = []
    window.next = () => {
      for (let j = 0; j < 2; j++) {
        const keys = actions.get(tick)
        if (keys) {
          for (const code of down)
            if (!keys.includes(code)) dispatchEvent(new KeyboardEvent('keyup', { code }))
          for (const code of keys)
            if (!down.includes(code)) dispatchEvent(new KeyboardEvent('keydown', { code }))
          down = keys
        }
        render(1 / 60)
        tick++
      }
      return [tick, c.mode, review.vehicle.drive.position.toArray(), review.physics.feet.toArray()]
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
    [324, '01-approach'],
    [388, '02-prompt'],
    [456, '03-opening'],
    [474, '04-entering'],
    [494, '05-seated'],
    [542, '06-chase'],
    [686, '07-turning'],
    [802, '08-downtown'],
    [1068, '09-exiting'],
    [1168, '10-walking'],
  ])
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
    for (let i = 0; i < frames; i++) {
      const [tick, mode, car, feet] = await page.evaluate(() => window.next())
      if (shots.has(tick)) console.log(tick, mode, car, feet)
      if (tick === 802) assert.ok(mode === 'driving' && car[2] < -45)
      if (tick === 1168) assert.ok(mode === 'walk' && feet[2] < -100)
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
      'docs/recordings/phase-3b.mp4',
    ],
    { stdio: 'inherit' },
  )
  assert.equal((await once(mux, 'close'))[0], 0)
} finally {
  await browser.close()
  await rm(scratch, { recursive: true, force: true })
}
