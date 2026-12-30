import { chromium, firefox } from 'playwright-core'
import assert from 'node:assert/strict'
const isFirefox = process.env.FIREFOX === '1'
const browser = isFirefox
  ? await firefox.launch({ firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } })
  : await chromium.launch({
      executablePath: process.env.CHROME || '/usr/bin/google-chrome',
      args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
    })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', console.error)
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text())
  })
  await page.goto('http://127.0.0.1:4173/')
  await page.waitForFunction(
    () =>
      !document.querySelector('#enter').hidden ||
      document.querySelector('#stage').textContent.includes('WebGL2'),
  )
  assert.ok(await page.locator('#enter').isVisible(), await page.locator('#stage').textContent())
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.keyboard.press('F2')
  await page.keyboard.press('F3')
  await page.waitForTimeout(520)
  assert.equal(await page.evaluate(() => typeof window.review), 'undefined')
  assert.ok(await page.locator('#debug').isHidden())
  assert.doesNotMatch(await page.locator('#hint').textContent(), /Free camera/)
  await page.keyboard.press('j')
  assert.equal(await page.locator('#shelf .unknown').count(), 4)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1200)
  assert.ok(await page.locator('dialog').isHidden())
  assert.match(await page.locator('#clock strong').innerText(), /^00:/)
  console.log('PASS production', browser.version(), await page.locator('#clock strong').innerText())
} finally {
  await browser.close()
}
