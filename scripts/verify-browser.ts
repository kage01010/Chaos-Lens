import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { start } from '../samples/field-notes/server.mjs'
import { store } from '../packages/storage/index.ts'
import { projectManager } from '../packages/engine/projects.ts'
import { executeProject } from '../packages/engine/registered.ts'
import { compareProjects } from '../packages/shared/project-comparison.ts'
import { projectReport } from '../packages/reporter/projects.ts'
import { browserNames, engines } from '../packages/shared/compatibility.ts'
import { notes } from '../tests/project-helper.ts'

// Run after the independent probe. A zero CLI exit alone cannot prove that the
// queued branch ran, the POST completed or the trace survived a SQLite round trip.
const name = engines.find((engine) => engine === process.argv[2])
assert(name, 'Expected chromium, webkit or firefox')
const dir = mkdtempSync(join(tmpdir(), 'lens-browser-'))
try {
  const db = store(dir)
  try {
    const app = await start(0)
    try {
      projectManager(db).add({
        ...notes(app.origin),
        browser: { name, width: 1280, height: 800 },
        details: true,
      })
      const runs = await executeProject(
        db,
        { project: 'notes', mode: 'compare', profile: 'offline', timeout: 45000 },
        new AbortController().signal,
      )
      for (const run of runs) {
        console.log(
          name,
          run.mode,
          run.browser,
          run.outcome,
          run.checks.length,
          'checks',
          run.events.length,
          'events',
        )
        assert.equal(run.outcome, 'PASSED', run.message)
        assert(run.browser.startsWith(browserNames[name] + ' '))
        assert(run.ready && run.checks.every((check) => check.pass))
        assert(
          run.events.some(
            (event) => event.label.startsWith('POST ') && event.detail === 'HTTP 204',
          ),
        )
        assert(run.events.some((event) => event.label === 'Browser closed'))
        assert.deepEqual(db.projects.run(run.id).events, JSON.parse(JSON.stringify(run.events)))
      }
      const [baseline, offline] = runs
      assert.deepEqual(
        runs.map((run) => [run.mode, run.checks.length]),
        [
          ['baseline', 5],
          ['disrupted', 7],
        ],
      )
      assert(offline.restored && offline.reconnected)
      assert.equal(compareProjects(baseline, offline).outcome, 'PASSED')
      for (const format of ['html', 'md', 'json'] as const) {
        const report = projectReport(db, offline.id, format, baseline.id)
        if (format === 'json') assert.equal(JSON.parse(report).comparison.outcome, 'PASSED')
        else assert(report.includes('Baseline') && report.includes('Field Notes'))
        console.log(name, format, report.length, 'characters')
      }
    } finally {
      await app.close()
    }
    await assert.rejects(fetch(app.origin))
  } finally {
    db.close()
  }
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 4 })
}
console.log(name, 'Field Notes comparison, reports and cleanup passed')
