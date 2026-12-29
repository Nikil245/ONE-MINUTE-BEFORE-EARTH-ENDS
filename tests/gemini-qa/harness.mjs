// Shared Playwright harness for independent T-60 regression testing.
// Isolated under tests/gemini-qa/; does not modify production code or assets.
import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export const DEFAULT_URL = process.env.T60_URL || 'http://127.0.0.1:5173/'
export const DEFAULT_PREVIEW_URL = process.env.T60_PREVIEW_URL || 'http://127.0.0.1:4173/'
export const CHROME_PATH = process.env.CHROME || '/usr/bin/google-chrome'

export async function launchBrowser(extraArgs = []) {
  const args = [
    '--enable-gpu',
    '--use-gl=angle',
    '--use-angle=gl',
    '--ignore-gpu-blocklist',
    ...extraArgs,
  ]
  return chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args,
  })
}

export async function createSession(browser, { viewport = { width: 1440, height: 900 } } = {}) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const telemetry = {
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    failedResponses: [],
    failedRequests: [],
    externalRequests: [],
  }

  page.on('console', (msg) => {
    if (msg.type() === 'error') telemetry.consoleErrors.push(msg.text())
    else if (msg.type() === 'warning') telemetry.consoleWarnings.push(msg.text())
  })
  page.on('pageerror', (err) => {
    telemetry.pageErrors.push(err?.stack || err?.message || String(err))
  })
  page.on('response', (res) => {
    const reqUrl = res.url()
    if (!res.ok() && res.status() >= 400) {
      telemetry.failedResponses.push({ url: reqUrl, status: res.status() })
    }
    if (
      reqUrl.startsWith('http') &&
      !reqUrl.startsWith('http://127.0.0.1') &&
      !reqUrl.startsWith('http://localhost')
    ) {
      telemetry.externalRequests.push(reqUrl)
    }
  })
  page.on('requestfailed', (req) => {
    telemetry.failedRequests.push({
      url: req.url(),
      reason: req.failure()?.errorText || 'unknown',
    })
  })

  return { context, page, telemetry }
}

export async function getEnvironmentInfo(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas?.getContext('webgl2')
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info')
    const renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unavailable'
    const vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : 'unavailable'
    const isSoftware = /swiftshader|llvmpipe|softpipe|mesa offscreen|basic render/i.test(
      String(renderer),
    )
    const resources = performance.getEntriesByType('resource').map((r) => r.name)
    return {
      userAgent: navigator.userAgent,
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      webglRenderer: renderer,
      webglVendor: vendor,
      renderPath: isSoftware ? 'software-headless' : 'hardware-accelerated-headless',
      hasDisjointTimerQuery: Boolean(gl?.getExtension('EXT_disjoint_timer_query_webgl2')),
      hasReviewHook: typeof window.review !== 'undefined',
      loadedAssetCount: resources.filter((n) => /\.(jpg|glb|woff2?)($|\?)/i.test(n)).length,
    }
  })
}

export async function enterCityAndSkipIntro(page, url = DEFAULT_URL) {
  const t0 = Date.now()
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#enter:visible', { timeout: 25000 })
  const readyMs = Date.now() - t0
  await page.locator('#enter').click()
  await page.waitForTimeout(250)
  await page.keyboard.press('Space')
  await page.waitForFunction(
    () => typeof window.review === 'undefined' || window.review.control.mode === 'walk',
    null,
    { timeout: 5000 },
  )
  await page.waitForTimeout(150)
  return { readyMs }
}

export function createSuite(name) {
  const results = []
  return {
    name,
    results,
    async test(id, title, fn) {
      const started = Date.now()
      try {
        const details = await fn()
        const durationMs = Date.now() - started
        results.push({ id, title, status: 'PASS', durationMs, details: details ?? null })
        console.log(`  [PASS] ${id} ${title} (${durationMs} ms)`)
      } catch (err) {
        const durationMs = Date.now() - started
        const message = err?.message || String(err)
        results.push({ id, title, status: 'FAIL', durationMs, error: message })
        console.error(`  [FAIL] ${id} ${title} (${durationMs} ms): ${message}`)
      }
    },
    skip(id, title, reason) {
      results.push({ id, title, status: 'SKIP', durationMs: 0, reason })
      console.log(`  [SKIP] ${id} ${title}: ${reason}`)
    },
    summary() {
      const passed = results.filter((r) => r.status === 'PASS').length
      const failed = results.filter((r) => r.status === 'FAIL').length
      const skipped = results.filter((r) => r.status === 'SKIP').length
      return { name, total: results.length, passed, failed, skipped, results }
    },
  }
}

export async function writeJsonReport(path, payload) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify(payload, null, 2) + '\n', 'utf8')
}

