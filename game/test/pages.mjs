import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const html = readFileSync('pages/index.html')
const requests = []
const server = createServer((req, res) => {
  requests.push(req.url)
  if (req.url !== '/grand-terrace/') {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Permissions-Policy': 'gamepad=()',
  })
  res.end(html)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const url = 'http://127.0.0.1:' + server.address().port + '/grand-terrace/'
  await page.goto(url)
  await page.waitForSelector('#startup', { state: 'detached' })
  assert.match(await page.textContent('#course'), /Morning Poolside/)
  await page.tap('#start')
  await page.waitForSelector('#scores span')
  await page.waitForFunction(
    () => !document.querySelector('#notice').textContent,
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, ['/grand-terrace/'])
  console.log(
    'Mobile-sized project URL loaded, no extra requests, touch start succeeded with gamepad permission denied',
  )
} finally {
  await browser.close()
  server.close()
}
