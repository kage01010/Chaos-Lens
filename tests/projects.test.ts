import { test, expect } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { store } from '../packages/storage/index.ts'
import { projectManager, diagnose, resolveSuite } from '../packages/engine/projects.ts'
import { validateExecution } from '../packages/engine/registered.ts'
import { experiment } from '../packages/engine/index.ts'
import { preset } from '../packages/scenarios/index.ts'
import { notes } from './project-helper.ts'

test('unversioned history migrates intact and project changes survive reopen', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-upgrade-'))
  const r = await experiment(preset('interrupted-save'), 'buggy')
  const raw = new DatabaseSync(join(dir, 'runs.sqlite'))
  raw.exec('CREATE TABLE runs(id TEXT PRIMARY KEY,started TEXT,body TEXT,image TEXT)')
  raw
    .prepare('INSERT INTO runs VALUES (?,?,?,?)')
    .run(r.id, r.started, JSON.stringify({ ...r, screenshot: undefined }), r.screenshot!)
  raw.close()
  let db = store(dir)
  try {
    const m = projectManager(db)
    const p = m.add(notes())
    expect(m.list().active).toBe('notes')
    expect(() => m.add(notes())).toThrow('already')
    m.add({ ...notes(), id: 'second' })
    m.select('notes')
    const edited = m.edit('notes', { ...notes(), name: 'Observation' }, p.revision)
    expect(edited.created).toBe(p.created)
    expect(() => m.edit('notes', notes(), p.revision)).toThrow('changed')
    m.archive('notes')
    expect(m.list().active).toBeNull()
    expect(() => validateExecution(db, { project: 'notes' })).toThrow('archived')
    db.close()
    db = store(dir)
    const next = projectManager(db)
    expect(next.get('notes').archived).toBe(true)
    next.archive('notes', false)
    next.remove('second')
    expect(next.list().projects.map((x) => x.name)).toEqual(['Observation'])
    expect(db.get(r.id).screenshot).toBe(r.screenshot)
    expect(db.get(r.id).checks).toEqual(r.checks)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('project boundary requires reviewed files, explicit trust and an exact origin', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-boundary-'))
  const db = store(dir)
  try {
    const m = projectManager(db)
    for (const invalid of [
      { directory: 'does-not-exist' },
      { trusted: false },
      { selected: 'unknown' },
      { config: '../playwright.config.ts' },
      { suites: [{ id: 'save', file: 'absent.spec.ts' }] },
      { suites: [{ id: 'save', file: '../other.spec.ts' }] },
      { origin: 'http://127.0.0.1:8080/login' },
      { origin: 'http://user:password@127.0.0.1:3000' },
      { origin: 'https://unapproved.invalid' },
      { origin: 'http://localhost:3000?token=value' },
      { environment: 'STAGING' },
      { environment: 'STAGING', authorized: true, origin: 'http://staging.invalid' },
      { browser: { name: 'firefox' } },
      { command: 'ignored commands must be rejected' },
    ])
      expect(() => m.add({ ...notes(), ...invalid })).toThrow()
    expect(m.list().projects).toHaveLength(0)
    const p = m.add({
      ...notes(),
      environment: 'STAGING',
      authorized: true,
      origin: 'https://staging.invalid',
    })
    expect(() => validateExecution(db, { project: p.id })).toThrow('authorization')
    expect(validateExecution(db, { project: p.id, authorized: true }).project.environment).toBe(
      'STAGING',
    )
    expect(() =>
      validateExecution(db, { project: p.id, authorized: true, suite: 'another' }),
    ).toThrow('registered suite')
    expect(() =>
      validateExecution(db, { project: p.id, authorized: true, profile: 'arbitrary' }),
    ).toThrow()
    expect((await diagnose(p)).status).toBe('UNCHECKED')
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('missing project dependencies are detected without importing project code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-nodeps-'))
  const db = store(dir)
  try {
    writeFileSync(join(dir, 'package.json'), '{}')
    for (const file of ['playwright.config.ts', 'missing.spec.ts'])
      writeFileSync(join(dir, file), 'throw Error("must never be loaded")')
    const p = projectManager(db).add({
      ...notes(),
      directory: resolve(dir),
      suites: [{ id: 'save', file: 'missing.spec.ts' }],
    })
    expect(() => resolveSuite(p, 'save')).toThrow('@playwright/test')
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
