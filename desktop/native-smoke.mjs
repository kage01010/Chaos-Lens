// Exercise the actual Windows window, preload, service and relaunch in a disposable profile.
import { _electron as electron, chromium } from 'playwright'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'

if (process.platform !== 'win32') throw Error('The native Windows check requires a Windows host.')
const executablePath = resolve('desktop/dist/build/win-unpacked/Chaos Lens.exe')
const home = mkdtempSync(join(tmpdir(), 'Lens native '))
const data = join(home, 'profile')
const cache = resolve(chromium.executablePath(), '../../..')
const env = {
  ...process.env,
  APPDATA: home,
  LOCALAPPDATA: home,
  PLAYWRIGHT_BROWSERS_PATH: cache,
  CHAOS_LENS_DIAGNOSTICS: '1',
}
delete env.ELECTRON_RUN_AS_NODE
delete env.NODE_OPTIONS
let stage
function preflight() {
  stage = 'independent Electron control'
  const root = mkdtempSync(join(home, 'control-'))
  const markers = join(root, 'stages.txt')
  const result = spawnSync(
    resolve('desktop/node_modules/electron/dist/electron.exe'),
    [resolve('desktop/ready.cjs'), '--user-data-dir=' + root],
    {
      cwd: root,
      env: { ...env, CHAOS_LENS_CONTROL_PROFILE: root },
      timeout: 30000,
      windowsHide: true,
      stdio: 'ignore',
    },
  )
  const stages = existsSync(markers) ? readFileSync(markers, 'utf8').trim().split('\n') : []
  const expected = ['entry', 'locked', 'ready', 'created', 'loaded']
  const last = stages.at(-1)
  stage += expected.includes(last) ? ' after ' + last : ' before the entry marker'
  if (result.error?.code === 'ETIMEDOUT') stage += ' (timeout)'
  else if (result.status) stage += ' (0x' + (result.status >>> 0).toString(16) + ')'
  assert.equal(result.status, 0)
  assert.deepEqual(stages, expected)
  console.log('Electron control loaded the local screen and closed')
}
async function launch(restart) {
  stage = 'Electron launch'
  const app = await electron.launch({
    executablePath,
    args: ['--user-data-dir=' + data],
    chromiumSandbox: true,
    cwd: home,
    timeout: 30000,
    env,
  })
  const child = app.process()
  const ended = once(child, 'exit')
  let origin, preview
  try {
    stage = 'window creation'
    const page = await app.firstWindow({ timeout: 20000 })
    const errors = []
    page.on('pageerror', () => errors.push('page error'))
    const profile = await app.evaluate(({ app }) => app.getPath('userData'))
    assert(realpathSync(profile) === realpathSync(data), 'Unexpected desktop profile')
    stage = 'dashboard load'
    await page.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\//, { timeout: 65000 })
    origin = new URL(page.url()).origin
    const info = await (
      await fetch(origin + '/api/info', {
        headers: { connection: 'close' },
        signal: AbortSignal.timeout(5000),
      })
    ).json()
    preview = info.preview
    assert.match(preview, /^http:\/\/127\.0\.0\.1:\d+$/)
    assert.equal(info.presets.length, 10)
    assert(
      await page.evaluate(
        () =>
          typeof window.lensDesktop?.directory === 'function' &&
          typeof window.require === 'undefined' &&
          typeof window.process === 'undefined',
      ),
    )
    stage = restart ? 'overview after relaunch' : 'first launch'
    page.setDefaultTimeout(10000)
    if (!restart) await page.getByText('Skip setup', { exact: true }).click()
    await page.getByRole('heading', { name: 'Overview', exact: true }).first().waitFor()
    stage = 'preferences'
    const menu = page.getByRole('button', { name: 'Open navigation' })
    if (await menu.isVisible()) await menu.click()
    await page
      .getByRole('navigation', { name: 'Workspace' })
      .getByText('Settings', { exact: true })
      .click()
    const appearance = page.getByLabel('Appearance')
    if (restart) {
      assert.equal(await appearance.inputValue(), 'light')
      assert.equal(info.settings.appearance, 'light')
    } else {
      await appearance.selectOption('light')
      await page.getByRole('button', { name: 'Save settings', exact: true }).click()
      await page.getByRole('button', { name: 'Saved', exact: true }).waitFor()
    }
    assert.deepEqual(errors, [])
    stage = 'window close'
  } finally {
    await app.close()
  }
  assert.deepEqual(await ended, [0, null])
  stage = 'listener shutdown'
  for (const url of [origin, preview])
    await assert.rejects(
      fetch(url, { signal: AbortSignal.timeout(5000) }),
      (error) => error.cause?.code === 'ECONNREFUSED',
    )
  console.log(
    restart
      ? 'Native relaunch and persisted preferences passed'
      : 'Native startup and clean shutdown passed',
  )
}
try {
  preflight()
  await launch(false)
  await launch(true)
} catch (error) {
  // Playwright errors can include local file paths, endpoints and launch arguments.
  const code = String(error).match(/exitCode=(-?\d+)/)?.[1]
  console.error('Native smoke failed during ' + stage + (code ? ' (exit ' + code + ')' : ''))
  process.exitCode = 1
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 5 })
}
