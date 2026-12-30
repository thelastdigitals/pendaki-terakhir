const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict'),
  path = require('node:path')
;(async () => {
  let b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await b.newPage({ viewport: { width: 1200, height: 720 } })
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
    page.setDefaultTimeout(8000)
    await page.addInitScript(() => {
      window.requestAnimationFrame = (f) => {
        if (f.name === 'loop') return
        window.f = f
      }
    })
    await page.goto('file:///' + path.resolve('test.html').replaceAll('\\', '/'))
    const act = (v) => page.evaluate((v) => dev.action(v), v),
      click = (v) =>
        page.evaluate((v) => {
          let b =
            document.querySelector('#overlay [data-a="' + v + '"]') ||
            document.querySelector('main [data-a="' + v + '"]')
          if (!b) throw Error('no ' + v)
          b.click()
        }, v),
      key = (k) => page.keyboard.press(k),
      ev = (f) => page.evaluate(f),
      step = (n) => page.evaluate((n) => dev.step(n), n),
      auto = async () => {
        await key('r')
        return ev(() => {
          dev.advance()
          let g = dev.g
          return [
            Math.round(g.s * 100) / 100,
            dev.state,
            g.cp,
            g.haunt && g.haunt.range,
            Math.round(g.sec),
          ]
        })
      },
      snap = async (name) => {
        await ev(() => dev.render())
        await page.waitForTimeout(450)
        await page.screenshot({ path: name + '.png', timeout: 25000 })
      }
    await page.waitForSelector('#name', { state: 'attached' })
    await ev(() => {
      let e = document.querySelector('#name')
      e.value = 'Dewi'
      e.dispatchEvent(new Event('input'))
    })
    await click('start')
    await click('story:0')
    await snap('plan')
    await click('char')
    await click('pack')
    await snap('pack')
    await click('go')
    await snap('base')
    await page.keyboard.down('w')
    await step(7)
    await page.keyboard.up('w')
    assert((await ev(() => dev.g.s)) > 1)
    await key('f')
    assert.equal(await ev(() => dev.g.light), false)
    await key('f')
    console.log('report', await auto())
    await key('e')
    await click('report')
    await key('b')
    await click('use:water')
    await key('b')
    await key('m')
    await snap('map')
    await key('m')
    await key('j')
    await key('j')
    await key('Escape')
    await click('help')
    await click('resume')
    console.log('pos 1', await auto())
    assert.equal(await ev(() => dev.g.cp), 1)
    await key('e')
    await click('resume')
    await page.reload()
    await page.waitForSelector('[data-a="continue"]', { state: 'attached' })
    await click('continue')
    assert.equal(await ev(() => dev.g.cp), 1)
    await key('r')
    await step(270)
    await snap('forest')
    await ev(() => dev.advance())
    console.log('ghost1', await ev(() => dev.g.haunt))
    await snap('ghost')
    await step(21)
    assert((await ev(() => dev.g.haunt.range)) < 12)
    await key('f')
    await step(32)
    assert.equal(await ev(() => dev.g.haunt), null)
    await key('f')
    console.log('pos 2', await auto())
    await step(34)
    await snap('pos2')
    await key('p')
    await key('p')
    await key('e')
    await click('buy:water')
    await click('cat')
    await snap('shop')
    assert.equal(await page.locator('#overlay svg.itemArt').count(), 5)
    await click('resume')
    console.log('friend', await auto())
    await key('e')
    await click('give:water')
    await click('resume')
    console.log('ghost2', await auto())
    await step(114)
    assert.equal(await ev(() => dev.g.hp), 64)
    console.log('pos 3', await auto())
    await key('p')
    await key('e')
    await click('buy:battery')
    await click('resume')
    await key('b')
    await click('use:battery')
    await click('use:noodle')
    await click('use:coffee')
    await click('use:water')
    await key('b')
    console.log('ghost3', await auto())
    await key('f')
    await step(32)
    await key('f')
    console.log('flower', await auto())
    await key('p')
    console.log('camp', await auto())
    await key('e')
    for (let j = 0; j < 3; j++) await click('pitch')
    await click('enter')
    await key('e')
    await click('rest')
    await step(40)
    await snap('camp')
    console.log('summit', await auto())
    await step(88)
    await snap('sun')
    await key('p')
    await click('results')
    await snap('results')
    await click('journal')
    await ev(() => {
      let el = document.querySelector('.content')
      el.scrollTop = document.querySelector('.gallery').offsetTop - el.offsetTop - 100
    })
    await snap('journal')
    await click('album')
    assert.equal(await page.locator('.albumCard').count(), 6)
    await snap('album')
    await click('print:1')
    await snap('print')
    const [download] = await Promise.all([page.waitForEvent('download'), click('download')])
    assert.match(download.suggestedFilename(), /Prau-Puncak-Prau-.*\.jpg$/)
    const file = require('fs').readFileSync(await download.path())
    assert(file.length > 1000 && file.readUInt16BE(0) === 0xffd8)
    await key('ArrowRight')
    await key('Escape')
    await key('Escape')
    assert.equal(await ev(() => dev.state[1]), 'journal')
    console.log(await ev(() => [dev.g.notes, dev.stats, dev.g.cash, dev.g.minute, dev.g.name]))
    assert.equal(await ev(() => Object.keys(dev.g.photos).length), 5)
    assert.equal(await ev(() => dev.stats.badges.length), 7)
    await click('close')
    await click('again')
    await click('close')
    await page.reload()
    await page.waitForSelector('#name', { state: 'attached' })
    assert.equal(await ev(() => dev.stats.badges.length), 7)
    assert.equal(await ev(() => !!localStorage.getItem('pt4.save')), false)
    await click('album')
    assert.equal(await page.locator('.albumCard').count(), 6)
    await click('close')
    console.log('DONE errors', errors.length)
    assert.equal(errors.length, 0)
  } finally {
    await b.close()
  }
})()
