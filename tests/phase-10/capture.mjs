import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'
const quick = process.env.SHOTS
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const p = await browser.newPage({
    viewport: quick ? { width: 1280, height: 720 } : { width: 1920, height: 1080 },
  })
  p.on('pageerror', console.error)
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 500))
  })
  await p.goto('http://127.0.0.1:5173/')
  await p.waitForSelector('#watchIntro:visible')
  await p.evaluate(() => review.pause(true))
  await p.click('#watchIntro')
  await p.waitForFunction(() => review.film.mix.ready)
  await p.evaluate(async () => {
    await document.fonts.ready
    const composite = document.createElement('canvas')
    composite.width = innerWidth
    composite.height = innerHeight
    const ctx = composite.getContext('2d')
    window.captureAt = (t) => {
      review.film.time = t
      review.render(0)
      ctx.drawImage(review.renderer.gl.domElement, 0, 0)
      ctx.drawImage(review.film.titles.canvas, 0, 0)
      return composite.toDataURL('image/jpeg', 0.965).split(',')[1]
    }
  })
  const frame = async (t) => Buffer.from(await p.evaluate((t) => captureAt(t), t), 'base64')
  if (quick) {
    mkdirSync('docs/screenshots/phase-10', { recursive: true })
    for (const t of quick.split(',').map(Number))
      writeFileSync(
        'docs/screenshots/phase-10/frame-' + String(Math.round(t * 100)).padStart(4, '0') + '.jpg',
        await frame(t),
      )
  } else {
    const ff = spawn(
      'ffmpeg',
      [
        '-v',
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
        '-i',
        'public/opening-score.ogg',
        '-i',
        'public/opening-voice.ogg',
        '-filter_complex',
        '[1:a]volume=0.8[m];[2:a]pan=stereo|c0=c0|c1=c0[v];[m][v]amix=inputs=2:normalize=0,alimiter=limit=0.93:level=0:latency=1[out]',
        '-map',
        '0:v',
        '-map',
        '[out]',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-threads',
        '6',
        '-crf',
        '18',
        '-maxrate',
        '15M',
        '-bufsize',
        '18M',
        '-pix_fmt',
        'yuv420p',
        '-colorspace',
        'bt709',
        '-vf',
        'scale=in_range=full:out_range=tv:out_color_matrix=bt709',
        '-c:a',
        'aac',
        '-b:a',
        '224k',
        '-ar',
        '48000',
        '-t',
        '45',
        '-movflags',
        '+faststart',
        'docs/recordings/phase-10-intro.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const done = once(ff, 'close')
    for (let i = 0; i < 1350; i++) {
      const data = await frame(i / 30)
      if (i % 150 === 0) console.log('frame', i)
      if (!ff.stdin.write(data)) await once(ff.stdin, 'drain')
    }
    ff.stdin.end()
    if ((await done)[0]) throw Error('Encoder failed')
  }
} finally {
  await browser.close()
}
