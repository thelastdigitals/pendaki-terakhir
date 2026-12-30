const { spawn } = require('node:child_process'),
  { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
;(async () => {
  const server = spawn(process.execPath, ['host.cjs', '--local'], { windowsHide: true })
  let b,
    errors = []
  try {
    const url = await new Promise((ok, fail) => {
      let line = ''
      server.stdout.on('data', (d) => {
        line += d
        let m = line.match(/http:\/\/127\.0\.0\.1:\d+\/\?regu=[a-f0-9]{12}/)
        if (m) ok(m[0])
      })
      server.on('exit', () => fail(Error('server stopped')))
      server.stderr.on('data', (d) => fail(Error(String(d))))
    })
    b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
    async function open(name) {
      let p = await b.newPage({ viewport: { width: 816, height: 480 } })
      p.setDefaultTimeout(45000)
      await p.addInitScript(() =>
        localStorage.setItem('pt4.opts', JSON.stringify({ quality: 0, sound: false })),
      )
      p.on('pageerror', (e) => {
        console.log('pageerr', e)
        errors.push(e.message)
      })
      p.on('console', (e) => {
        if (e.type() === 'error') errors.push(e.text())
      })
      await p.goto(url)
      await p.waitForSelector('#name')
      await p.fill('#name', name)
      await click(p, 'start')
      await click(p, 'char')
      await click(p, 'pack')
      await click(p, 'go')
      await p.waitForSelector('#mates')
      return p
    }
    const click = (p, s) =>
      p.evaluate((s) => {
        let el =
          document.querySelector('#overlay [data-a="' + s + '"]') ||
          document.querySelector('main [data-a="' + s + '"]')
        if (!el) throw Error(s)
        el.click()
      }, s)
    const count = (p) =>
      p.waitForFunction(() => document.querySelector('#mates')?.innerText === 'Regu 2/4')
    let a = await open('Galih'),
      c = await open('Ajeng')
    await count(a)
    await count(c)
    console.log(
      'joined',
      await a.locator('#mates').textContent(),
      await c.locator('#mates').textContent(),
    )
    await click(a, 'auto')
    await a.waitForSelector('[data-a=interact]')
    await click(a, 'interact')
    await click(a, 'report')
    await click(a, 'auto')
    await a.waitForFunction(() =>
      document.querySelector('#objective').innerText.includes('Jembatan angin'),
    )
    await click(c, 'party')
    let content = await c.locator('#overlay').innerText()
    console.log(content)
    assert(content.includes('Galih'))
    await click(c, 'ping')
    await a.waitForFunction(() => document.querySelector('#toast').innerText.includes('Ajeng'))
    console.log('ping', await a.locator('#toast').innerText())
    await click(a, 'auto')
    await click(a, 'party')
    await click(a, 'boost')
    await c.waitForFunction(() => document.querySelector('#toast').innerText.includes('Galih'))
    console.log('boost', await c.locator('#toast').innerText())
    await c.screenshot({ path: 'regu.png' })
    // Dua klien tambahan di konteks Chromium terpisah. Satu server, empat pemilik simpanan.
    let d = await open('Dika')
    let e = await open('Sari')
    const room = [a, c, d, e]
    await Promise.all(
      room.map((page) =>
        page.waitForFunction(() => document.querySelector('#mates')?.innerText === 'Regu 4/4'),
      ),
    )
    console.log('4/4 joined')
    const seenJump = c.waitForResponse(async (r) => {
      if (!r.url().includes('/regu/') || r.status() !== 200) return false
      try {
        return (await r.json()).peers?.some((p) => p.name === 'Sari' && p.lift > 0.02)
      } catch {
        return false
      }
    })
    await click(e, 'jump')
    await seenJump
    await click(c, 'party')
    const roster = await c.locator('#overlay').innerText()
    for (const name of ['Galih', 'Ajeng', 'Dika', 'Sari']) assert(roster.includes(name))
    await c.screenshot({ path: 'regu4.png' })
    await click(c, 'ping')
    await d.waitForFunction(() => document.querySelector('#toast').innerText.includes('Ajeng'))
    for (let page of [e, d]) {
      await click(page, 'pause')
      await click(page, 'home')
      await page.close()
    }
    await click(c, 'pause')
    await click(c, 'home')
    await a.waitForFunction(() => document.querySelector('#mates').innerText === 'Regu 1/4')
    assert.equal(errors.length, 0)
    console.log('LAN PASS')
  } finally {
    if (b) await b.close()
    server.kill()
  }
})()
