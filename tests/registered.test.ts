import { test, expect } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { start } from '../samples/field-notes/server.mjs'
import { notes } from './project-helper.ts'
import { executeProject } from '../packages/engine/registered.ts'
import { store } from '../packages/storage/index.ts'
import { projectManager, diagnose } from '../packages/engine/projects.ts'
import { profiles, type Profile } from '../packages/shared/profiles.ts'

import { compareProjects, exitCode } from '../packages/shared/project-comparison.ts'
import { projectReport } from '../packages/reporter/projects.ts'

async function lab() {
  const root = mkdtempSync(resolve('.lens-test-'))
  const db = store(root)
  const app = await start(0)
  const manager = projectManager(db)
  manager.add(notes(app.origin))
  const run = (mode: string, profile: Profile = 'offline', ctrl = new AbortController()) =>
    executeProject(db, { project: 'notes', mode, profile }, ctrl.signal)
  function custom(spec: string, config = 'export default {}') {
    writeFileSync(join(root, 'playwright.config.ts'), config)
    writeFileSync(join(root, 'package.json'), '{"private":true,"type":"module"}')
    writeFileSync(
      join(root, 'case.spec.ts'),
      "import {test,expect} from '@playwright/test'\n" + spec,
    )
    manager.edit('notes', {
      ...notes(app.origin),
      directory: root,
      suites: [{ id: 'save', file: 'case.spec.ts' }],
    })
  }
  return {
    db,
    app,
    run,
    manager,
    custom,
    async close() {
      db.close()
      await app.close()
      rmSync(root, { recursive: true, force: true, maxRetries: 3 })
    },
  }
}
test.each(Object.keys(profiles) as Profile[])(
  'runs and restores %s on a native test',
  async (profile) => {
    const l = await lab()
    try {
      const [run] = await l.run('disrupted', profile)
      expect(run.outcome, JSON.stringify(run.events)).toBe('PASSED')
      expect(run.browser).toMatch(/^Chromium /)
      expect(run.restored).toBe(true)
      expect(run.events.find((e) => e.label === profile)?.duration).toBeGreaterThan(0)
      expect(run.events.at(-2)?.label).toBe('Browser closed')
      expect(run.checks).toHaveLength(profile === 'offline' ? 7 : 5)
      if (profile === 'offline') {
        expect(run.reconnected).toBe(true)
        expect(run.recoveryMs).toBeTypeOf('number')
        expect(run.events.some((e) => e.detail === 'HTTP 204')).toBe(true)
      }
      expect(l.db.projects.run(run.id).checks).toEqual(run.checks)
    } finally {
      await l.close()
    }
  },
)
test('staging on loopback is separate, requires consent and never shares project history', async () => {
  const l = await lab()
  try {
    l.manager.add({ ...notes(l.app.origin), environment: 'STAGING', id: 'stage', authorized: true })
    await expect(
      executeProject(l.db, { project: 'stage' }, new AbortController().signal),
    ).rejects.toThrow('authorization')
    const runs = await executeProject(
      l.db,
      { project: 'stage', mode: 'compare', profile: 'viewport', authorized: true, details: false },
      new AbortController().signal,
    )
    expect(runs.map((x) => x.outcome)).toEqual(['PASSED', 'PASSED'])
    expect(runs[0].profile).toBeNull()
    expect(runs.every((x) => !x.events.some((e) => e.track === 'API'))).toBe(true)
    expect(l.db.projects.history('notes').runs).toHaveLength(0)
    expect(l.db.projects.history('stage').runs).toHaveLength(2)
    l.manager.remove('stage')
    expect(l.db.projects.history().runs).toHaveLength(0)
  } finally {
    await l.close()
  }
}, 45000)
test('abort closes a running browser, leaves no partial second run and reports an unavailable server', async () => {
  const l = await lab()
  try {
    const ctrl = new AbortController()
    const [r] = await executeProject(
      l.db,
      { project: 'notes', mode: 'compare' },
      ctrl.signal,
      (p) => {
        if (p.label === 'Browser context ready') ctrl.abort()
      },
    )
    expect(r.outcome).toBe('CANCELLED')
    expect(r.events.at(-2)?.label).toBe('Browser closed')
    expect(l.db.projects.history().runs).toHaveLength(1)
    l.manager.edit('notes', notes('http://127.0.0.1:1'))
    expect((await diagnose(l.manager.get('notes'))).status).toBe('UNAVAILABLE')
    expect((await l.run('baseline'))[0].outcome).toBe('ENVIRONMENT_UNAVAILABLE')
  } finally {
    await l.close()
  }
})
test('native assertion failure and baseline classification never store raw developer messages or URLs', async () => {
  const l = await lab()
  try {
    const secret = 'private-text-934'
    l.custom(
      `test('${secret}',async({page})=>{await page.goto('/#${secret}');await page.getByLabel('Observations').fill('typed-sentinel');await page.evaluate(()=>document.cookie='private=cookie-sentinel');console.log('${secret}');await page.evaluate(()=>console.error('${secret}'));expect('actual-${secret}').toBe('sensitive')})`,
    )
    const runs = await l.run('compare', 'cpu')
    expect(runs.map((r) => r.outcome)).toEqual(['BASELINE_FAILED', 'ASSERTION_FAILED'])
    expect(compareProjects(runs[1], runs[0])).toMatchObject({
      outcome: 'INCONCLUSIVE',
      compatible: true,
      baseline: 'BASELINE_FAILED',
    })
    for (const format of ['md', 'html', 'json']) {
      const report = projectReport(l.db, runs[1].id, format, runs[0].id)
      expect(report).toContain('INCONCLUSIVE')
      expect(report).not.toContain(secret)
      expect(report).not.toMatch(
        /typed-sentinel|cookie-sentinel|case\.spec|playwright\.config|127\.0\.0\.1/,
      )
      expect(report).not.toContain(new URL(l.app.origin).port + '/')
      expect(report).not.toContain(l.app.origin)
    }
    expect(JSON.stringify(runs)).not.toContain(secret)
    expect(JSON.stringify(l.db.projects.run(runs[0].id))).not.toContain(secret)
  } finally {
    await l.close()
  }
}, 45000)
test('an assertion missing in one mode stays unobserved and a different revision cannot be paired', async () => {
  const l = await lab()
  try {
    const [a, b] = await l.run('compare', 'offline')
    const diff = compareProjects(a, b)
    expect(diff.outcome).toBe('PASSED')
    expect(diff.assertions.filter((x) => x.changed)).toEqual([
      expect.objectContaining({ baseline: null, disrupted: true }),
      expect.objectContaining({ baseline: null, disrupted: true }),
    ])
    expect(compareProjects(a, { ...b, revision: 'changed' }).outcome).toBe('INCONCLUSIVE')
    expect(() => projectReport(l.db, a.id, 'html', a.id)).toThrow('same suite')
  } finally {
    await l.close()
  }
}, 45000)
test('a workflow without a Playwright expectation cannot be reported as passing', async () => {
  const l = await lab()
  try {
    l.custom("test('no checks',async({page})=>{await page.goto('/')})")
    expect((await l.run('baseline'))[0].outcome).toBe('INCONCLUSIVE')
  } finally {
    await l.close()
  }
})
test('other HTTP origins are blocked before the second local service receives a request', async () => {
  const l = await lab()
  let hits = 0
  const other = createServer((_, res) => {
    hits++
    res.end('unexpected')
  })
  other.listen(0, '127.0.0.1')
  await once(other, 'listening')
  try {
    const a = other.address()
    if (!a || typeof a === 'string') throw Error()
    l.custom(
      `test('scope',async({page})=>{await page.goto('/');await page.evaluate(()=>fetch('http://127.0.0.1:${a.port}/outside').catch(()=>null));expect(await page.title()).toBe('Field Notes')})`,
    )
    const [run] = await l.run('baseline')
    expect(hits).toBe(0)
    expect(run.outcome).toBe('UNSUPPORTED')
  } finally {
    other.close()
    await l.close()
  }
})
test('unsupported config and expired test budget cannot be mistaken for failed assertions', async () => {
  const l = await lab()
  try {
    l.custom(
      "test('timeout',async({page})=>{await page.goto('/');await page.waitForTimeout(5000)})",
      'export default {timeout:700}',
    )
    expect((await l.run('baseline'))[0].outcome).toBe('TIMEOUT')
    l.custom("throw new Error('no')", "export default {webServer:{command:'never'}}")
    expect((await l.run('baseline'))[0].outcome).toBe('CONFIGURATION_ERROR')
  } finally {
    await l.close()
  }
}, 45000)

