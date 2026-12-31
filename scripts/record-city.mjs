// A loop and the next crossing, played with keys and drag events. PHASE7=1 captures continuous play.
// Capture the DOM HUD as well as WebGL and sample the game's Web Audio graph.
import { chromium } from 'playwright-core'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
const scratch = await mkdtemp('docs/recordings/.capture-')
const immersion = process.env.PHASE7 === '1'
const dir = immersion ? 'docs/screenshots/phase-7' : 'docs/screenshots/phase-6'
const shots = new Map(
  immersion
    ? [
        [48, 'greeting'],
        [226, 'conversation'],
        [400, 'clocks'],
        [610, 'overview'],
        [796, 'badge'],
        [964, 'notice'],
        [1300, 'broadcast'],
        [1486, 'shelter'],
        [1700, 'phones'],
        [2050, 'rush'],
        [2300, 'exit'],
        [2420, 'door'],
        [2660, 'drive'],
        [2780, 'brakes'],
        [3050, 'cover'],
        [3510, 'last-warning'],
        [3660, 'impact'],
        [3920, 'rewind'],
        [4350, 'restored'],
        [5060, 'crosswalk'],
        [5200, 'traffic'],
      ]
    : [
        [30, 'park'],
        [192, 'benches'],
        [1350, 'warning'],
        [1530, 'sky'],
        [2010, 'panic'],
        [2270, 'gate'],
        [2400, 'crossing'],
        [2660, 'drive'],
        [2780, 'traffic'],
        [3530, 'fire'],
        [3670, 'impact'],
        [3920, 'rewind'],
        [4350, 'restored'],
        [5050, 'zebra'],
        [5170, 'turn'],
        [5240, 'sedans'],
      ],
)
const spans = immersion
  ? [[0, 89]]
  : [
      [0, 5],
      [20, 26],
      [32, 41],
      [42, 47],
      [58, 73],
      [84, 89],
    ]
