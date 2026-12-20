const { app, BrowserWindow, Menu, session } = require('electron')
const path = require('node:path')
app.setName('Grand Terrace')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
let game
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)
  const local = session.defaultSession
  local.setPermissionRequestHandler((_contents, _permission, done) =>
    done(false),
  )
  local.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_details, done) => done({ cancel: true }),
  )
  game = new BrowserWindow({
    title: 'Grand Terrace',
    backgroundColor: '#edeae2',
    width: 1280,
    height: 800,
    fullscreen: !process.argv.includes('--windowed'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  })
  game.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  game.webContents.on('will-navigate', (e) => e.preventDefault())
  game.webContents.on('before-input-event', (event, key) => {
    if (key.type === 'keyDown' && key.key === 'F11' && !key.isAutoRepeat) {
      event.preventDefault()
      game.setFullScreen(!game.isFullScreen())
    }
  })
  await game.loadFile(path.join(__dirname, 'game.html'), {
    query: { desktop: '1' },
  })
})
app.on('window-all-closed', () => app.quit())
