const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
    const errors = []
    p.on('pageerror', (e) => {
      console.log(e)
      errors.push(e.message)
    })
    p.setDefaultTimeout(7000)
    const ev = (f) => p.evaluate(f),
      key = (k) => p.keyboard.press(k)
    const click = (a) =>
      p.evaluate((a) => {
        let el =
          document.querySelector('#overlay [data-a="' + a + '"]') ||
          document.querySelector('main [data-a="' + a + '"]')
        if (!el) throw Error(a)
        el.click()
      }, a)
    const snap = async (name) => {
      await ev(() => {
        if (window.dev) dev.render()
      })
      await p.waitForTimeout(460)
      await p.screenshot({ path: name + '.png', animations: 'disabled', timeout: 20000 })
    }
    const step = (n) => p.evaluate((n) => dev.step(n), n)
    const waitFor = (fn) => p.waitForFunction(fn, null, { polling: 50 })
    const motion = () => ev(() => ({ ...dev.input.motion, sta: dev.g.sta, hp: dev.g.hp }))
    let oldSave
    if (process.env.PRAU_PREVIOUS) {
      const previous = await b.newPage()
      await previous.goto(pathToFileURL(process.env.PRAU_PREVIOUS).href)
      await previous.waitForSelector('#name')
      await previous.fill('#name', 'Arga')
      for (const a of ['start', 'route:2', 'mode:0', 'char', 'pick:1', 'pack', 'go'])
        await previous.evaluate((a) => document.querySelector('[data-a="' + a + '"]').click(), a)
      await previous.waitForSelector('#hud')
      oldSave = await previous.evaluate(() => localStorage.getItem('pt4.save'))
      assert.equal(JSON.parse(oldSave).current.name, 'Arga')
      await previous.close()
    }
    await p.addInitScript(() => {
      window.requestAnimationFrame = () => 0
    })
    await p.goto(pathToFileURL('test.html').href)
    await p.waitForSelector('#name', { state: 'attached' })
    if (oldSave) {
      await p.evaluate((save) => localStorage.setItem('pt4.save', save), oldSave)
      await p.reload()
      await p.waitForSelector('[data-a=continue]', { state: 'attached' })
      await click('continue')
      const saved = JSON.parse(oldSave).current
      delete saved.inv.pole
      for (const k of [
        'name',
        'inv',
        'route',
        'story',
        'char',
        'horror',
        'rain',
        'clues',
        'paths',
        'done',
        'cp',
        'notes',
        's',
        'hp',
        'sta',
      ])
        assert.deepEqual(await p.evaluate((k) => dev.g[k], k), saved[k], k)
      await key('Escape')
      await click('home')
      console.log('Migrasi simpanan lolos', process.env.PRAU_PREVIOUS)
    }
    await p.fill('#name', 'Ayu')
    await key('Space')
    await key('ControlLeft')
    assert.equal(await p.inputValue('#name'), 'Ayu ')
    await snap('u1')
    await click('start')
    await click('route:0')
    await click('mode:1')
    await snap('u2')
    await click('char')
    await snap('u3')
    await click('pack')
    await snap('u4')
    assert.equal(await p.locator('.pack .itemArt').count(), 13)
    assert.equal(await p.locator('[data-a="gear:pole"]').count(), 0)
    await click('gearBook')
    await snap('guidebook')
    await key('Escape')
    await click('kit')
    await click('gear:tent')
    assert.match(await p.locator('.gearHint').innerText(), /Tenda/)
    await click('gear:tent')
    await click('go')
    await snap('u5')
    const original = await motion()
    await key('Space')
    assert.equal((await motion()).sta, original.sta - 3)
    await step(3)
    let mid = await motion()
    assert(mid.height > 0.65 && mid.height < 1)
    await key('Space')
    assert.deepEqual(await motion(), mid)
    await snap('jump')
    await key('Escape')
    await snap('u6')
    await key('Space')
    await step(6)
    assert.deepEqual(await motion(), mid)
    await click('resume')
    await step(4)
    assert((await motion()).landing > 0)
    assert((await motion()).grounded)
    assert.equal((await motion()).hp, original.hp)
    await ev(() => {
      dev.g.sta = 2
      dev.step(0)
    })
    await key('Space')
    assert.equal((await motion()).sta, 2)
    assert((await motion()).grounded)
    assert.match(await p.locator('#toast').innerText(), /Stamina/)
    await ev(() => {
      dev.g.sta = 21
      dev.g.food = 20
      dev.g.water = 22
    })
    await step(1)
    assert((await p.locator('#meterBox .low').count()) >= 3)
    await key('b')
    await snap('u7')
    await click('bagTab:gear')
    await snap('equip')
    assert(await p.locator('.bagRows [data-item="tent"]').count())
    assert.equal(await p.locator('[data-a^="use:"]').count(), 0)
    await click('bagTab:supply')
    await click('use:water')
    assert((await ev(() => dev.g.water)) > 50)
    await key('b')
    const locked = () =>
      ev(() => [
        dev.input.isCameraLocked,
        document.pointerLockElement === document.querySelector('#world'),
        document.querySelector('#hud').classList.contains('freeLook'),
      ])
    for (const ctrl of ['ControlLeft', 'ControlRight']) {
      await key(ctrl)
      await p.waitForTimeout(300)
      console.log(ctrl, await locked(), await p.locator('#toast').innerText())
      assert.deepEqual(await locked(), [true, true, true])
      const yaw = await ev(() => dev.world.turn)
      await ev(() =>
        document.dispatchEvent(new MouseEvent('mousemove', { movementX: 200, movementY: 100 })),
      )
      await step(1)
      assert((await ev(() => dev.world.turn)) > yaw + 0.2)
      assert((await ev(() => dev.world.pitch)) > 0.05)
      if (ctrl === 'ControlLeft') await key(ctrl)
      else await key('m')
      await waitFor(() => !document.pointerLockElement)
      assert.deepEqual(await locked(), [false, false, false])
    }
    await key('Escape')
    for (const k of ['b', 'j', 'Escape', 'v']) {
      await key('ControlLeft')
      await waitFor(() => dev.input.isCameraLocked)
      await key(k)
      await waitFor(() => !document.pointerLockElement)
      assert.deepEqual(await locked(), [false, false, false])
      if (await ev(() => !!dev.state[1])) await key('Escape')
    }
    await ev(() => {
      dev.world.turn = 0
      dev.world.pitch = 0
      document.querySelector('#world').requestPointerLock = () => Promise.reject(Error('blocked'))
    })
    await key('ControlRight')
    assert.deepEqual(await locked(), [false, false, false])
    assert.match(await p.locator('#toast').innerText(), /diblokir/)
    for (const button of ['right', 'middle']) {
      await p.mouse.move(700, 325)
      await p.mouse.down({ button })
      let yaw = await ev(() => dev.world.turn)
      await p.mouse.move(683, 330)
      await p.mouse.up({ button })
      assert((await ev(() => dev.world.turn)) > yaw)
    }
    await ev(() => {
      dev.world.turn = 0
      dev.world.pitch = 0
      dev.g.sta = 90
    })
    await key('r')
    await ev(() => dev.advance())
    await key('e')
    await click('report')
    await key('r')
    await ev(() => dev.advance())
    await click('rope')
    await step(250)
    await key('r')
    await ev(() => dev.advance())
    assert.equal(await ev(() => dev.g.cp), 1)
    await key('r')
    await step(24)
    await key('Space')
    await step(3)
    assert((await motion()).height > 0)
    await step(7)
    assert((await motion()).grounded)
    assert.equal((await motion()).y, await ev(() => dev.tr.ground(dev.g.s, dev.g.off)))
    await key('m')
    await snap('u8')
    await key('Escape')
    await key('Escape')
    await click('home')
    await snap('u1')
    assert.deepEqual(errors, [])
    console.log('Uji kontrol dan kamera selesai')
  } finally {
    await b.close()
  }
})()