const ticks = spans.flatMap(([a, b]) => Array.from({ length: (b - a) * 30 }, (_, i) => a * 60 + i * 2 + 2))
try {
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(
    async ({ n, immersion }) => {
      const { Ambience } = await import('/src/core/Ambience.ts')
      const {
        control: c,
        game: { clock: l },
        life,
        vehicle,
        comet,
        physics: p,
        render,
        advance,
        audio,
        renderer,
      } = review
      const ctx = new OfflineAudioContext(immersion ? 2 : 1, n * 1600, 48000)
      const offline = new Ambience()
      const engine = offline.connect(ctx)
      await Promise.all([offline.voices.ready, audio.voices.ready])
      if (immersion && !offline.voices.bank) throw Error('Speech bank unavailable')
      let tick = 0,
        time = 0,
        sound = false
      audio.cue = (kind, speed) => {
        if (sound) offline.play(ctx, time, kind, speed)
      }
      for (const method of ['door', 'ignite', 'stop', 'update']) {
        audio.motor[method] = (...args) => {
          if (sound) engine[method](...args, time)
        }
      }
      const held = new Set()
      function keys(...codes) {
        for (const code of held)
          if (!codes.includes(code)) {
            dispatchEvent(new KeyboardEvent('keyup', { code }))
            held.delete(code)
          }
        for (const code of codes)
          if (!held.has(code)) {
            dispatchEvent(new KeyboardEvent('keydown', { code }))
            held.add(code)
          }
      }
      function look(yaw) {
        const d = yaw - c.desired.x
        document.dispatchEvent(
          new MouseEvent('mousemove', {
            buttons: 1,
            movementX: Math.round(-Math.atan2(Math.sin(d), Math.cos(d)) / 0.00222),
          }),
        )
      }
      const path = [
        [4.35, 4.38],
        [4.35, -4.3],
        [0, -14],
        [0, -19.5],
      ]
      let point = 0
      function follow(path) {
        const [x, z] = path[point]
        const dx = x - p.feet.x,
          dz = z - p.feet.z,
          d = Math.hypot(dx, dz)
        const yaw = Math.atan2(-dx, -dz)
        const end = point === path.length - 1
        look(yaw)
        if (d < (end ? 0.55 : 1.17)) {
          point++
          keys()
        } else if (Math.cos(yaw - c.yaw) > 0.68) keys('KeyW', ...(!end || d > 1.7 ? ['ShiftLeft'] : []))
        else keys()
      }
      const corner = [
        [4.35, 4.38],
        [4.35, -4.3],
        [17, -17],
        [16.6, -19],
      ]
      function play() {
        const t = tick / 60
        if (immersion && (tick === 552 || tick === 676)) {
          dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' }))
          dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyM' }))
        }
        if (immersion && t < 15) {
          const u = Math.min(1, Math.max(0, (t - 0.75) / 2.5))
          const v = Math.min(1, Math.max(0, (t - 9.8) / 4.8))
          look((-1.18 * (1 - Math.cos(Math.PI * u))) / 2 + (0.95 * (1 - Math.cos(Math.PI * v))) / 2)
        } else if (t >= 73) {
          if (tick === 73 * 60) point = 0
          if (point < corner.length) follow(corner)
          else {
            keys()
            look(-0.45 + 0.95 * Math.max(0, Math.min(1, (t - 85) / 4)))
          }
        } else if (t < 5) {
          look((-0.98 * (1 - Math.cos((Math.PI * t) / 5))) / 2)
        } else if (t < 34) {
          look(immersion && t > 26 ? Math.min(0.96, (t - 26) * 0.4) : t < 24 ? -0.36 : 0)
          keys(...(t >= 24 && t < 26 ? ['KeyL'] : []))
        } else if (point < path.length) {
          follow(path)
        } else if (t < 40.5) {
          look(0)
          keys()
        } else if (tick === 2430) {
          if (document.querySelector('#interact').hidden) throw Error('Missed door')
          keys('KeyE')
        } else if (t < 42.5) keys()
        else if (t < 50 && c.mode === 'driving') {
          const { x, z } = comet.root.position
          const speed = vehicle.drive.speed
          const diff = Math.atan2(z + 26, Math.max(8, speed * 0.68)) + vehicle.drive.yaw
          if (-x + (speed * speed) / 36 > 92) keys(...(speed > 0.4 ? ['KeyS'] : []))
          else keys('KeyW', ...(diff > 0.018 ? ['KeyD'] : diff < -0.018 ? ['KeyA'] : []))
        } else keys()
      }
      window.advanceTo = (end) => {
        while (tick < end) {
          sound = tick >= end - 2
          play()
          advance(1 / 60)
          tick++
          if (sound) {
            if (immersion) {
              renderer.camera.updateMatrixWorld()
              offline.voices.update(life, l, renderer.camera, review.effects.prefs, time)
            }
            offline.street.update(life, l, renderer.camera.position, time)
            offline.warnings.update(l, time)
            offline.levels(renderer.camera.position, time)
            time += 1 / 60
          }
        }
        render(0)
        return [
          l.phase,
          l.number,
          c.mode,
          ...(c.mode === 'driving' ? comet.root.position : p.feet).toArray().map((v) => v.toFixed(1)),
        ]
      }
      window.samples = async () => {
        const mix = await ctx.startRendering()
        const left = mix.getChannelData(0)
        const interleaved = immersion ? new Float32Array(left.length * 2) : left
        if (immersion) {
          const right = mix.getChannelData(1)
          for (let i = 0; i < left.length; i++) {
            interleaved[2 * i] = left[i]
            interleaved[2 * i + 1] = right[i]
          }
        }
        const data = new Uint8Array(interleaved.buffer)
        let out = ''
        for (let i = 0; i < data.length; i += 16384)
          out += String.fromCharCode(...data.subarray(i, i + 16384))
        return btoa(out)
      }
    },
    { n: ticks.length, immersion },
  )
  const enc = process.env.STILLS
    ? null
    : spawn(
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
          immersion ? '22' : '20',
          '-pix_fmt',
          'yuv420p',
          scratch + '/run.mp4',
        ],
        { stdio: ['pipe', 'inherit', 'inherit'] },
      )
  const done = enc && once(enc, 'close')
  try {
    for (const tick of enc ? ticks : shots.keys()) {
      const state = await page.evaluate((t) => advanceTo(t), tick)
      const frame = await page.screenshot({ type: 'jpeg', quality: 94 })
      if (immersion && tick % 600 === 0) console.log('seconds', tick / 60)
      if (shots.has(tick)) {
        console.log(tick, shots.get(tick), state)
        await writeFile(dir + '/' + shots.get(tick) + '.jpg', frame)
      }
      if (tick === 2660) assert.equal(state[2], 'driving')
      if (tick === 4350) assert.equal(state[1], 2)
      if (enc && !enc.stdin.write(frame)) await once(enc.stdin, 'drain')
    }
  } finally {
    enc?.stdin.end()
  }
  assert.deepEqual(errors, [])
  if (done) {
    assert.equal((await done)[0], 0)
    await writeFile(scratch + '/run.f32', Buffer.from(await page.evaluate(() => samples()), 'base64'))
    execFileSync('ffmpeg', [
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
      immersion ? '2' : '1',
      '-i',
      scratch + '/run.f32',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '144k',
      '-movflags',
      '+faststart',
      immersion ? 'docs/recordings/phase-7.mp4' : 'docs/recordings/phase-6.mp4',
    ])
  }
} finally {
  await browser.close()
  await rm(scratch, { recursive: true, force: true })
}
