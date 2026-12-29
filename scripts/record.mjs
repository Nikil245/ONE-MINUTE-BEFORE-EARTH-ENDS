// Render one real game frame per output frame, including slow GPU readbacks.
// The same Web Audio synthesis graph is scheduled on a sample-accurate offline clock.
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
page.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text())
})
const scratch = await mkdtemp(tmpdir() + '/t60-')
const output = 'docs/recordings/phase-2-gameplay.mp4'
const fps = 60
const frames = 26 * fps
await mkdir('docs/recordings', { recursive: true })
try {
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(async (seconds) => {
    review.pause(true)
    const { Ambience } = await import('/src/core/Ambience.ts')
    const audio = new Ambience()
    const ctx = new OfflineAudioContext(1, seconds * 48000, 48000)
    audio.connect(ctx)
    let tick = 0
    review.audio.update = (pos) => audio.levels(pos, tick / 60)
    review.audio.cue = (kind, speed) => audio.play(ctx, tick / 60, kind, speed)
    window.next = () => {
      const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
      // Feed relative mouse motion through the same listener as a pointer drag.
      const orbit = (t) => Math.PI * (smooth((t - 528) / 137) + smooth((t - 703) / 136))
      const tilt = (t) =>
        0.088 * (smooth((t - 528) / 121) - smooth((t - 703) / 136)) + 0.201 * smooth((t - 1410) / 103)
      const dx = Math.round(orbit(tick) / 0.00222) - Math.round(orbit(tick - 1) / 0.00222)
      const dy = Math.round(tilt(tick) / 0.00222) - Math.round(tilt(tick - 1) / 0.00222)
      if (dx || dy)
        document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: -dx, movementY: -dy }))
      review.render(1 / 60)
      tick++
      return review.renderer.gl.domElement.toDataURL('image/jpeg', 0.95).split(',')[1]
    }
    window.finish = async () => {
      const buffer = await ctx.startRendering()
      const data = new Uint8Array(buffer.getChannelData(0).buffer)
      let result = ''
      for (let i = 0; i < data.length; i += 16384)
        result += String.fromCharCode(...data.subarray(i, i + 16384))
      return btoa(result)
    }
  }, frames / fps)
  await page.keyboard.press('Enter')
  const keys = new Map([
    [852, ['Control', 'w']],
    [934, ['d']],
    [1009, ['w']],
    [1034, ['w', 'Shift']],
    [1081, ['w']],
    [1119, ['a']],
    [1197, ['w', 'Shift']],
    [1254, ['w', 'Shift', 'Space']],
    [1255, ['w', 'Shift']],
    [1310, ['w']],
    [1343, []],
    [1410, ['l']],
  ])
  const encode = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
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
      scratch + '/play.mp4',
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  const done = once(encode, 'close')
  let held = []
  for (let i = 0; i < frames; i++) {
    if (keys.has(i)) {
      const current = keys.get(i)
      for (const key of held) if (!current.includes(key)) await page.keyboard.up(key)
      for (const key of current) if (!held.includes(key)) await page.keyboard.down(key)
      held = current
    }
    const data = await page.evaluate(() => window.next())
    if (!encode.stdin.write(Buffer.from(data, 'base64'))) await once(encode.stdin, 'drain')
    if (i % 60 === 0)
      console.log(
        i / 60,
        await page.evaluate(() => {
          const { control: c, hero: h, physics: p } = review
          return [
            c.mode,
            h.motion.state,
            ...p.feet.toArray().map((n) => +n.toFixed(2)),
            +c.distance.toFixed(2),
          ]
        }),
      )
  }
  encode.stdin.end()
  assert.equal((await done)[0], 0)
  assert.deepEqual(errors, [])
  const bytes = await page.evaluate(() => window.finish())
  await writeFile(scratch + '/game.f32', Buffer.from(bytes, 'base64'))
  const mux = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-i',
      scratch + '/play.mp4',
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
      output,
    ],
    { stdio: 'inherit' },
  )
  assert.equal((await once(mux, 'close'))[0], 0)
} finally {
  await browser.close()
  await rm(scratch, { recursive: true, force: true })
}
