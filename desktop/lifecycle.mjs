// Exercise the shipped main process with deterministic Electron and IPC doubles.
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import path from 'node:path'
import assert from 'node:assert/strict'
import { test } from 'node:test'

async function launch({
  prefs = {},
  lock = true,
  choice = 1,
  stall = false,
  navigating = false,
} = {}) {
  const navigation = Promise.withResolvers()
  const errors = [],
    sent = []
  const timers = new Set()
  const windows = []
  let forks = 0,
    quits = 0,
    focused = 0,
    saved
  const app = Object.assign(new EventEmitter(), {
    requestSingleInstanceLock: () => {
      if (lock instanceof Error) throw lock
      return lock
    },
    whenReady: async () => {},
    getPath: () => '/isolated',
    quit: () => {
      quits++
    },
  })
  const worker = Object.assign(new EventEmitter(), {
    pid: 1234,
    connected: true,
    send: (m) => sent.push(m),
  })
  const display = () => ({ workArea: { x: 0, y: 0, width: 1200, height: 800 } })
  class BrowserWindow extends EventEmitter {
    constructor(options) {
      super()
      windows.push(this)
      this.options = options
      this.webContents = Object.assign(new EventEmitter(), {
        mainFrame: {},
        setWindowOpenHandler() {},
        session: Object.assign(new EventEmitter(), {
          setPermissionRequestHandler() {},
          setPermissionCheckHandler() {},
        }),
      })
    }
    getNormalBounds() {
      return { x: 45, y: 35, width: 1000, height: 700 }
    }
    isDestroyed() {
      return false
    }
    restore() {}
    focus() {
      focused++
    }
    async loadFile() {
      if (stall) await new Promise(() => {})
    }
    async loadURL(url) {
      if (navigating) await navigation.promise
      this.webContents.mainFrame.url = url
    }
  }
  const electron = {
    app,
    BrowserWindow,
    screen: { getDisplayMatching: display, getPrimaryDisplay: display },
    Menu: { setApplicationMenu() {}, buildFromTemplate() {} },
    dialog: {
      showErrorBox: (t) => errors.push(t),
      showMessageBoxSync: (_win, options) => {
        // With neither Cancel nor No, Electron falls back to button zero.
        if (choice === 'escape') return options.cancelId ?? 0
        if (choice === 'enter') return options.defaultId ?? 0
        return choice
      },
    },
    ipcMain: { handle() {} },
  }
  const modules = {
    electron,
    'node:path': path,
    'node:child_process': {
      fork: () => {
        forks++
        return worker
      },
    },
    'node:fs': {
      readFileSync: () => JSON.stringify(prefs),
      writeFileSync: (_, s) => {
        saved = JSON.parse(s)
      },
    },
  }
  runInNewContext(readFileSync(new URL('./main.cjs', import.meta.url), 'utf8'), {
    require: (key) => modules[key],
    process: { env: {} },
    __dirname: '/isolated',
    setTimeout(fn, ms) {
      const t = { fn, ms, unref() {} }
      timers.add(t)
      return t
    },
    clearTimeout: (t) => timers.delete(t),
    URL,
    console,
  })
  await new Promise((resolve) => setImmediate(resolve))
  return {
    win: windows[0],
    app,
    worker,
    errors,
    navigation,
    sent,
    timers,
    forks,
    counts: () => ({ quits, focused }),
    saved: () => saved,
  }
}
test('single instance, restored bounds and sandbox settings', async () => {
  const other = await launch({ lock: false })
  assert.equal(other.forks, 0)
  assert.equal(other.counts().quits, 1)
  const l = await launch({ prefs: { width: 1000, height: 700, x: 2000, y: -300 } })
  assert.equal(l.win.options.x, 200)
  assert.equal(l.win.options.y, 0)
  const web = l.win.options.webPreferences
  assert(web.sandbox && web.contextIsolation && web.webSecurity && !web.nodeIntegration)
  l.app.emit('second-instance')
  assert.equal(l.counts().focused, 1)
  l.worker.emit('message', { url: 'http://127.0.0.1:1234' })
  l.win.webContents.emit('did-navigate-in-page', {}, 'http://127.0.0.1:1234/#overview', true)
  l.win.emit('close')
  assert.deepEqual(l.saved(), { x: 45, y: 35, width: 1000, height: 700, started: true })
  const restart = await launch({ prefs: l.saved() })
  restart.worker.emit('message', { url: 'http://127.0.0.1:5678' })
  assert.equal(restart.win.webContents.mainFrame.url, 'http://127.0.0.1:5678/#overview')
  assert.equal(restart.win.options.x, 45)
})
test('stalled loading screen has a bounded diagnostic', async () => {
  const l = await launch({ stall: true })
  assert.equal(l.forks, 0)
  const [deadline] = l.timers
  deadline.fn()
  assert.match(l.errors[0], /loading screen/)
})
for (const choice of [0, 1])
  test('startup after missing browser choice ' + choice, async () => {
    const l = await launch({ choice })
    l.worker.emit('message', { missing: true })
    assert.deepEqual(l.sent, [choice ? 'skip' : 'install'])
    assert.equal(l.timers.size, 1)
    const [deadline] = l.timers
    assert.equal(deadline.ms, choice ? 60000 : 360000)
    l.worker.emit('message', { url: 'http://127.0.0.1:1234' })
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(l.timers.size, 0)
    l.app.emit('before-quit', { preventDefault() {} })
    assert.equal(l.sent.at(-1), 'stop')
    l.worker.emit('exit', 0)
    assert.equal(l.counts().quits, 1)
    assert.deepEqual(l.errors, [])
  })
