import { test, expect } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { preset, parseScenario, schema } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'
import { store } from '../packages/storage/index.ts'
import { outcome } from '../packages/shared/model.ts'
import { random } from '../apps/playground/index.ts'
const s = preset('interrupted-save')
test('invalid scenarios are rejected before launch', () => {
  expect(() => parseScenario('')).toThrow()
  for (const bad of [
    { fixture: 'http://localhost' },
    { fixture: undefined },
    { workflow: [] },
    { conditions: [{ type: 'offline', duration: -1, at: 1 }] },
    { conditions: [{ type: 'unknown', at: 0 }] },
    { conditions: [{ type: 'offline', duration: 1, before: 'missing' }] },
    { shell: 'ls' },
  ]) {
    expect(schema.safeParse({ ...s, ...bad }).success).toBe(false)
  }
})
test('explicit YAML timeout overrides the configured default', () => {
  const raw = JSON.stringify({ ...s, timeout: undefined })
  expect(parseScenario(raw, 7000).timeout).toBe(7000)
  expect(parseScenario(JSON.stringify(s), 7000).timeout).toBe(15000)
})
test('seeded stream', () => {
  const stream = (seed: number) => Array.from({ length: 6 }, random(seed))
  expect(stream(42)).toEqual(stream(42))
  expect(stream(42)).not.toEqual(stream(43))
})
test('cancellation closes page and preserves a terminal record', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-'))
  const db = store(dir)
  try {
    const abort = new AbortController()
    let closed = false
    const run = await experiment(s, 'buggy', {
      signal: abort.signal,
      store: db,
      onPage: async (p) => {
        p.on('close', () => (closed = true))
      },
      notify: (e) => {
        if (e.label === 'offline') abort.abort()
      },
    })
    expect(closed).toBe(true)
    expect(db.get(run.id).state).toBe('CANCELLED')
    expect(db.list()).toHaveLength(1)
    const conn = new DatabaseSync(db.location)
    conn.exec("UPDATE runs SET body='broken'")
    conn.close()
    const other = { ...run, id: crypto.randomUUID() }
    db.save(other)
    expect(db.history().unreadable).toEqual([run.id])
    expect(db.list().map((row) => row.id)).toEqual([other.id])
    db.remove(other.id)
    expect(() => db.get(run.id)).toThrow('Corrupt')
    db.remove(run.id)
    expect(db.list()).toHaveLength(0)
  } finally {
    db.close()
    rmSync(dir, { recursive: true })
  }
})
test('unexpected closure is a browser error', async () => {
  const run = await experiment(s, 'buggy', { onPage: (p) => p.close() })
  expect(outcome(run)).toBe('ERROR')
  expect(run.error?.kind).toBe('browser')
})
test('unexpected closure interrupts an in-progress workflow wait', async () => {
  const input = preset('interrupted-save')
  input.timeout = 3000
  input.workflow[3] = { action: 'wait', duration: 8000 }
  let close: () => Promise<void>
  const run = await experiment(input, 'corrected', {
    onPage: async (page) => {
      close = () => page.close()
    },
    notify: (e) => {
      if (e.track === 'Interaction' && e.label === 'wait') void close()
    },
  })
  expect(run.events.some((e) => e.label === 'wait')).toBe(true)
  expect(run.error?.kind).toBe('browser')
  expect(run.checks).toEqual([])
})
test('baseline and overlapping interruptions', async () => {
  const plain = await experiment(s, 'buggy', { baseline: true })
  expect(outcome(plain)).toBe('PASS')
  const run = await experiment(
    {
      ...s,
      conditions: [...s.conditions, { type: 'offline', before: 'save-button', duration: 250 }],
    },
    'corrected',
  )
  expect(outcome(run)).toBe('PASS')
  expect(run.events.filter((e) => e.label === 'Online')).toHaveLength(1)
})

test('YAML size is constrained by UTF-8 bytes, including comments', () => {
  const prefix = JSON.stringify(s) + '\n#'
  const fit = prefix + ' '.repeat(65536 - Buffer.byteLength(prefix))
  expect(parseScenario(fit)).toEqual(s)
  expect(() => parseScenario(prefix + '文'.repeat(24000))).toThrow('64 KiB')
})
