// Pictures of a beach ball meeting the agave on Morning Poolside: full, losing
// air, flat at rest, flat on its next shot and full again. A stepped clock makes
// two builds comparable: node test/puncture.mjs <page> <folder>
import { chromium } from 'playwright'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const [file = 'Grand-Terrace.html', out = 'scratch/puncture'] =
  process.argv.slice(2)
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
  // Runs frames of 1/60 s until `until` holds for player one's ball.
  const run = (n, until) =>
    page.evaluate(
      ([n, until]) => {
        const test = until && new Function('b', 'return ' + until)
        const b = window.terrace.round.players[0].ball
        let i = 0
        while (i++ < n && !(test && test(b)))
          window.tick((window.time += 50 / 3))
        return i
      },
      [n, until],
    )
  const shoot = (angle, ratio) =>
    page.evaluate(
      ([angle, ratio]) => {
        const r = window.terrace.round
        Object.assign(r.players[0], { angle, ratio })
        r.shoot(r.players[0])
      },
      [angle, ratio],
    )
  const marks = {}
  const shot = async (name) => {
    marks[name] = await page.evaluate(() => {
      const { round, art } = window.terrace
      const b = round.players[0].ball
      return { at: art.screen(b), radius: b.radius, fill: b.fill, air: b.air }
    })
    await page.evaluate(() => {
      window.paint = true
      window.tick(window.time)
    })
    await page.screenshot({ path: `${out}/${name}.png` })
    await page.evaluate(() => (window.paint = false))
  }
  await page.evaluate(() => document.querySelector('#start').click())
  await run(90)
  await page.evaluate(() => {
    const b = window.terrace.round.players[0].ball
    Object.assign(b, { x: 15.6, y: 0.38, z: -0.9 })
    b.safe = { x: b.x, y: b.y, z: b.z }
  })
  await run(120)
  await shot('1-full')
  await shoot(Math.PI, 0.4)
  await run(400, "b.fill === 'flat'")
  await run(12)
  await shot('2-losing-air')
  await run(600, 'b.rest > 0.9')
  await run(30)
  await shot('3-flat')
  await shoot(Math.PI / 2, 0.45)
  await run(30)
  await shot('4-flat-rolling')
  await run(600, 'b.rest > 0.9')
  await run(30)
  await shoot(-Math.PI / 2, 0.3)
  await run(8)
  await shot('5-filling')
  await run(600, 'b.rest > 0.9')
  await run(30)
  await shot('6-full-again')
  writeFileSync(`${out}/marks.json`, JSON.stringify(marks, null, 1))
  console.log(
    errors.length
      ? errors
      : `Captured ${Object.keys(marks).length} frames in ${out}`,
  )
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