test('only dashboard downloads can prompt and interrupted writes are surfaced', async () => {
  const l = await launch()
  const url = 'http://127.0.0.1:5100'
  l.worker.emit('message', { url })
  const wc = l.win.webContents
  let blocked = false,
    saved
  for (const status of ['completed', 'cancelled', 'interrupted']) {
    const item = Object.assign(new EventEmitter(), {
      getURL: () => url + '/api/download/id/html',
      getFilename: () => 'report.html',
      setSaveDialogOptions: (o) => (saved = o),
    })
    wc.session.emit(
      'will-download',
      {
        preventDefault() {
          blocked = true
        },
      },
      item,
      wc,
    )
    assert(!blocked)
    assert.equal(path.basename(saved.defaultPath), 'report.html')
    item.emit('done', {}, status)
    assert.equal(l.errors.length, Number(status === 'interrupted'))
  }
  wc.session.emit(
    'will-download',
    {
      preventDefault() {
        blocked = true
      },
    },
    { getURL: () => url + '/other' },
    wc,
  )
  assert(blocked)
})
test('unapproved service and renderer exits fail closed', async () => {
  const l = await launch()
  l.worker.emit('message', { url: 'https://example.invalid' })
  assert.equal(l.win.webContents.mainFrame.url, undefined)
  assert.equal(l.errors.length, 1)
  const r = await launch()
  r.win.webContents.emit('render-process-gone')
  assert.match(r.errors[0], /renderer stopped/)
})

test('a failed spawn with no child PID cannot hold the application open', async () => {
  const l = await launch()
  l.worker.pid = undefined
  l.worker.connected = false
  l.worker.emit('error', new Error('spawn EACCES'))
  // A child which never spawned emits close without an exit event.
  let blocked = false
  l.app.emit('before-quit', {
    preventDefault() {
      blocked = true
    },
  })
  l.worker.emit('close', -1)
  assert.deepEqual(l.errors, ['Chaos Lens · CL-1012'])
  assert.equal(l.counts().quits, 1)
  assert.equal(blocked, false)
  assert.equal(l.timers.size, 0)
})
test('closing during dashboard navigation cannot raise a startup error', async () => {
  const l = await launch({ navigating: true })
  l.worker.emit('message', { url: 'http://127.0.0.1:5678' })
  l.app.emit('before-quit', { preventDefault() {} })
  l.navigation.reject(new Error('ERR_ABORTED'))
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(l.errors, [])
  assert.deepEqual(l.sent, ['stop'])
  l.worker.emit('exit', 0)
  assert.equal(l.counts().quits, 1)
})
test('an unexpected service exit fails closed without a duplicate shutdown dialog', async () => {
  const l = await launch()
  l.worker.emit('exit', 1)
  assert.deepEqual(l.errors, ['Chaos Lens · CL-1012'])
  assert.equal(l.counts().quits, 1)
  l.app.emit('before-quit', {
    preventDefault() {
      assert.fail('exited service must not block shutdown')
    },
  })
  l.win.webContents.emit('render-process-gone')
  assert.deepEqual(l.errors, ['Chaos Lens · CL-1012'])
})

test('an exception obtaining the instance lock reports startup failure without opening a window', async () => {
  const l = await launch({ lock: Error('private profile path') })
  assert.equal(l.forks, 0)
  assert.equal(l.win, undefined)
  assert.deepEqual(l.errors, ['Chaos Lens · CL-1012 · instance lock'])
  assert.equal(l.counts().quits, 1)
  assert.equal(l.timers.size, 0)
})
for (const choice of ['escape', 'enter'])
  test(choice + ' on the browser prompt continues without a download', async () => {
    const l = await launch({ choice })
    l.worker.emit('message', { missing: true })
    assert.deepEqual(l.sent, ['skip'])
    assert.equal([...l.timers][0].ms, 60000)
  })
