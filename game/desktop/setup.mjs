// Run from a fresh clone. Never deploy to a store or modify a Steam library here.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
if (process.versions.node.split('.')[0] !== '24')
  throw Error('Use Node.js 24 LTS for this checkout.')
const windows = process.platform === 'win32'
function run(bin, ...args) {
  const child = spawnSync(bin, args, { stdio: 'inherit' })
  if (child.error) throw child.error
  if (child.status !== 0) throw Error(bin + ' ' + args.join(' ') + ' failed')
}
function npm(...args) {
  if (windows) run('cmd.exe', '/d', '/c', 'npm.cmd', ...args)
  else run('npm', ...args)
}
run('curl', '--version')
npm('ci', '--no-fund', '--no-audit')
npm('test')
npm('run', 'offline')
for (const target of ['linux', 'win32']) {
  run(process.execPath, 'desktop/package.mjs', target)
  const file = resolve(
    'release/Grand-Terrace-' +
      (target === 'linux' ? 'SteamDeck.tar.gz' : 'Windows.zip'),
  )
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  const digest = hash.digest('hex')
  if (!readFileSync(file + '.sha256', 'utf8').startsWith(digest + '  '))
    throw Error('Archive verification failed')
  console.log(file, digest)
}
console.log('For live editing, run npm run dev from ' + process.cwd())
