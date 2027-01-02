// Capture live game frames and the existing Web Audio mix. No production hooks.
import { chromium } from 'playwright-core'
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.phase14', { recursive: true })
const file = '.phase14/game.webm'
writeFileSync(file, '')
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.exposeFunction('storePart', (part) => appendFileSync(file, Buffer.from(part, 'base64')))
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        window.tap ??= this.context.createMediaStreamDestination()
        connect.call(this, tap)
      }
      return connect.call(this, target, ...args)
    }
  })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(() =>
    Promise.all([review.audio.narration.ready, review.audio.voices.ready, review.audio.warnings.ready]),
  )
  const stats = await page.evaluate(async () => {
    const {
      renderer: r,
      game: { clock: l },
      control: c,
      physics: p,
      vehicle: v,
      render,
      advance,
    } = review
    const source = r.gl.domElement
    const canvas = document.createElement('canvas')
    canvas.width = source.width
    canvas.height = source.height
    const g = canvas.getContext('2d', { alpha: false })
    const stream = canvas.captureStream(60)
    stream.addTrack(tap.stream.getAudioTracks()[0])
    const recording = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8,opus',
      videoBitsPerSecond: 18000000,
      audioBitsPerSecond: 192000,
    })
    let writes = Promise.resolve()
    recording.ondataavailable = ({ data }) => {
      writes = writes.then(
        () =>
          new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => storePart(reader.result.split(',').at(-1)).then(resolve, reject)
            reader.onerror = reject
            reader.readAsDataURL(data)
          }),
      )
    }
    const done = new Promise((resolve, reject) => {
      recording.onstop = () => writes.then(resolve, reject)
      recording.onerror = reject
    })
    const raf = () => new Promise(requestAnimationFrame)
    const flash = document.querySelector('#flash')
    const stats = []
    render(0.1)
    for (let i = 0; i < 20; i++) {
      await raf()
      render(1 / 60)
    }
    let prev = await raf(),
      start = prev,
      last = prev,
      frames = 0,
      fps = ''
    recording.start(500)
    async function shot(seconds, action, label) {
      const begin = prev
      const n = stats.length
      while (prev - begin < seconds * 1000) {
        const now = await raf()
        action((now - begin) / 1000)
        render(Math.max(0, Math.min(0.25, (now - prev) / 1000)))
        stats.push([now - start, now - prev, l.phase, c.mode, v.drive.speed, r.gl.info.render.calls])
        frames++
        if (now - last >= 500) {
          fps = Math.round((1000 * frames) / (now - last)) + ' FPS'
          last = now
          frames = 0
        }
        prev = now
        g.drawImage(source, 0, 0)
        g.globalAlpha = Number(flash.style.opacity)
        g.fillStyle = '#fff6de'
        g.fillRect(0, 0, 1440, 900)
        g.globalAlpha = 1
        g.fillStyle = 'rgba(12,21,29,.88)'
        g.fillRect(42, 42, 420, 82)
        g.fillStyle = '#ffbc71'
        g.fillRect(42, 42, 5, 82)
        g.font = 'bold 24px sans-serif'
        g.fillStyle = '#fff8ea'
        g.fillText(
          label ||
            { playing: 'New loop', impact: 'Impact', rewinding: 'Time reversal', respawning: 'Respawn' }[
              l.phase
            ],
          65,
          75,
        )
        g.textAlign = 'right'
        g.fillStyle = '#ffbc71'
        g.fillText(fps, 440, 75)
        g.font = 'bold 16px sans-serif'
        g.fillStyle = '#d0dae2'
        g.fillText(r.gl.info.render.calls + ' draws', 440, 104)
        g.textAlign = 'left'
        g.fillText('T−60    /    HIGH    /    1440 × 900', 65, 104)
      }
      if (stats.length === n) throw Error('No frames')
    }
    c.keys.add('KeyW')
    c.keys.add('ShiftLeft')
    await shot(
      3.8,
      (t) => {
        if (t < 1.1) c.keys.add('KeyD')
        else c.keys.delete('KeyD')
      },
      'City sprint',
    )
    c.reset()
    p.reset(p.feet.clone().set(0, 0.171, -19.5))
    c.focus.set(0, 1.647, -19.5)
    for (let i = 0; i < 4; i++) c.update(1 / 60, 0)
    c.interactions.trigger()
    let driving = 0
    await shot(
      7,
      (t) => {
        if (c.mode !== 'driving') return
        if (!driving) driving = t
        const s = t - driving
        if (s < 1.73 || s > 3.25) c.keys.add('KeyW')
        else c.keys.delete('KeyW')
        if (s > 1.23 && s < 2.58) c.keys.add('KeyD')
        else c.keys.delete('KeyD')
      },
      'Comet V2',
    )
    if (!driving) throw Error('No entry')
    c.clear()
    // Show the clock jump explicitly. Exclude the seek from the live FPS window.
    const cut = prev
    g.fillStyle = '#0c151d'
    g.fillRect(0, 0, 1440, 900)
    g.textAlign = 'center'
    g.font = 'bold 26px sans-serif'
    g.fillStyle = '#ffbc71'
    g.fillText('T−60     /     LOOP  01', 720, 390)
    g.font = 'bold 65px sans-serif'
    g.fillStyle = '#fff8ea'
    g.fillText('Final two seconds', 720, 471)
    g.fillStyle = '#ffbc71'
    g.fillRect(680, 517, 80, 4)
    g.textAlign = 'left'
    await raf()
    advance(l.remaining - 2)
    do prev = await raf()
    while (prev - cut < 1100)
    last = prev
    fps = ''
    frames = 0
    await shot(1.96, () => {}, 'Final seconds')
    await shot(13.6, () => {})
    recording.stop()
    await done
    return stats
  })
  assert.deepEqual(errors, [])
  writeFileSync('.phase14/recording.json', JSON.stringify(stats))
  console.log(stats.length, stats.at(-1), Math.max(...stats.map((s) => s[4])))
} finally {
  await browser.close()
}
