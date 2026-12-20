import { ciResult } from '../packages/cli/ci.ts'
import { DatabaseSync } from 'node:sqlite'
import { stats, filterRuns, groups } from '../packages/shared/trends.ts'
import { test, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { store } from '../packages/storage/index.ts'
import { start } from '../samples/field-notes/server.mjs'
import { projectManager } from '../packages/engine/projects.ts'
import { executeProject } from '../packages/engine/registered.ts'
import { inspectProject } from '../packages/engine/inspect.ts'
import {
  compatibleVersion,
  capabilities,
  verifiedVersions,
} from '../packages/shared/compatibility.ts'
import { builtin, customSchema, fields, buildCondition } from '../packages/shared/custom.ts'
import { diagnostic } from '../packages/shared/diagnostics.ts'
import { projectReport } from '../packages/reporter/projects.ts'
import type { Profile } from '../packages/shared/profiles.ts'
import { notes } from './project-helper.ts'

test('inspects metadata, verifies version policy and classifies diagnostics', () => {
  const p = inspectProject('samples/field-notes')
  expect(p.version).toBe('1.66.0')
  expect(p.specs).toContain('tests/save.spec.ts')
  expect(() => inspectProject('missing-project')).toThrow('directory')
  for (const v of verifiedVersions) expect(compatibleVersion(v).major).toBe(1)
  for (const v of ['01.66.0', '1.66.1', '1.65', '1.66.0-beta', '1.66.0+abc'])
    expect(() => compatibleVersion(v)).toThrow('mismatch')
  expect(diagnostic('browser unavailable').code).toBe('CL-1003')
  expect(diagnostic('SQLITE_BUSY').code).toBe('CL-1006')
  expect(capabilities('webkit').cpu).toBe(false)
})
test('declarative profiles reject script fields and invalid bounds', () => {
  for (const kind of Object.keys(fields) as Profile[]) {
    const d = builtin(kind)
    expect(buildCondition(kind, customSchema.parse(d)).type).toBe(kind)
    for (const bad of [
      { value: 0 },
      { value: fields[kind].max + 1 },
      { format: 2 },
      { script: 'not permitted' },
      { id: 'offline' },
    ])
      expect(customSchema.safeParse({ ...d, ...bad }).success).toBe(false)
  }
})
test('disrupted custom measurements survive profile changes, archive and deletion', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens Δ space '))
  const app = await start(0)
  const db = store(dir)
  try {
    const m = projectManager(db)
    m.add(notes(app.origin))
    const d = { ...builtin('offline'), name: 'Suite outage', value: 1200 }
    db.profiles.save(d)
    const run = () =>
      executeProject(
        db,
        { project: 'notes', custom: d.id, mode: 'disrupted', reviewedProfile: d },
        new AbortController().signal,
      )
    const [r] = await run()
    expect(r.outcome).toBe('PASSED')
    expect(r.restored).toBe(true)
    const rows = [
      r,
      { ...r, outcome: 'CANCELLED' as const },
      { ...r, outcome: 'TIMEOUT' as const },
      { ...r, outcome: 'INCONCLUSIVE' as const },
      { ...r, outcome: 'ASSERTION_FAILED' as const },
      { ...r, mode: 'baseline' as const, outcome: 'BASELINE_FAILED' as const },
    ]
    const baseline = { ...r, mode: 'baseline' as const, profile: null }
    expect(ciResult([baseline, r], 'strict')).toMatchObject({ status: 'success', code: 0 })
    expect(ciResult([baseline, rows[4]], 'strict')).toMatchObject({ status: 'assertion', code: 1 })
    expect(ciResult([baseline, rows[4]], 'report-only').code).toBe(0)
    expect(ciResult([baseline, rows[1]], 'strict').code).toBe(130)
    expect(ciResult([baseline, rows[2]], 'report-only').code).toBe(2)
    expect(ciResult([baseline, rows[3]], 'strict').code).toBe(3)
    expect(ciResult([baseline, rows[3]], 'assertions').code).toBe(0)
    expect(ciResult([rows[5], r], 'assertions')).toMatchObject({ status: 'inconclusive', code: 1 })
    expect(ciResult([rows[5], r], 'report-only').code).toBe(0)
    const failure = ciResult(
      [{ ...r, outcome: 'CONFIGURATION_ERROR', message: 'PRIVATE_VERSION' }],
      'strict',
    )
    expect(failure).toMatchObject({ code: 2, status: 'infrastructure' })
    expect(failure.explanation).toContain('Check project dependencies')
    expect(JSON.stringify(failure)).not.toContain('PRIVATE_VERSION')
    expect(groups([r, { ...r, custom: { ...d, value: 1300 } }], 'profile')).toHaveLength(2)
    expect(stats(rows)).toMatchObject({
      total: 6,
      measured: 3,
      disrupted: 2,
      baselines: 1,
      assertions: 1,
      baseline: 1,
      infra: 1,
      cancelled: 1,
      inconclusive: 1,
      p95: null,
    })
    expect(
      stats(Array.from({ length: 20 }, (_, i) => ({ ...r, duration: 100 * i }))),
    ).toMatchObject({ median: 950, p95: 1805 })
    expect(stats([]).median).toBeNull()
    expect(filterRuns(rows, { to: Date.parse(r.started) })).toHaveLength(0)
    expect(groups(rows, 'project')[0].total).toBe(6)
    expect(filterRuns(rows, { browser: 'webkit' })).toEqual([])
    expect(r.reconnected).toBe(true)
    expect(r.events.find((x) => x.label === 'offline')?.duration).toBeGreaterThanOrEqual(1150)
    db.profiles.save({ ...d, value: 10000 }, d.id)
    await expect(run()).rejects.toThrow('changed')
    db.profiles.archive(d.id, true)
    await expect(run()).rejects.toThrow('archived')
    db.profiles.remove(d.id)
    expect(db.projects.run(r.id).custom).toEqual(d)
    expect(projectReport(db, r.id, 'html')).toContain('1200')
    const raw = new DatabaseSync(db.location)
    try {
      raw
        .prepare(
          "UPDATE project_runs SET summary=json_set(summary,'$.outcome','ASSERTION_FAILED') WHERE id=?",
        )
        .run(r.id)
      expect(db.projects.history('notes')).toEqual({ runs: [], unreadable: [r.id] })
      expect(db.projects.run(r.id).outcome).toBe('PASSED')
      expect(r.events.map((e) => e.label)).toEqual(
        expect.arrayContaining(['Suite passed', 'Test 1 · passed']),
      )
      for (const damaged of [
        {
          ...r,
          events: r.events
            .filter((e) => e.label !== 'Suite passed')
            .map((e, seq) => ({ ...e, seq })),
        },
        {
          ...r,
          events: r.events.map((e) =>
            e.label === 'Test 1 · passed' ? { ...e, label: 'Test 1 · skipped' } : e,
          ),
        },
        { ...r, checks: r.checks.slice(1) },
        { ...r, tests: 2 },
        {
          ...r,
          events: r.events.map((e) =>
            e.label === 'Application loaded' ? { ...e, label: 'Missing' } : e,
          ),
        },
        {
          ...r,
          events: r.events.map((e) =>
            e.label === 'Condition restored' ? { ...e, label: 'Missing' } : e,
          ),
        },
        { ...r, checks: r.checks.map((c) => ({ ...c, ms: c.ms + 1 })) },
        { ...r, recoveryMs: r.duration + 1 },
      ]) {
        raw.prepare('UPDATE project_runs SET body=? WHERE id=?').run(JSON.stringify(damaged), r.id)
        expect(db.projects.history().unreadable).toContain(r.id)
        expect(() => db.projects.run(r.id)).toThrow('Unreadable')
      }
      raw
        .prepare('UPDATE project_runs SET body=? WHERE id=?')
        .run(JSON.stringify({ ...r, outcome: 'ASSERTION_FAILED' }), r.id)
      expect(db.projects.history().unreadable).toContain(r.id)
      expect(() => db.projects.run(r.id)).toThrow('Unreadable')
      raw.prepare('UPDATE project_runs SET body=? WHERE id=?').run(JSON.stringify(r), r.id)
      expect(db.projects.run(r.id).outcome).toBe('PASSED')
    } finally {
      raw.close()
    }
    // Advance the wall clock past the retention limit without saving another run.
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(Date.parse(r.started) + 40 * 86400000)
      m.archive('notes')
      m.archive('notes', false)
      expect(db.projects.hasRun(r.id)).toBe(true)
      m.edit('notes', { ...notes(app.origin), retentionDays: 14 })
      expect(db.projects.hasRun(r.id)).toBe(false)
    } finally {
      vi.useRealTimers()
    }
    const old = m.archive('notes')
    m.remove('notes')
    const replacement = m.add(notes(app.origin))
    expect(() => m.remove('notes', old.revision)).toThrow('changed')
    expect(() => m.archive('notes', true, old.revision)).toThrow('changed')
    expect(m.get('notes').revision).toBe(replacement.revision)
    const stale = db.profiles.save(d)
    db.profiles.save({ ...d, value: 1350 }, d.id)
    expect(() => db.profiles.archive(d.id, true, stale)).toThrow('changed')
    expect(() => db.profiles.save(d, d.id, stale)).toThrow('changed')
    expect(() => db.profiles.remove(d.id)).toThrow('Archive')
  } finally {
    db.close()
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
