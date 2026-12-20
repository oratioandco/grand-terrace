// Package the same offline game from either Windows or Linux, including executable
// permissions for SteamOS when the build host uses a Windows filesystem.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { unzipSync, zipSync } from 'fflate'
import { create } from 'tar'
const target = process.argv[2]
const linux = target === 'linux'
if (!linux && target !== 'win32') throw Error('Choose linux or win32')
const version = '45.8.2'
// From electron@45.8.2/checksums.json in the published npm package.
const expected = linux
  ? 'fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3'
  : '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
const hash = (data) => createHash('sha256').update(data).digest('hex')
const file = 'electron-v' + version + '-' + target + '-x64.zip'
const cached = join('release', 'cache', file)
mkdirSync(dirname(cached), { recursive: true })
const work = mkdtempSync(join('release', 'stage-'))
const root = 'Grand-Terrace'
const output = 'Grand-Terrace-' + (linux ? 'SteamDeck.tar.gz' : 'Windows.zip')
const executable = linux ? 'Grand Terrace' : 'Grand Terrace.exe'
try {
  if (!existsSync(cached)) {
    const download = join(work, file)
    execFileSync(
      'curl',
      [
        '--fail',
        '--location',
        '--proto',
        '=https',
        '--proto-redir',
        '=https',
        '--retry',
        '3',
        '--output',
        download,
        'https://github.com/electron/electron/releases/download/v' +
          version +
          '/' +
          file,
      ],
      { stdio: 'inherit' },
    )
    if (hash(readFileSync(download)) !== expected)
      throw Error('Unexpected Electron download digest')
    renameSync(download, cached)
  }
  const runtime = readFileSync(cached)
  if (hash(runtime) !== expected)
    throw Error('Bad runtime checksum. Remove ' + cached + ' and retry.')
  const files = unzipSync(runtime)
  files[executable] = files[linux ? 'electron' : 'electron.exe']
  delete files[linux ? 'electron' : 'electron.exe']
  delete files['resources/default_app.asar']
  files['resources/app/main.cjs'] = readFileSync('desktop/main.cjs')
  files['resources/app/game.html'] = readFileSync('Grand-Terrace.html')
  files['resources/app/package.json'] = Buffer.from(
    JSON.stringify({
      name: 'grand-terrace',
      productName: 'Grand Terrace',
      main: 'main.cjs',
      version: '0.1.0',
    }),
  )
  files['PLAY.txt'] = readFileSync('desktop/PLAY.txt')
  const artifact = join(work, output)
  if (linux) {
    for (const [name, data] of Object.entries(files)) {
      if (name.endsWith('/')) continue
      const dest = join(work, root, name)
      mkdirSync(dirname(dest), { recursive: true })
      writeFileSync(dest, data)
    }
    await create(
      {
        file: artifact,
        cwd: work,
        portable: true,
        noMtime: true,
        gzip: { level: 6 },
        onWriteEntry(entry) {
          entry.mode =
            entry.type === 'Directory' ||
            [executable, 'chrome_crashpad_handler', 'chrome-sandbox'].includes(
              entry.path.split('/').pop(),
            )
              ? 0o755
              : 0o644
        },
      },
      [root],
    )
  } else writeFileSync(artifact, zipSync({ [root]: files }, { level: 5 }))
  const checksum = hash(readFileSync(artifact)) + '  ' + output + '\n'
  renameSync(artifact, join('release', output))
  writeFileSync(join('release', output + '.sha256'), checksum)
  console.log('Built release/' + output + '\n' + checksum)
} finally {
  rmSync(work, { recursive: true, force: true })
}
