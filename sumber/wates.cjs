const { chromium } = require('playwright-core'),
  path = require('path'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    let page = await b.newPage({ viewport: { width: 1024, height: 620 } }),
      errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0))
    await page.goto('file:///' + path.resolve('test.html').replaceAll('\\', '/'))
    await page.waitForSelector('#name', { state: 'attached' })
    const act = (x) => page.evaluate((x) => dev.action(x), x),
      ev = (f) => page.evaluate(f),
      seq = async (...a) => {
        for (let x of a) await act(x)
      }
    await seq('start', 'story:0', 'route:2', 'rain:1', 'char', 'pick:3', 'pack', 'gear:raincoat', 'go')
    await page.keyboard.down('w')
    await ev(() => dev.step(100))
    await page.keyboard.up('w')
    assert.equal(await ev(() => dev.g.s), 10.65)
    await act('auto')
    await ev(() => dev.advance())
    assert((await ev(() => dev.g.s)) < 4)
    await seq('interact', 'report', 'auto')
    await ev(() => dev.step(65))
    await page.keyboard.down('a')
    await ev(() => dev.step(5))
    await page.keyboard.up('a')
    assert.equal(await ev(() => dev.state[2]), false)
    await seq('pause', 'center')
    assert.equal(await ev(() => dev.g.off), 0)
    await act('auto')
    await ev(() => dev.advance())
    console.log('at cp', await ev(() => dev.g.cp))
    await ev(() => dev.step(19000))
    assert.equal(await ev(() => dev.state[1]), 'evac')
    await act('evac')
    assert.equal(await ev(() => dev.g.cp), 1)
    console.log('evac ok', await ev(() => [dev.g.hp, dev.g.heat, dev.g.s]))
    await seq(
      'pause',
      'home',
      'start',
      'story:0',
      'route:2',
      'rain:0',
      'char',
      'pick:1',
      'pack',
      'go',
      'auto',
    )
    await ev(() => dev.advance())
    await seq('interact', 'report', 'auto')
    await ev(() => {
      dev.step(820)
      dev.world.render(dev.g, 1, 2)
    })
    await page.screenshot({ path: 'woods.png' })
    console.log('frame', await ev(() => dev.world.r.info.render))
    await ev(() => dev.advance())
    for (let i = 0; i < 12 && (await ev(() => dev.state[0] === 'play')); i++) {
      await act('auto')
      await ev(() => dev.advance())
      console.log(
        'stop',
        await ev(() => [dev.state, dev.g.s, dev.g.cp, dev.g.hp, dev.g.heat, dev.g.water, dev.g.sec]),
      )
      if (await ev(() => dev.g.haunt != null)) {
        if (await ev(() => dev.g.light)) await act('light')
        await ev(() => dev.step(35))
        if (await ev(() => dev.g.bat > 0)) await act('light')
      }
      if (await ev(() => dev.g.cp === 3 && dev.g.inv.noodle > 0)) {
        await seq('inventory', 'use:noodle', 'use:water', 'use:power', 'resume')
      }
    }
    assert.equal(await ev(() => dev.state[0]), 'end')
    assert.equal(await ev(() => dev.g.seen.length), 3)
    await ev(() => {
      dev.step(136)
      dev.render()
    })
    console.log('result', await ev(() => [dev.state, dev.stats, dev.g.minute]))
    await seq('again', 'char', 'pick:3', 'pack', 'go')
    console.log('new light', await ev(() => dev.world.spot.distance))
    assert.equal(await ev(() => dev.world.spot.distance), 38)
    console.log(errors)
    assert.equal(errors.length, 0)
  } finally {
    await b.close()
  }
})()
