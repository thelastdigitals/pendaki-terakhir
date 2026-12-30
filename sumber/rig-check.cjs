const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 650 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0
    })
    await page.goto(pathToFileURL('test.html').href)
    await page.waitForSelector('#name')
    await page.evaluate(() => {
      for (const action of ['start', 'char', 'pack', 'go']) dev.action(action)
      dev.world.turn = 1.28
      dev.render()
    })
    const bones = await page.evaluate(() => {
      const h = dev.world.hero,
        bound = []
      h.o.traverse((o) => {
        if (o.isSkinnedMesh)
          bound.push({
            names: o.skeleton.bones.map((b) => b.name),
            blended: o.geometry.attributes.skinWeight.array.some((w) => w > 0.25 && w < 0.75),
          })
      })
      return {
        bound,
        ankles: h.rig.ankles.map((b) => b.isBone),
        hands: h.rig.wrists.map((b) => b.isBone),
      }
    })
    assert.equal(bones.bound.length, 4)
    assert(bones.bound.every((x) => x.blended))
    assert(bones.ankles.every(Boolean) && bones.hands.every(Boolean))
    const pose = () =>
      page.evaluate(() => {
        const { legs, knees, arms, rig } = dev.world.hero
        return [
          legs[0].rotation.x,
          legs[1].rotation.x,
          knees[0].rotation.x,
          knees[1].rotation.x,
          arms[0].rotation.x,
          arms[1].rotation.x,
          rig.elbows[0].rotation.x,
          rig.elbows[1].rotation.x,
        ]
      })
    async function advance(n, render = true) {
      await page.evaluate(
        ([frames, draw]) => {
          dev.step(frames)
          if (draw) dev.render()
        },
        [n, render],
      )
    }
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await advance(5, false)
    await page.evaluate(() => {
      dev.world.phase = 0
      dev.render()
    })
    const leftStride = await pose()
    await page.screenshot({ path: 'rig-run.png' })
    await page.evaluate(() => {
      dev.world.phase = Math.PI
      dev.render()
    })
    const rightStride = await pose()
    assert(leftStride[0] > leftStride[1] && leftStride[4] < leftStride[5])
    assert(rightStride[0] < rightStride[1] && rightStride[4] > rightStride[5])
    assert(leftStride[6] > 0.85)
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await page.evaluate(() => {
      dev.world.turn = 0
      dev.world.phase = 1
      dev.render()
    })
    // Lompat dengan gerakan A/D, tanpa pemain kedua atau status simpanan khusus.
    for (const key of ['a', 'd']) {
      const before = await page.evaluate(() => ({ x: dev.tr.x(dev.g.s) + dev.g.off, sta: dev.g.sta }))
      await page.keyboard.down(key)
      await page.keyboard.press('Space')
      await advance(3)
      const after = await page.evaluate(() => ({
        x: dev.tr.x(dev.g.s) + dev.g.off,
        height: dev.input.motion.height,
        grounded: dev.input.motion.grounded,
      }))
      assert.equal(after.grounded, false)
      assert(after.height > 0.5)
      assert(key === 'a' ? after.x < before.x : after.x > before.x)
      const jump = await pose()
      assert(Math.abs(jump[0] - jump[1]) > 0.4)
      assert(Math.abs(jump[2] - jump[3]) > 0.1)
      if (key === 'a') {
        await page.evaluate(() => {
          dev.world.turn = 1.16
          dev.render()
        })
        await page.screenshot({ path: 'rig-jump.png' })
        await page.evaluate(() => {
          dev.world.turn = 0
        })
      }
      await page.keyboard.up(key)
      await advance(10)
      assert(await page.evaluate(() => dev.input.motion.grounded))
    }
    assert.deepEqual(errors, [])
    console.log('Rig PASS. Four weighted limbs, opposite arm swings, A/D mid-air, and landing.')
  } finally {
    await browser.close()
  }
})()