test('an abort during baseline cleanup cannot report a successful comparison', async () => {
  const l = await lab()
  try {
    const abort = new AbortController()
    const runs = await executeProject(
      l.db,
      { project: 'notes', mode: 'compare' },
      abort.signal,
      (p) => {
        if (p.label === 'Browser closed') abort.abort()
      },
    )
    expect(runs).toHaveLength(1)
    expect(exitCode(runs)).toBe(130)
    expect(l.db.projects.run(runs[0].id)).toMatchObject({
      state: 'CANCELLED',
      outcome: 'CANCELLED',
    })
  } finally {
    await l.close()
  }
})
test('caught expectation followed by a separate exception is operational', async () => {
  const l = await lab()
  try {
    l.custom(
      "test('separate',async({page})=>{await page.goto('/');try{expect(1).toBe(2)}catch{}throw new Error('separate runner exception')})",
    )
    const [r] = await l.run('baseline')
    expect(r.checks.some((c) => !c.pass)).toBe(true)
    expect(r.outcome).toBe('BROWSER_ERROR')
    expect(JSON.stringify(r)).not.toContain('separate runner exception')
  } finally {
    await l.close()
  }
})

test('an outage after the only assertion cannot establish a passing observation', async () => {
  const l = await lab()
  try {
    l.custom("test('early',async({page})=>{expect(1).toBe(1);await page.goto('/')})")
    const [r] = await l.run('disrupted', 'offline')
    expect(r.outcome).toBe('INCONCLUSIVE')
  } finally {
    await l.close()
  }
})

