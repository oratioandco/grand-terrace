import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 980, height: 680 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await page.evaluate(() => {
    window.requestAnimationFrame = (f) => (window.tick = f)
    const createGain = AudioContext.prototype.createGain
    const osc = AudioContext.prototype.createOscillator
    window.notes = 0
    AudioContext.prototype.createGain = function () {
      const g = createGain.call(this)
      window.master ??= g
      return g
    }
    AudioContext.prototype.createOscillator = function () {
      window.notes++
      return osc.call(this)
    }
  })
  await page.setContent(readFileSync('Grand-Terrace.html', 'utf8'))
  await page.waitForSelector('#course h2')
  await page.evaluate(() => (window.time = performance.now()))
  const advance = (ms) =>
    page.evaluate((ms) => window.tick((window.time += ms)), ms)
  const click = (selector) =>
    page.evaluate(
      (selector) => document.querySelector(selector).click(),
      selector,
    )
  await advance(100)
  await click('#start')
  for (let i = 0; i < 4; i++) await advance(210)
  await click('#sound')
  assert.equal(await page.evaluate(() => window.master.gain.value), 0)
  await click('#sound')
  assert.equal(await page.evaluate(() => window.master.gain.value), 1)
  assert.equal(await page.textContent('#notice'), '')
  await page.keyboard.down('Space')
  for (let i = 0; i < 3; i++) await advance(198)
  await page.keyboard.up('Space')
  await advance(70)
  await page.keyboard.press('Space')
  await advance(220)
  await advance(150)
  assert.equal(await page.evaluate(() => window.notes), 2)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  await page.keyboard.press('e')
  assert.equal(await page.evaluate(() => window.notes), 3)
  assert.match(await page.innerText('#scores'), /· 1/)
  assert.deepEqual(errors, [])
  await click('#home')
  await click('#season')
  assert.match(await page.innerText('#course'), /Alpine Lodge/)
  await click('#start')
  for (let i = 0; i < 4; i++) await advance(210)
  const size = () => page.innerText('#hud .ball-trait')
  assert.match(await size(), /100%/)
  await page.keyboard.down('Space')
  for (let i = 0; i < 5; i++) await advance(216)
  await page.keyboard.up('Space')
  await advance(180)
  await advance(185)
  assert.match(await size(), /181%/)
  await advance(226)
  await advance(228)
  assert.match(await size(), /61%/)
  await click('#reset')
  await advance(200)
  assert.match(await size(), /100%/)
  await click('#home')
  await click('#season')
  await advance(100)
  assert.match(await page.innerText('#course'), /Morning Poolside/)
  assert.deepEqual(errors, [])
  console.log(
    'Winter menu, growing and shrinking, restart and return to summer passed',
  )
  // Run each procedural cue through Chromium's real offline audio renderer.
  const code = stripTypeScriptTypes(
    readFileSync('engine/audio.ts', 'utf8'),
  ).replace('new AudioContext()', 'new OfflineAudioContext(1,24000,24000)')
  const sounds = await page.evaluate(async (code) => {
    const result = {}
    for (const name of [
      'launch',
      'splash',
      'thump',
      'snow',
      'pack',
      'melt',
      'gust',
      'brass',
      'contact',
      'wall',
      'hop',
      'water',
      'portal',
      'bounce',
      'cup',
      'anchor',
      'float',
      'pop',
      'flat',
      'helium',
      'step',
    ]) {
      const run = new Function(
        'name',
        code.replaceAll('export ', '') +
          ';init();play(name,1);return ctx.startRendering()',
      )
      const rendered = await run(name)
      result[name] = Math.max(...rendered.getChannelData(0).map(Math.abs))
    }
    return result
  }, code)
  for (const [name, peak] of Object.entries(sounds))
    assert.ok(peak > 0.025 && peak < 1, name)
  console.log(
    'Offline launch, hop, Pop, mute and 21 rendered audio cues passed',
  )
} finally {
  await browser.close()
}
