import { _electron as electron } from 'playwright'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'
const executablePath = resolve(
  process.argv[2] || 'release/Grand-Terrace/Grand Terrace',
)
const app = await electron.launch({
  executablePath,
  args: process.env.SOFTWARE_GL
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : [],
  timeout: 60000,
})
try {
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(60000)
  await page.waitForSelector('body.desktop #start')
  await page.waitForSelector('#startup', { state: 'detached' })
  assert.ok(page.url().startsWith('file:'))
  console.log(
    'Offline app',
    await page.evaluate(() => [innerWidth, innerHeight]),
  )
  const shot = async (label) => {
    if (process.env.CAPTURE)
      await page.screenshot({
        path: resolve(process.env.CAPTURE, label + '.png'),
      })
  }
  await shot('Menu')
  // Feed the same Gamepad API snapshots read by the packaged app every frame.
  await page.evaluate(() => {
    window.pad = {
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      axes: [0, 0],
      index: 0,
    }
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [window.pad],
    })
  })
  const frame = (...keys) =>
    page.evaluate(
      (keys) =>
        new Promise((resolve) => {
          window.pad.buttons.forEach((b, i) => (b.pressed = keys.includes(i)))
          requestAnimationFrame(() => resolve(true))
        }),
      keys,
    )
  const tap = async (key) => {
    await frame(key)
    await frame()
  }
  const text = (selector) => page.textContent(selector)
  await tap(13)
  await tap(15)
  assert.equal(await text('[data-row="0"].selected'), '2P')
  await tap(14)
  await tap(0)
  await page.waitForFunction(
    () =>
      document.querySelector('#hop') &&
      !document.querySelector('#notice').textContent,
  )
  await shot('Tee')
  await frame(0)
  await frame(0, 1)
  await frame()
  assert.match(await text('#scores'), /· 0/)
  await tap(2)
  assert.equal(await text('#actions .selected'), 'Anchor')
  await tap(3)
  assert.equal(await page.getAttribute('#map', 'aria-pressed'), 'true')
  await frame(0)
  await page.waitForSelector('#meters div')
  await frame(0)
  await frame()
  assert.match(await text('#scores'), /· 1/)
  await tap(0)
  assert.equal(await page.isDisabled('#hop'), true)
  await tap(9)
  await page.waitForSelector('dialog[open].pause')
  await shot('Pause')
  assert.equal(await text('dialog :focus'), 'Resume')
  await tap(13)
  await tap(13)
  assert.equal(await text('dialog :focus'), 'Restart hole')
  await tap(0)
  await page.waitForFunction(() =>
    document.querySelector('#scores').textContent.includes('· 0'),
  )
  await tap(9)
  await tap(12)
  await tap(12)
  assert.equal(await text('dialog :focus'), 'Main menu')
  await tap(0)
  await page.waitForSelector('body:not(.playing) #start')
  await tap(2)
  assert.match(await text('#course'), /Alpine Lodge/)
  await shot('Winter')
  await tap(1)
  assert.equal(await text('dialog :focus'), 'Quit game')
  assert.deepEqual(errors, [])
  console.log(
    'Gamepad setup, cancel, power, map, shot, hop, pause, restart, return, winter and exit focus passed',
  )
  const closed = app.waitForEvent('close', { timeout: 15000 })
  await frame(0).catch(() => {})
  await closed
  console.log('Controller exit passed')
} finally {
  await app.close().catch(() => {})
}
