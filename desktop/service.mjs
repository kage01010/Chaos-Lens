import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { installed, openProbePage } from './runtime/chaos-lens/packages/engine/inspect.js'
import { dashboard } from './runtime/chaos-lens/apps/server/index.js'
import { config } from './runtime/chaos-lens/packages/engine/settings.js'
import { store } from './runtime/chaos-lens/packages/storage/index.js'
import { diagnostic } from './runtime/chaos-lens/packages/shared/diagnostics.js'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { chromium } from './runtime/node_modules/playwright/index.mjs'

const controller = new AbortController()
const { signal } = controller
const { promise: stopped, resolve: stop } = Promise.withResolvers()
const { promise: decision, resolve: decide } = Promise.withResolvers()
function shutdown() {
  controller.abort()
  stop()
}
process.once('disconnect', shutdown)
process.on('message', (value) => {
  if (value === 'stop') shutdown()
  else if (value === 'install' || value === 'skip') decide(value)
})
if (!process.connected) shutdown()
function notify(data) {
  if (!signal.aborted && process.connected)
    process.send(data, (error) => {
      if (error) shutdown()
    })
}

async function probe() {
  if (!installed(chromium)) return false
  const browser = await chromium.launch({ timeout: 10000 })
  try {
    await openProbePage(browser, signal)
    return true
  } finally {
    await browser.close()
  }
}
async function ensureBrowser() {
  let scratch
  try {
    if ((await probe()) || signal.aborted) return
    notify({ missing: true })
    if ((await Promise.race([decision, stopped])) !== 'install' || signal.aborted) return
    // A terminated installer cannot run Playwright's temporary ZIP cleanup.
    // Own only this job's temporary files. The shared browser cache stays with Playwright.
    scratch = mkdtempSync(join(tmpdir(), 'lens-install-'))
    const install = spawn(
      process.execPath,
      [
        fileURLToPath(new URL('./runtime/node_modules/playwright/cli.js', import.meta.url)),
        'install',
        'chromium',
        '--only-shell',
      ],
      {
        windowsHide: true,
        stdio: 'ignore',
        timeout: 300000,
        env: { ...process.env, TMP: scratch, TEMP: scratch, TMPDIR: scratch },
      },
    )
    const abort = () => install.kill()
    signal.addEventListener('abort', abort, { once: true })
    try {
      const [code] = await once(install, 'close')
      // A subprocess closed by a signal reports a null exit code.
      if (!signal.aborted && (code !== 0 || !(await probe()))) notify({ unavailable: true })
    } finally {
      signal.removeEventListener('abort', abort)
    }
  } catch {
    notify({ unavailable: true })
  } finally {
    if (scratch)
      try {
        rmSync(scratch, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 })
      } catch {
        console.warn('Temporary browser download cleanup failed.')
      }
  }
}

let server, db
try {
  if (!signal.aborted) await ensureBrowser()
  if (!signal.aborted) {
    const settings = config()
    db = store(settings.directory)
    server = await dashboard(db, 0, settings)
    notify({ url: server.url })
    await stopped
  }
} catch (error) {
  notify({ issue: diagnostic(error).code })
  process.exitCode = 1
} finally {
  try {
    await server?.close()
  } finally {
    db?.close()
    if (process.connected) process.disconnect()
  }
}