test('an online transition cannot be paired to a write from another test context', async () => {
  const l = await lab()
  try {
    l.custom(
      "test('read',async({page})=>{await page.goto('/');await page.waitForFunction(()=>!navigator.onLine);await page.waitForFunction(()=>navigator.onLine);await expect(page.locator('body')).toBeVisible()});test('write',async({page})=>{await page.goto('/');await page.waitForFunction(()=>!navigator.onLine);await page.waitForFunction(()=>navigator.onLine);await page.getByLabel('Observations').fill('A robin');await page.getByRole('button',{name:'Save note'}).click();await expect(page.getByRole('status')).toHaveText('Saved')})",
    )
    const [r] = await l.run('disrupted', 'offline')
    expect(r.tests).toBe(2)
    expect(r.outcome).toBe('PASSED')
    expect(
      r.events.filter((e) => e.track === 'API' && e.label.startsWith('POST ')).map((e) => e.detail),
    ).toEqual(['HTTP 204'])
    expect(r.recoveryMs).toBeUndefined()
  } finally {
    await l.close()
  }
})

test('strict comparison refuses a check before the app loads, even with a pre-navigation control', async () => {
  const l = await lab()
  try {
    l.custom(
      "test('early', async({page})=>{expect(1).toBe(1);await page.goto('/')});test('normal',async({page})=>{await page.goto('/');await expect(page).toHaveTitle('Field Notes')})",
    )
    const runs = await l.run('compare', 'cpu')
    expect(runs.map((r) => r.outcome)).toEqual(['INCONCLUSIVE', 'INCONCLUSIVE'])
    expect(runs.every((r) => r.tests === 2 && r.checks.length === 2)).toBe(true)
    expect(exitCode(runs)).toBe(2)
  } finally {
    await l.close()
  }
}, 45000)

