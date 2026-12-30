const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true })
    p.setDefaultTimeout(16000)
    let errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await p.addInitScript(() => (window.requestAnimationFrame = () => 0))
    await p.goto(pathToFileURL('test.html').href)
    const wait = (sel) => p.waitForSelector(sel, { state: 'attached' })
    await wait('#name')
    const click = async (...steps) => {
      for (let a of steps)
        await p.evaluate((a) => {
          const el =
            document.querySelector('#overlay [data-a="' + a + '"]') ||
            document.querySelector('main [data-a="' + a + '"]')
          if (!el) throw Error(a)
          el.click()
        }, a)
    }
    await p.evaluate(() => {
      const el = document.querySelector('#name')
      el.value = 'Intan'
      el.dispatchEvent(new Event('input'))
    })
    await click('start', 'route:1', 'char', 'pick:3', 'pack', 'go')
    await p.evaluate(() => {
      dev.render()
      dev.action('auto')
      dev.advance()
    })
    await click('interact', 'report', 'auto')
    await p.evaluate(() => dev.advance())
    await click('rope')
    await p.evaluate(() => dev.step(10))
    await click('pause', 'home', 'settings')
    const getBackup = async () => {
      const dl = p.waitForEvent('download')
      await click('exportRun')
      const buffer = fs.readFileSync(await (await dl).path())
      return JSON.parse(buffer.toString())
    }
    const data = await getBackup()
    const file = (d) =>
      p.setInputFiles('#restoreFile', {
        name: 'prau.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(d)),
      })
    assert(data.save.current.crossing)
    console.log('Isi sebelum impor', Object.keys(data.save.current), data.save.current.crossing)
    const bad = structuredClone(data)
    bad.save.current.route = -1
    await file(bad)
    await wait('#toast.on')
    assert.equal(await p.evaluate(() => dev.state[1]), 'settings')
    await file(data)
    await wait('[data-a=restoreRun]')
    await click('settings')
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('pt4.save')))
    assert.deepEqual(await read(), data.save)
    await click('reset', 'erase', 'settings')
    assert.equal(await read(), null)
    await file(data)
    await wait('[data-a=restoreRun]')
    await p.screenshot({ path: 'import.png', animations: 'disabled' })
    await click('restoreRun')
    assert.deepEqual(await read(), data.save)
    await p.reload()
    await wait('[data-a=continue]')
    await click('continue')
    assert.equal(await p.evaluate(() => dev.g.name), 'Intan')
    assert.equal(await p.evaluate(() => dev.g.route), 1)
    await click('resume')
    await p.evaluate(() => dev.step(120))
    await click('finder', 'take')
    await p.keyboard.press('Escape')
    if (await p.evaluate(() => dev.state[1] === 'finder')) await p.keyboard.press('Escape')
    await click('pause', 'home', 'settings')
    const post = await getBackup()
    assert(post.album.length)
    await file(post)
    await wait('[data-a=restoreRun]')
    await click('restoreRun')
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('pt4.album'))), post.album)
    assert.deepEqual(errors, [])
    console.log('Backup PASS')
  } finally {
    await b.close()
  }
})()
