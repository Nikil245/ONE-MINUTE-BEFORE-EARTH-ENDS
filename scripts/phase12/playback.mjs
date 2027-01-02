// Full-speed local decoder test. Chrome's requestVideoFrameCallback exposes
// presentation times for the video that the browser presents to its compositor.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: [
    '--enable-gpu',
    '--use-gl=angle',
    '--use-angle=gl',
    '--ignore-gpu-blocklist',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
  ],
})
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto(pathToFileURL('docs/recordings/t60-official-trailer.mp4').href)
  const report = await page.evaluate(async () => {
    const video = document.querySelector('video')
    video.pause()
    video.currentTime = 0
    const offsets = []
    let last = 0
    const sample = (now, frame) => {
      last = frame.mediaTime
      offsets.push(Math.abs(video.currentTime - last) * 1000)
      if (!video.ended) video.requestVideoFrameCallback(sample)
    }
    video.requestVideoFrameCallback(sample)
    const ended = new Promise((resolve, reject) => {
      video.onended = resolve
      video.onerror = () => reject(new Error(video.error.message))
    })
    const start = performance.now()
    await video.play()
    await ended
    offsets.sort((a, b) => a - b)
    const { totalVideoFrames, droppedVideoFrames } = video.getVideoPlaybackQuality()
    return {
      elapsed: (performance.now() - start) / 1000,
      width: video.videoWidth,
      height: video.videoHeight,
      totalVideoFrames,
      droppedVideoFrames,
      last,
      observations: offsets.length,
      p95ClockDifferenceMs: offsets[Math.floor(0.95 * offsets.length)],
    }
  })
  console.log(report)
} finally {
  await browser.close()
}
