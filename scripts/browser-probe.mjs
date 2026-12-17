import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { accessSync, constants } from 'node:fs'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { performance } from 'node:perf_hooks'

const engine = process.argv[2] ?? 'firefox'
const type = { chromium, firefox, webkit }[engine]
assert(type, 'Expected chromium, firefox or webkit')
const start = performance.now()
const log = (stage, detail = '') =>
  console.log(engine, Math.round(performance.now() - start), 'ms', stage, detail)
const server = createServer((_, response) => {
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  response.end('<button onclick="this.textContent=42">Calculate</button>')
})
let browser, context, stage
try {
  stage = 'distribution'
  assert(type.executablePath())
  log(stage, 'resolved')
  // Chromium headless shell can be installed without full Chrome.
  if (engine !== 'chromium') {
    stage = 'executable'
    accessSync(type.executablePath(), constants.R_OK | constants.X_OK)
    log(stage, 'accessible')
  }
  stage = 'launch'
  browser = await type.launch({ timeout: 15000 })
  log(stage, browser.version())
  stage = 'context'
  context = await browser.newContext({ viewport: { width: 800, height: 600 } })
  log(stage, 'created')
  stage = 'empty page'
  const page = await context.newPage()
  assert.equal(page.url(), 'about:blank')
  log(stage, 'created')
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  stage = 'local render'
  const response = await page.goto('http://127.0.0.1:' + server.address().port + '/', {
    timeout: 8000,
  })
  assert.equal(response?.status(), 200)
  log(stage, 'HTTP 200')
  stage = 'assertion'
  const button = page.getByRole('button')
  await button.click({ timeout: 4000 })
  assert.equal(await button.textContent(), '42')
  log(stage, 'passed')
  stage = 'screenshot'
  const image = await page.screenshot({ timeout: 4000 })
  assert.equal(image.subarray(1, 4).toString(), 'PNG')
  log(stage, image.length)
} catch (error) {
  const message = String(error)
    .split('\n')[0]
    .replace(/(?:[A-Za-z]:)?[\\/].*$/, '[path]')
  log('FAILED ' + stage, message)
  process.exitCode = 1
} finally {
  try {
    if (context) {
      await context.close()
      log('context closed')
    }
  } finally {
    if (server.listening) {
      server.close()
      server.closeAllConnections()
    }
    if (browser) {
      await browser.close()
      assert(!browser.isConnected())
      log('disconnected')
    }
  }
}
