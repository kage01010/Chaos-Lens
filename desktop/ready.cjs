// Test-only entry point. Keep this independent of the packaged application.
const { appendFileSync } = require('node:fs')
const { join } = require('node:path')
const home = process.env.CHAOS_LENS_CONTROL_PROFILE
if (!home) throw Error('Run the desktop native smoke test.')
const mark = (name) => appendFileSync(join(home, 'stages.txt'), name + '\n')
mark('entry')
const { app, BrowserWindow } = require('electron')
app.setPath('userData', home)
app.setPath('sessionData', home)
if (!app.requestSingleInstanceLock()) app.exit(2)
else {
  mark('locked')
  app
    .whenReady()
    .then(async () => {
      mark('ready')
      const win = new BrowserWindow({
        show: false,
        webPreferences: {
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          webSecurity: true,
        },
      })
      mark('created')
      await win.loadFile(join(__dirname, 'loading.html'))
      mark('loaded')
      win.close()
      app.quit()
    })
    .catch(() => app.exit(1))
}
