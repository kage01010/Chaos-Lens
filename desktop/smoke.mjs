import { fork } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const resources = resolve(process.argv[2] ?? 'desktop/dist/resources')
const execPath = process.argv[3] ? resolve(process.argv[3]) : process.execPath
const home = mkdtempSync(join(tmpdir(), 'Lens smoke '))
let id, comparison
try {
  for (const mode of [
    'missing',
    'probe-stop',
    'probe-disconnect',
    'probe-timeout',
    'skip',
    'install',
    'spawn-error',
    'empty-install',
    'download-error',
    'execute',
    'field-notes',
    'restart',
    'interrupt',
    'recover',
  ]) {
    const service = join(resources, 'service.mjs')
    const failedInstall = ['install', 'spawn-error', 'empty-install', 'download-error'].includes(
      mode,
    )
    const stalled = mode.startsWith('probe-')
    const closed = join(home, 'probe-closed')
    if (stalled) rmSync(closed, { force: true })
    const fixture = stalled ? './stalled-browser.mjs' : './interrupted-install.mjs'
    const child = fork(
      failedInstall || stalled ? new URL(fixture, import.meta.url) : service,
      failedInstall || stalled ? [service, mode] : [],
      {
        cwd: home,
        execPath,
        execArgv: [],
        windowsHide: true,
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          ...(mode === 'missing' || mode === 'skip' || failedInstall
            ? { PLAYWRIGHT_BROWSERS_PATH: join(home, 'empty') }
            : {}),
        },
      },
    )
    const timer = setTimeout(() => child.kill(), mode === 'field-notes' ? 105000 : 45000)
    const ended = once(child, 'exit')
    const messages = []
    const dashboard = Promise.withResolvers()
    child.on('message', (m) => {
      messages.push(m)
      if (m.url) dashboard.resolve(m.url)
    })
    try {
      const [msg] = await Promise.race([once(child, 'message'), ended])
      if (stalled) {
        assert.deepEqual(msg, { probing: true })
        const since = performance.now()
        if (mode === 'probe-timeout') {
          const url = await Promise.race([dashboard.promise, ended])
          assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/)
          assert.deepEqual(messages, [msg, { unavailable: true }, { url }])
          assert.equal((await fetch(url + '/api/info')).status, 200)
          child.send('stop')
        } else {
          if (mode === 'probe-stop') child.send('stop')
          else child.disconnect()
        }
        assert.deepEqual(await ended, [0, null])
        assert.equal(readFileSync(closed, 'utf8'), 'closed')
        if (mode !== 'probe-timeout') {
          assert.ok(performance.now() - since < 9000, 'shutdown waited for the tab deadline')
          assert.deepEqual(messages, [msg])
          assert.equal(existsSync(join(home, '.chaos-lens')), false)
        }
      } else if (failedInstall) {
        assert.equal(msg.missing, true)
        const warning = once(child, 'message')
        rmSync(join(home, 'installer-path'), { force: true })
        child.send('install')
        const [next] = await Promise.race([warning, ended])
        assert.equal(next.unavailable, true)
        child.send('stop')
        assert.deepEqual(await ended, [0, null])
        const dir = readFileSync(join(home, 'installer-path'), 'utf8')
        assert.equal(existsSync(dir), false, 'installer left temporary files')
      } else if (mode === 'missing') {
        assert.equal(msg.missing, true)
        child.send('stop')
        assert.deepEqual(await ended, [0, null])
        assert.equal(messages.length, 1)
        assert.equal(existsSync(join(home, '.chaos-lens')), false)
      } else {
        if (mode === 'skip') {
          assert.equal(msg.missing, true)
          child.send('skip')
        }
        const url =
          mode === 'skip' ? (await Promise.race([once(child, 'message'), ended]))[0].url : msg.url
        assert.match(url, /^http:\/\/127\.0\.0\.1:/)
        assert.equal((await fetch(url)).status, 200)
        if (mode === 'field-notes') {
          const post = async (endpoint, data) => {
            const res = await fetch(url + '/api/' + endpoint, {
              method: 'POST',
              headers: { 'content-type': 'application/json', 'x-chaos-lens': 'local' },
              body: JSON.stringify(data),
            })
            assert.equal(res.status, 200, endpoint)
            return res.json()
          }
          const sample = await post('sample', {})
          assert.equal(sample.extension, 'js')
          assert.match(sample.origin, /^http:\/\/127\.0\.0\.1:\d+$/)
          await post('projects', {
            id: 'sample',
            name: 'Field Notes',
            environment: 'LOCAL',
            directory: sample.directory,
            origin: sample.origin,
            config: 'playwright.config.js',
            suites: [{ id: 'save', file: 'tests/save.spec.js' }],
            selected: 'save',
            trusted: true,
          })
          const { ids } = await post('project-runs', {
            project: 'sample',
            mode: 'compare',
            profile: 'offline',
          })
          assert.equal(ids.length, 2)
          for (const [index, key] of ids.entries()) {
            const run = await (await fetch(url + '/api/project-runs/' + key)).json()
            assert.equal(run.mode, index ? 'disrupted' : 'baseline')
            assert.equal(run.outcome, 'PASSED')
            assert.equal(run.checks.length, index ? 7 : 5)
            assert(run.checks.every((check) => check.pass))
            assert(run.events.some((e) => e.label.startsWith('POST ') && e.detail === 'HTTP 204'))
            if (index) assert(run.reconnected && run.restored)
          }
          comparison = '/api/project-reports/' + ids[1] + '/json?peer=' + ids[0]
        } else if (mode === 'execute' || mode === 'interrupt') {
          const done = fetch(url + '/api/run', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-chaos-lens': 'local' },
            body: JSON.stringify({
              mode: 'corrected',
              yaml: readFileSync('examples/interrupted-save.yaml', 'utf8'),
            }),
          })
          if (mode === 'execute') {
            id = (await (await done).json()).id
            assert.ok(id)
            const run = await (await fetch(url + '/api/runs/' + id)).json()
            assert.equal(run.state, 'COMPLETED')
            assert.deepEqual(
              run.checks.map((c) => c.pass),
              [true, true],
            )
            assert.match(
              await (await fetch(url + '/api/download/' + id + '/html')).text(),
              /<!doctype html>/i,
            )
          } else {
            const limit = Date.now() + 10000
            while (!(await (await fetch(url + '/api/runs')).json()).clock)
              assert.ok(Date.now() < limit)
            void done.catch((e) => {
              if (!String(e).includes('fetch failed')) throw e
            })
          }
        } else {
          const { runs } = await (await fetch(url + '/api/runs')).json()
          if (mode === 'skip') assert.deepEqual(runs, [])
          else assert.ok(runs.some((r) => r.id === id && r.state === 'COMPLETED'))
          if (mode === 'restart') {
            const report = await (await fetch(url + comparison)).json()
            assert.equal(report.comparison.outcome, 'PASSED')
          }
          if (mode === 'recover') assert.ok(runs.some((r) => r.state === 'CANCELLED'))
        }
        child.send('stop')
        assert.deepEqual(await ended, [0, null])
        await assert.rejects(fetch(url))
      }
      console.log(mode, 'passed')
    } finally {
      clearTimeout(timer)
      if (child.exitCode === null) child.kill()
    }
  }
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 5 })
}
