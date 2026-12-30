const { chromium } = require('playwright-core'),
  path = require('path'),
  assert = require('node:assert/strict')
;(async () => {
  let b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await b.newPage({ viewport: { width: 1440, height: 850 } })
    let errors = []
    page.on('pageerror', (e) => {
      console.log('ERROR', e)
      errors.push(e)
    })
    page.on('console', (e) => {
      if (e.type() === 'error') {
        console.log(e.text())
        errors.push(e.text())
      }
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
    let url = 'file:///' + path.resolve('../outputs/Pendaki Terakhir.html').replaceAll('\\', '/')
    await page.goto(url)
    const wait = (ms) => page.waitForTimeout(ms),
      shot = async (n) => {
        await wait(550)
        await page.screenshot({ path: n + '.png' })
      },
      click = async (s) =>
        page
          .locator('[data-a="' + s + '"]')
          .last()
          .click(),
      key = (k) => page.keyboard.press(k)
    await page.waitForSelector('#name')
    assert(await page.evaluate(() => !('dev' in window)))
    await shot('main')
    await page.fill('#name', 'Ayu')
    await click('start')
    await click('char')
    await click('pack')
    await click('go')
    await key('r')
    await page.waitForSelector('[data-a=interact]')
    await key('e')
    await click('report')
    await key('r')
    await wait(1500)
    console.log(await page.locator('#hud').innerText())
    await key('Escape')
    await click('home')
    await page.reload()
    await page.waitForSelector('[data-a=continue]')
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('continue')
    await click('continue')
    await shot('live')
    await page.setViewportSize({ width: 844, height: 390 })
    await shot('live2')
    await key('v')
    await key('c')
    await page.mouse.wheel(0, -165)
    await wait(350)
    await key('p')
    await click('album')
    await click('print:0')
    assert(await page.locator('.photoView img').evaluate((el) => el.naturalWidth > 0))
    await shot('realphoto')
    await key('Escape')
    await key('Escape')
    await key('Escape')
    await key('Escape')
    await click('settings')
    await click('quality:0')
    await click('close')
    await click('resume')
    await shot('live3')
    console.log('RELEASE', errors)
    assert.equal(errors.length, 0)
  } finally {
    await b.close()
  }
})()
