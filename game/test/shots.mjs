// Captures every course at the Steam Deck size with a stepped clock, so two
// builds can be compared frame for frame. Name courses to capture only those:
// node test/shots.mjs <page> <folder> [hole1 hole2 hole3 winter]
import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
const [file = 'Grand-Terrace.html', out = 'scratch/shots', ...only] =
  process.argv.slice(2)
const wanted = (name) => !only.length || only.includes(name)
let count = 0
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 800 },
  })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => e.type() === 'error' && errors.push(e.text()))
  await page.evaluate(() => {
    window.requestAnimationFrame = (f) => (window.tick = f)
  })
  await page.setContent(readFileSync(file, 'utf8'))
  await page.waitForSelector('#course h2')
  await page.evaluate(() => (window.time = performance.now()))
  const advance = (ms, n = 1) =>
    page.evaluate(
      ([ms, n]) => {
        while (n--) window.tick((window.time += ms))
      },
      [ms, n],
    )
  const click = (s) =>
    page.evaluate((s) => document.querySelector(s).click(), s)
  const shot = (name) => (
    count++,
    page.screenshot({ path: `${out}/${name}.png` })
  )
  await advance(100)
  if (wanted('menu')) await shot('menu')
  for (const name of ['hole1', 'hole2', 'hole3', 'winter']) {
    if (name === 'winter') await click('#season')
    if (!wanted(name)) {
      if (name !== 'winter') await click('#next')
      continue
    }
    await click('#start')
    await advance(200, 5)
    await shot(name + '-tee')
    await click('#map')
    await advance(200, 6)
    await shot(name + '-map')
    await click('#home')
    if (name !== 'winter') await click('#next')
    await advance(50)
  }
  console.log(errors.length ? errors : `Captured ${count} frames in ${out}`)
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
