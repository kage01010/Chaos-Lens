const { app, BrowserWindow, Menu, dialog, ipcMain, shell, screen } = require('electron')
const { fork } = require('node:child_process')
const { join, basename } = require('node:path')
const fs = require('node:fs')
let timer
function stage(name, timeout = 60000) {
  clearTimeout(timer)
  if (process.env.CHAOS_LENS_DIAGNOSTICS === '1') console.info('Chaos Lens · ' + name)
  if (timeout) timer = setTimeout(() => failure('CL-1008 · ' + name), timeout)
}
let win,
  worker,
  origin,
  quitting = false
const failure = (code) => {
  if (quitting) return
  clearTimeout(timer)
  dialog.showErrorBox(
    'Chaos Lens · ' + code,
    'Startup or the local service failed. Check your user data folder and available disk space. Your history has not been reset.',
  )
  app.quit()
}
function trusted(frame) {
  return !!origin && frame === win?.webContents.mainFrame && new URL(frame.url).origin === origin
}
async function start() {
  stage('window initialization')
  const home = app.getPath('userData')
  const state = join(home, 'bounds.json')
  const assets = app.isPackaged ? process.resourcesPath : join(__dirname, 'dist', 'resources')
  let started = false
  let bounds = { width: 1420, height: 930 }
  try {
    const prefs = JSON.parse(fs.readFileSync(state, 'utf8'))
    started = prefs.started === true
    const { width, height, x, y } = prefs
    if (
      Number.isInteger(width) &&
      Number.isInteger(height) &&
      width >= 860 &&
      height >= 620 &&
      width <= 8000 &&
      height <= 5000
    )
      bounds =
        Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) < 100000 && Math.abs(y) < 100000
          ? { x, y, width, height }
          : { width, height }
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Cannot restore window size')
  }
  const area = ('x' in bounds ? screen.getDisplayMatching(bounds) : screen.getPrimaryDisplay())
    .workArea
  bounds.width = Math.min(bounds.width, area.width)
  bounds.height = Math.min(bounds.height, area.height)
  if ('x' in bounds) {
    bounds.x = Math.max(area.x, Math.min(bounds.x, area.x + area.width - bounds.width))
    bounds.y = Math.max(area.y, Math.min(bounds.y, area.y + area.height - bounds.height))
  }
  win = new BrowserWindow({
    ...bounds,
    minWidth: Math.min(860, area.width),
    minHeight: Math.min(620, area.height),
    backgroundColor: '#101015',
    title: 'Chaos Lens',
    icon: join(__dirname, 'icon.png'),
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      sandbox: true,
      contextIsolation: true,
      webSecurity: true,
      webviewTag: false,
    },
  })
  const wc = win.webContents
  wc.on('render-process-gone', () => failure('CL-1012 · renderer stopped'))
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.on('will-navigate', (e) => e.preventDefault())
  wc.on('will-attach-webview', (e) => e.preventDefault())
  wc.session.setPermissionRequestHandler((_w, _permission, cb) => cb(false))
  wc.session.setPermissionCheckHandler(() => false)
  wc.session.on('will-download', (event, item, contents) => {
    const url = item.getURL()
    if (
      contents !== wc ||
      !trusted(wc.mainFrame) ||
      !(url.startsWith(origin + '/api/') || url.startsWith('data:application/json'))
    ) {
      event.preventDefault()
      return
    }
    item.setSaveDialogOptions({
      title: 'Export from Chaos Lens',
      defaultPath: join(app.getPath('downloads'), basename(item.getFilename())),
    })
    item.once('done', (_e, status) => {
      if (status === 'interrupted')
        dialog.showErrorBox('CL-1011 · Save failed', 'Check disk space and try another location.')
    })
  })
  ipcMain.handle('directory', async (e) => {
    if (!trusted(e.senderFrame)) throw Error('Local dashboard only')
    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory'],
      title: 'Choose a trusted project',
    })
    return result.filePaths[0] ?? null
  })
  const go = (route) => {
    if (origin) void win.loadURL(origin + '/#' + route).catch(() => failure('CL-1012 · navigation'))
  }
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: 'Chaos Lens',
        submenu: [
          {
            label: 'About Chaos Lens',
            click: () =>
              dialog.showMessageBox(win, {
                message: 'Chaos Lens ' + app.getVersion(),
                detail: 'Local browser reliability lab · Apache-2.0',
              }),
          },
          { label: 'Projects', accelerator: 'CmdOrCtrl+O', click: () => go('projects') },
          { label: 'New experiment', accelerator: 'CmdOrCtrl+N', click: () => go('new') },
          { label: 'Preferences', accelerator: 'CmdOrCtrl+,', click: () => go('settings') },
          { role: 'quit' },
        ],
      },
      { role: 'editMenu' },
      {
        label: 'View',
        submenu: [
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { role: 'togglefullscreen' },
          { label: 'Open data folder', click: () => shell.openPath(home) },
        ],
      },
    ]),
  )
  wc.on('did-navigate-in-page', (_event, url, mainFrame) => {
    if (mainFrame && origin && url.startsWith(origin + '/#') && !url.endsWith('#welcome'))
      started = true
  })
  win.on('close', () => {
    try {
      const { x, y, width, height } = win.getNormalBounds()
      fs.writeFileSync(state, JSON.stringify({ x, y, width, height, started }))
    } catch {
      console.warn('Cannot store window size')
    }
  })
  stage('loading screen')
  await win.loadFile(join(__dirname, 'loading.html'))
  if (quitting || win.isDestroyed()) return
  stage('service startup')
  worker = fork(join(assets, 'service.mjs'), [], {
    cwd: home,
    execArgv: [],
    windowsHide: true,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  })
  worker.once('error', () => failure('CL-1012'))
  worker.once('exit', () => {
    worker = undefined
    if (quitting) app.quit()
    else failure('CL-1012')
  })
  worker.on('message', (m) => {
    if (quitting || win.isDestroyed()) return
    if (m.missing) {
      stage('browser decision', 0)
      const install =
        dialog.showMessageBoxSync(win, {
          type: 'info',
          buttons: ['Install Chromium', 'Continue without Chromium'],
          // Dismissing the prompt must never consent to a browser download.
          cancelId: 1,
          defaultId: 1,
          message: 'Playwright needs its matching Chromium browser.',
          detail:
            'Download the test browser to your user cache now? You can also install it later with npx playwright@1.66.0 install chromium --only-shell.',
        }) === 0
      if (!worker?.connected) return failure('CL-1012')
      // Five minute installer deadline plus the normal service startup budget.
      stage(install ? 'browser installation' : 'dashboard startup', install ? 360000 : 60000)
      worker.send(install ? 'install' : 'skip', (error) => {
        if (error) failure('CL-1012')
      })
      return
    }
    if (m.unavailable) {
      dialog.showErrorBox(
        'CL-1003 · Browser unavailable',
        'Check network access, cache write permissions and disk space. Use npx playwright@1.66.0 install chromium --only-shell and restart.',
      )
      return
    }
    clearTimeout(timer)
    if (quitting) return
    if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(m.url)) return failure(m.issue ?? 'CL-1012')
    stage('dashboard loading')
    origin = m.url
    void win
      .loadURL(origin + (started ? '/#overview' : ''))
      .then(() => stage('dashboard loaded', 0))
      .catch(() => failure('CL-1012 · dashboard loading'))
  })
}
function acquireInstance() {
  try {
    if (app.requestSingleInstanceLock()) return true
    app.quit()
  } catch {
    failure('CL-1012 · instance lock')
  }
  return false
}
if (acquireInstance()) {
  stage('waiting for Electron readiness')
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) {
      win.restore()
      win.focus()
    }
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', (e) => {
    clearTimeout(timer)
    // A failed spawn has no PID and can emit error and close without ever emitting exit.
    if (!worker?.pid) {
      quitting = true
      return
    }
    e.preventDefault()
    if (quitting) return
    quitting = true
    if (worker.connected)
      worker.send('stop', (error) => {
        if (error) worker?.kill()
      })
    setTimeout(() => worker?.kill(), 15000).unref()
  })
  app
    .whenReady()
    .then(() => {
      if (!quitting) return start()
    })
    .catch(() => failure('CL-1012'))
}