test('Field Notes rejects Saved and session storage without a write acknowledgement', async () => {
  const l = await lab()
  const html = readFileSync('samples/field-notes/index.html', 'utf8')
  const fake = html.replace("await fetch('/notes', {", 'await Promise.resolve({ok:true}, {')
  expect(fake).not.toBe(html)
  const app = createServer((_, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(fake)
  })
  app.listen(0, '127.0.0.1')
  try {
    await once(app, 'listening')
    const addr = app.address()
    if (!addr || typeof addr === 'string') throw Error()
    l.manager.edit('notes', notes('http://127.0.0.1:' + addr.port))
    const [r] = await l.run('disrupted', 'offline')
    expect(r.events.some((e) => e.label.startsWith('POST '))).toBe(false)
    expect(r.reconnected).toBe(true)
    expect(r.checks.at(-1)?.pass).toBe(false)
    expect(r.outcome).toBe('ASSERTION_FAILED')
  } finally {
    app.close()
    app.closeAllConnections()
    await l.close()
  }
})
test.each([
  [
    'swallowed mismatch',
    'try {expect(1).toBe(2)}catch{};await expect(page).toHaveTitle("Field Notes")',
    'INCONCLUSIVE',
  ],
  [
    'expected failure',
    'test.fail();await expect(page).toHaveTitle("Wrong",{timeout:300})',
    'INCONCLUSIVE',
  ],
  [
    'soft mismatch',
    'expect.soft(1).toBe(2);await expect(page).toHaveTitle("Field Notes")',
    'BASELINE_FAILED',
  ],
  [
    'retried assertion',
    'let n=0;await expect(()=>expect(++n).toBe(2)).toPass({timeout:2500})',
    'INCONCLUSIVE',
  ],
  ['skipped', 'test.skip()', 'INCONCLUSIVE'],
  ['honest pass', 'await expect(page).toHaveTitle("Field Notes")', 'PASSED'],
  ['honest failure', 'expect(await page.title()).toBe("Wrong")', 'BASELINE_FAILED'],
] as const)('native verdict for %s', async (_, body, outcome) => {
  const l = await lab()
  try {
    l.custom("test('case',async({page})=>{await page.goto('/');" + body + '})')
    const [r] = await l.run('baseline')
    expect(r.outcome, JSON.stringify(r.events)).toBe(outcome)
    expect(r.tests).toBe(1)
    expect(l.db.projects.run(r.id).outcome).toBe(outcome)
    if (outcome === 'PASSED') expect(r.checks.map((c) => c.pass)).toEqual([true])
    if (outcome === 'BASELINE_FAILED') expect(r.checks.some((c) => !c.pass)).toBe(true)
  } finally {
    await l.close()
  }
})
test('a deliberate failing document identifies the navigation without revealing the path', async () => {
  const l = await lab()
  try {
    l.custom(
      "test('expected 404',async({page})=>{await page.goto('/');const r=await page.goto('/private-route');expect(r.status()).toBe(404)})",
    )
    const [r] = await l.run('baseline')
    expect(r.checks.map((c) => c.pass)).toEqual([true])
    expect(r.outcome).toBe('ENVIRONMENT_UNAVAILABLE')
    expect(r.message).toMatch(/navigation 2.*HTTP 404/)
    for (const f of ['md', 'html', 'json'])
      expect(projectReport(l.db, r.id, f)).not.toMatch(/private-route|case\.spec|127\.0\.0\.1/)
  } finally {
    await l.close()
  }
})

test('a file containing only a statically skipped test stays inconclusive', async () => {
  const l = await lab()
  try {
    l.custom("test.skip('skip',async({page})=>{await page.goto('/');expect(1).toBe(1)})")
    const [r] = await l.run('baseline')
    expect(r.outcome).toBe('INCONCLUSIVE')
    expect(r.checks).toHaveLength(0)
  } finally {
    await l.close()
  }
})

test('independent server receives only the two real saves across a baseline and outage', async () => {
  const l = await lab()
  const writes: string[] = []
  const html = readFileSync('samples/field-notes/index.html', 'utf8')
  const app = createServer((req, res) => {
    if (req.url === '/notes' && req.method === 'POST') {
      let body = ''
      req.on('data', (chunk) => {
        body += chunk
      })
      req.on('end', () => {
        writes.push(body)
        res.writeHead(204)
        res.end()
      })
    } else if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html')
      res.end(html)
    } else {
      res.writeHead(404)
      res.end()
    }
  })
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  try {
    const address = app.address()
    if (!address || typeof address === 'string') throw Error('Missing port')
    const origin = 'http://127.0.0.1:' + address.port
    l.manager.edit('notes', notes(origin))
    for (const mode of ['baseline', 'disrupted']) {
      const [run] = await l.run(mode, 'offline')
      expect(run.outcome, run.message).toBe('PASSED')
      expect(writes).toHaveLength(mode === 'baseline' ? 1 : 2)
      expect(JSON.parse(writes.at(-1)!)).toEqual({
        site: 'Marsh',
        text: 'Three swifts above the east bank.',
      })
      expect(run.checks).toHaveLength(mode === 'baseline' ? 5 : 7)
      if (mode === 'disrupted') {
        expect(run.reconnected && run.restored).toBe(true)
        expect(run.recoveryMs).toBeTypeOf('number')
      }
      expect(JSON.stringify(l.db.projects.run(run.id))).not.toContain('Three swifts')
    }
  } finally {
    app.close()
    app.closeAllConnections()
    await l.close()
  }
}, 60000)
