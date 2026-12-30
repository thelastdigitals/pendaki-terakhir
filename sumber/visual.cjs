const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    const errors = []
    page.on('console', (e) => {
      if (e.type() === 'error') {
        errors.push(e.text())
        console.log(e.text().slice(0, 600))
      }
    })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('external')
    })
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0))
    await page.goto(pathToFileURL('test.html').href)
    await page.waitForSelector('#name', { state: 'attached' })
    const ms = await page.evaluate(() => performance.now())
    console.log('Menu ms', ms)
    await page.evaluate(() => {
      for (let action of ['start', 'char', 'pack', 'go']) dev.action(action)
      dev.render()
    })
    await page.waitForTimeout(450)
    await page.screenshot({ path: 'u5.png', animations: 'disabled', timeout: 45000 })
    await page.setViewportSize({ width: 844, height: 390 })
    await page.evaluate(() => {
      dev.g.rain = true
      dev.world.resize(1)
      dev.render()
    })
    await page.waitForTimeout(400)
    await page.screenshot({ path: 'rain23.png', animations: 'disabled' })
    const stats = []
    for (const quality of [2, 1, 0]) {
      const entry = await page.evaluate((q) => {
        const w = dev.world,
          r = w.r,
          gl = r.getContext()
        w.resize(q)
        dev.render()
        const sync = () => gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
        sync()
        const start = performance.now()
        for (let i = 0; i < 4; i++) {
          w.turn = 0.02 * i
          w.render(dev.g, i / 30, 1 / 30)
          sync()
        }
        return {
          quality: q,
          msPerFrame: Math.round((performance.now() - start) / 4),
          triangles: r.info.render.triangles,
          calls: r.info.render.calls,
          textures: r.info.memory.textures,
          heap: Math.round(performance.memory?.usedJSHeapSize / 1048576),
        }
      }, quality)
      stats.push(entry)
      console.log(entry)
      if (quality === 2) await page.screenshot({ path: 'high23.png', animations: 'disabled' })
    }
    assert(stats[2].triangles < stats[1].triangles)
    assert.equal(errors.length, 0)
    console.log('VISUAL PASS')
  } finally {
    await browser.close()
  }
})()
