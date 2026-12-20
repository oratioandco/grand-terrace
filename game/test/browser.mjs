import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 896, height: 600 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  await page.goto(process.env.URL || 'http://localhost:3000')
  await page.waitForSelector('#course h2')
  await page.click('#start')
  await page.waitForFunction(
    () =>
      document.querySelector('#actions button') &&
      !document.querySelector('#notice').textContent,
  )
  const mouse = page.mouse
  // The follow view places the tee at 26.5% width and 40.5% height.
  await mouse.move(237, 243)
  await mouse.down()
  await mouse.move(150, 209)
  await page.waitForSelector('#meters div')
  await mouse.move(237, 243)
  await mouse.up()
  assert.match(await page.innerText('#scores'), /· 0/)
  await mouse.down()
  await mouse.move(142, 194)
  await mouse.up()
  await page.waitForFunction(() =>
    document.querySelector('#scores').textContent.includes('· 1'),
  )
  await page.keyboard.press('r')
  await page.waitForFunction(() =>
    document.querySelector('#scores').textContent.includes('· 0'),
  )
  await page.click('#home')
  await page.click('#next')
  await page.waitForSelector('text=High-Noon Cabana Terrace')
  await page.click('#next')
  await page.waitForSelector('text=Golden Botanical Court')
  await page.click('text=Terrace Bocce')
  await page.click('text=2P')
  await page.click('#start')
  await page.waitForSelector('text=Launch the jack')
  assert.equal(await page.locator('#scores span').count(), 2)
  assert.deepEqual(errors, [])
  console.log(
    'Passed pointer cancel, launch, reset, course selection and two-player Bocce setup',
  )
} finally {
  await browser.close()
}
