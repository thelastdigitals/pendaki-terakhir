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
    await click('char')
    await click('pack')
    await click('go')
    const autoLog = async (label) => {
      let state = await auto()
      console.log(label, state)
      return state
    }
    const button = async (label) => {
      assert(
        await page.locator('#overlay [data-a="' + label + '"]').count(),
        label + ' not found ' + (await page.locator('#overlay').innerText()),
      )
      await click(label)
    }
    await autoLog('guard')
    await key('e')
    await button('report')
    await autoLog('bridge')
    await snap('bridge')
    await button('balance')
    await step(54)
    assert.equal(await ev(() => dev.state[1]), 'bridge')
    await button('balance')
    await step(19)
    await key('Escape')
    assert.equal(await ev(() => dev.state[1]), 'pause')
    await button('resume')
    await snap('beam')
    await ev(() => {
      for (let j = 0; j < 440 && dev.g.crossing && !dev.state[1]; j++) {
        let x = dev.g.crossing.x,
          code = x > 0.19 ? 'KeyA' : x < -0.19 ? 'KeyD' : ''
        if (code) window.dispatchEvent(new KeyboardEvent('keydown', { code }))
        dev.step(1)
        if (code) window.dispatchEvent(new KeyboardEvent('keyup', { code }))
      }
    })
    assert(await ev(() => dev.g.crossed))
    await autoLog('pos1')
    await autoLog('fork0')
    await snap('fork')
    await button('resume')
    await step(10)
    assert.equal(await ev(() => dev.state[1]), '')
    await snap('sign')
    await key('e')
    await button('fork:-1')
    await autoLog('ticket')
    await button('event:ticket')
    await page.reload()
    await page.waitForSelector('[data-a="continue"]', { state: 'attached' })
    await click('continue')
    assert.equal(await ev(() => dev.g.paths[0]), -1)
    async function ghost() {
      assert(await ev(() => !!dev.g.haunt))
      await key('f')
      await step(32)
      await key('f')
    }
    await autoLog('ghost1')
    await ghost()
    await autoLog('guide')
    await button('resume')
    await snap('guide')
    await key('e')
    await button('event:guide')
    await autoLog('pos2')
    await autoLog('dita')
    await autoLog('storm')
    await button('event:wait')
    await autoLog('ghost2')
    await ghost()
    await autoLog('pos3')
    await autoLog('fork1')
    await button('fork:1')
    await autoLog('receiver')
    await button('receiver')
    await snap('rx')
    await key('Escape')
    await button('receiver')
    await page.setViewportSize({ width: 740, height: 340 })
    await snap('rxsmall')
    await button('dial:1')
    await button('dial:-1')
    assert(await page.locator('[data-a="lockSignal"]').isDisabled())
    for (let i = 0; i < 8; i++) await key('ArrowRight')
    assert.equal(await ev(() => dev.g.channel), 147)
    await snap('mlocked')
    await page.setViewportSize({ width: 1200, height: 720 })
    await snap('locked')
    await button('lockSignal')
    assert(await ev(() => [7, 8].every((i) => dev.stats.badges.includes(i))))
    await autoLog('ghost3')
    await ghost()
    await autoLog('flower')
    await autoLog('camp')
    await key('e')
    await button('stove')
    await button('boil')
    await button('boil')
    await button('boil')
    assert.equal(await ev(() => dev.g.inv.noodle), 0)
    for (let j = 0; j < 3; j++) await button('pitch')
    await button('enter')
    await step(4)
    await snap('inside')
    await key('e')
    await button('rest')
    await autoLog('fork2')
    await button('fork:-1')
    await autoLog('lost')
    await button('lost')
    assert.equal(await ev(() => dev.g.finale), 1)
    await button('retry')
    await autoLog('fork2 again')
    await button('fork:1')
    await autoLog('Nisa')
    await snap('nisa')
    await button('secret')
    await autoLog('summit')
    await step(87)
    await snap('secret')
    assert.equal(await ev(() => dev.g.finale), 2)
    await step(48)
    await snap('secretresult')
    await button('again')
    await button('mode:0')
    await button('rain:1')
    await button('char')
    await button('pack')
    await button('go')
    await autoLog('guard')
    await key('e')
    await button('report')
    await autoLog('bridge2')
    const now = await ev(() => dev.g.minute)
    await button('rope')
    assert.equal(await ev(() => dev.g.minute), now + 5)
    await step(160)
    assert(await ev(() => dev.g.crossed))
    await key('r')
    await ev(() => {
      for (let i = 0; i < 1300 && dev.g.s < dev.tr.end * 0.147 - 3; i++) dev.step(1)
    })
    await page.keyboard.down('Shift')
    await ev(() => dev.advance())
    assert(await ev(() => dev.g.slip > 0))
    await page.keyboard.up('Shift')
    await step(20)
    await autoLog('pos1')
    for (let a of [
      'fork:1',
      'event:ticket',
      'event:skip',
      '',
      '',
      'event:push',
      '',
      'fork:-1',
      'event:receiver',
      '',
      '',
      'fork:1',
      'savefriend',
      '',
    ]) {
      await autoLog(a)
      if (a) await button(a)
    }
    assert.equal(await ev(() => dev.g.finale), 0)
    console.log(await ev(() => [dev.state, dev.stats.ends, dev.g.called]))
    assert.equal(await ev(() => dev.stats.ends.length), 3)
    assert.equal(errors.length, 0)
  } finally {
    await b.close()
  }
})()
