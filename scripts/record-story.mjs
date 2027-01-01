// DOM + WebGL with game sound mixed at the corresponding simulation ticks.
import { once } from 'node:events'
import { execFileSync, spawn } from 'node:child_process'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { session } from '../tests/phase-8/browser.mjs'
import { storyRoutes } from '../tests/phase-8/routes.mjs'

const output = 'docs/screenshots/phase-8'
const ranges = {
  family: [[0, 58]],
  sacrifice: [[20, 55]],
  second: [
    [12, 16],
    [24, 30],
    [68, 76],
    [92, 109],
    [166, 190],
  ],
}
async function audioTrack({ id, frames }) {
  const { Ambience } = await import('/src/core/Ambience.ts')
  const {
    audio,
    life,
    game,
    renderer,
    effects: { prefs },
  } = review
  const ctx = new OfflineAudioContext(2, 1600 * frames, 48000)
  const offline = new Ambience()
  offline.connect(ctx)
  await Promise.all([offline.voices.ready, offline.narration.ready])
  if (!offline.narration.bank || !offline.voices.bank) throw Error('No dialogue')
  let tick = 0,
    at = 0,
    audible = false
  audio.cue = (kind, speed) => {
    if (audible) offline.play(ctx, at, kind, speed)
  }
  window.runStory(id)
  window.toTick = (end) => {
    let shot
    if (end > tick + 2 && tick) {
      offline.narration.stop(at)
      offline.voices.stop(at)
    }
    while (tick < end) {
      audible = tick >= end - 2
      const info = window.stepStory()
      if (info?.shot && info.shot !== 'done') shot = info.shot
      tick++
      if (!audible) continue
      if (tick === end) review.render(0)
      renderer.camera.updateMatrixWorld()
      if (game.story.line) offline.voices.stop(at)
      if (!offline.narration.update(game.story, prefs, at))
        offline.voices.update(life, game.clock, renderer.camera, prefs, at)
      offline.street.update(life, game.clock, renderer.camera.position, at)
      offline.warnings.update(game.clock, at)
      offline.levels(renderer.camera.position, at)
      at += 1 / 60
    }
    return { shot, ending: game.clock.ending, finished: game.clock.finished }
  }
  window.mix = async () => {
    const buffer = await ctx.startRendering()
    const data = new Float32Array(2 * buffer.length)
    for (let side = 0; side < 2; side++) {
      const channel = buffer.getChannelData(side)
      for (let j = 0; j < channel.length; j++) data[2 * j + side] = channel[j]
    }
    let out = ''
    const bytes = new Uint8Array(data.buffer)
    for (let i = 0; i < bytes.length; i += 16384) out += String.fromCharCode(...bytes.subarray(i, i + 16384))
    return btoa(out)
  }
}
await mkdir(output, { recursive: true })
for (const id of process.argv.slice(2)) {
  await session(
    async (page) => {
      const frames = ranges[id].flatMap(([a, b]) =>
        Array.from({ length: 30 * (b - a) }, (_, i) => 60 * a + 2 * i + 2),
      )
      const scratch = await mkdtemp('docs/recordings/.phase8-')
      try {
        await page.evaluate(storyRoutes, { glance: true })
        await page.evaluate(audioTrack, { id, frames: frames.length })
        const pipe = spawn(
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
            '-crf',
            '22',
            '-preset',
            'veryfast',
            '-pix_fmt',
            'yuv420p',
            scratch + '/frames.mp4',
          ],
          { stdio: ['pipe', 'inherit', 'inherit'] },
        )
        const finished = once(pipe, 'close')
        let state
        try {
          for (const tick of frames) {
            state = await page.evaluate((t) => window.toTick(t), tick)
            const jpg = await page.screenshot({ type: 'jpeg', quality: 94 })
            if (
              (state.shot && !(id === 'sacrifice' && ['plot', 'course', 'ready'].includes(state.shot))) ||
              tick === frames.at(-1)
            ) {
              console.log(id, tick, state)
              await writeFile(output + '/' + (state.shot || id) + '.jpg', jpg)
            }
            if (!pipe.stdin.write(jpg)) await once(pipe.stdin, 'drain')
          }
        } finally {
          pipe.stdin.end()
        }
        assert.equal((await finished)[0], 0)
        assert.equal(state.ending, id)
        assert.ok(state.finished)
        await writeFile(scratch + '/mix.f32', Buffer.from(await page.evaluate(() => window.mix()), 'base64'))
        execFileSync('ffmpeg', [
          '-loglevel',
          'error',
          '-y',
          '-i',
          scratch + '/frames.mp4',
          '-f',
          'f32le',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-i',
          scratch + '/mix.f32',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-af',
          'volume=-4dB',
          '-b:a',
          '144k',
          '-movflags',
          '+faststart',
          'docs/recordings/phase-8-' + id + '.mp4',
        ])
      } finally {
        await rm(scratch, { recursive: true, force: true })
      }
    },
    { prior: id === 'sacrifice' },
  )
}
