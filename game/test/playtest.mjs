// A whole family round with controllers only: two pads, simultaneous turns, a
// disconnect in mid-charge, three holes, the scorecard and a rematch.
import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.env.CAPTURE
if (out) mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    offline: true,
    // Small frames keep software rendering quick. SIZE=1280x800 for captures.
    viewport: Object.fromEntries(
      (process.env.SIZE || '640x400')
        .split('x')
        .map((v, i) => [['width', 'height'][i], Number(v)]),
    ),
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => e.type() === 'error' && errors.push(e.text()))
  await page.evaluate(() => {
    window.requestAnimationFrame = (f) => (window.tick = f)
    // Game, HUD and input run in full. Pixels are only drawn for a capture, and
    // then also while a course loads, because loading bakes its shading.
    window.paint = false
    for (const name of ['drawArrays', 'drawElements']) {
      const draw = WebGL2RenderingContext.prototype[name]
      WebGL2RenderingContext.prototype[name] = function (...args) {
        if (window.paint) draw.apply(this, args)
      }
    }
    window.pads = [0, 1].map((index) => ({
      index,
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
    }))
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => window.pads,
    })
    // Press per pad, then run frames. Only the harness clock moves the game.
    window.frames = (keys, ms, n = 1) => {
      keys.forEach((ks, i) =>
        window.pads[i]?.buttons.forEach((b, k) => (b.pressed = ks.includes(k))),
      )
      while (n--) window.tick((window.time += ms))
    }
  })
  await page.setContent(readFileSync('Grand-Terrace.html', 'utf8'))
  await page.waitForSelector('#course h2')
  await page.evaluate(() => (window.time = performance.now()))
  const frames = (a = [], b = [], ms = 50, n = 1) =>
    page.evaluate(([k, ms, n]) => window.frames(k, ms, n), [[a, b], ms, n])
  const tap = async (key, pad = 0) => {
    await frames(...(pad ? [[], [key]] : [[key], []]))
    await frames()
  }
  const text = (s) => page.textContent(s)
  const paint = (on) =>
    page.evaluate((on) => (window.paint = on), Boolean(on && out))
  const shot = async (name) => {
    if (!out) return
    await paint(true)
    await frames([], [], 0)
    await page.screenshot({ path: `${out}/${name}.png` })
    await paint(false)
  }
  // The stick that points a shot along the world angle a.
  const stick = (pad, a) =>
    page.evaluate(
      ([pad, a]) => {
        const x = (Math.cos(a) - Math.sin(a)) / 2,
          y = (0.619 * (Math.cos(a) + Math.sin(a))) / 2,
          k = 0.95 / Math.hypot(x, y)
        window.pads[pad].axes = [x * k, y * k]
      },
      [pad, a],
    )
  await frames([], [], 50, 2)
  // Setup: two players, simultaneous.
  await tap(13)
  await tap(15)
  assert.equal(await text('[data-row="0"].selected'), '2P')
  await tap(13)
  await tap(13)
  await tap(15)
  assert.equal(await text('[data-row="2"].selected'), 'Simultaneous')
  await paint(true)
  await tap(0)
  await paint(false)
  await frames([], [], 200, 5)
  assert.equal(await page.locator('#actions > div').count(), 2)

  // Unplugging a pad in mid-charge must not fire anybody's shot.
  await frames([0], [0], 100, 4)
  assert.equal(await page.locator('#meters div').count(), 2)
  await page.evaluate(() => {
    const [lost] = window.pads.splice(1, 1)
    const e = new Event('gamepaddisconnected')
    e.gamepad = lost
    window.dispatchEvent(e)
    window.lost = lost
  })
  await frames([], [], 100, 2)
  assert.match(await text('#scores'), /P1 · 0.*P2 · 0/)
  assert.equal(await page.locator('#meters div').count(), 0)
  await page.evaluate(() => window.pads.push(window.lost))

  // Aim by hole, close enough that shots meet the obstacles.
  const aims = [
    [0, -0.7, -0.15, -1.2, -0.3, 0.5, -0.9, 0.1],
    [-0.45, 0, 0.3, -0.2, -1, 0.6, -0.4, 0],
    [-1.1, 0, 0.1, -0.3, 0.4, -0.8, 0, -0.2],
  ]
  const shouts = new Set()
  async function playHole(index) {
    for (let turn = 0; turn < 9; turn++) {
      if (await page.evaluate(() => document.querySelector('#modal').open))
        return turn
      await stick(0, aims[index][turn % 8])
      await stick(1, aims[index][(turn + 3) % 8])
      await frames([], [])
      await frames([0], [0], 110, 5 + (turn % 3))
      await frames([], [], 60)
      // One hops, the other uses the chosen power.
      await frames([0], [2], 60)
      if (turn === 1) await shot(`hole${index + 1}-play`)
      const seen = await page.evaluate(() => {
        const words = []
        for (let i = 0; i < 90; i++) {
          window.frames([[], []], 200)
          words.push(document.querySelector('#notice').textContent)
          const ready = [
            ...document.querySelectorAll('#actions button:not(#hop)'),
          ].every((b) => !b.disabled)
          if (document.querySelector('#modal').open) break
          if (i > 4 && ready && !words.at(-1)) break
        }
        return words
      })
      assert.ok(seen.length < 90, 'the turn ended')
      seen.forEach((w) => shouts.add(w))
    }
    assert.fail('the hole never ended')
  }
  for (let hole = 0; hole < 3; hole++) {
    const turns = await playHole(hole)
    const card = await text('#modal')
    assert.match(card, hole < 2 ? /complete/ : /Round complete/)
    console.log(`Hole ${hole + 1}: scorecard after ${turns} turns`)
    if (hole === 2) await shot('scorecard')
    await paint(true)
    await tap(0)
    await frames([], [], 200, 4)
    await paint(false)
    await frames([], [], 200, 4)
  }
  // Rematch from the menu, still with the pad and the same setup.
  await page.waitForSelector('body:not(.playing) #start')
  assert.equal(await text('[data-row="2"].selected'), 'Simultaneous')
  await tap(0)
  await frames([], [], 200, 5)
  assert.match(await text('#scores'), /P1 · 0.*P2 · 0/)
  assert.match(await text('#hud'), /Morning Poolside/)
  assert.deepEqual(errors, [])
  console.log('Notices seen:', [...shouts].filter(Boolean).join(' | '))
  console.log('Controller-only round, disconnect and rematch passed')
} finally {
  await browser.close()
}
