import { test, expect } from 'vitest'
import { preset, schema } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'
import { outcome } from '../packages/shared/model.ts'
import { report, regression } from '../packages/reporter/index.ts'

function asynchronousSave() {
  const s = preset('interrupted-save')
  s.workflow.pop()
  s.assertions = [
    { type: 'text', target: 'status', expected: 'Saved', within: 1700 },
    { type: 'visible', target: 'recovery-indicator', within: 1300 },
    { type: 'text-preserved', target: 'editor', expected: 'My important document' },
  ]
  return s
}
test('bound checks span reconnection, retain order and carry through export', async () => {
  const run = await experiment(asynchronousSave(), 'corrected')
  expect(outcome(run), JSON.stringify(run.error)).toBe('PASS')
  expect(run.checks.map((c) => c.actual)).toEqual(['Saved', 'true', 'My important document'])
  const checks = run.events.filter((e) => e.track === 'Assertion')
  expect(checks[0].duration).toBeGreaterThan(150)
  expect(checks[2].duration!).toBeLessThan(checks[0].duration!)
  expect(regression(run)).toContain('"within": 1700')
  expect(report(run, 'md')).toContain('within 1700 ms')
})
test('independent expiry records a mismatch even if a concurrent check passes later', async () => {
  const s = asynchronousSave()
  s.assertions[1].within = 180
  const run = await experiment(s, 'corrected')
  expect(outcome(run)).toBe('FAIL')
  expect(run.checks.map((c) => c.pass)).toEqual([true, false, true])
  expect(run.checks[1].actual).toBe('false')
})
test('cancelled observation cannot publish a failure', async () => {
  const ctrl = new AbortController()
  const run = await experiment(asynchronousSave(), 'corrected', {
    signal: ctrl.signal,
    notify: (e) => {
      if (e.track === 'Assertion') ctrl.abort()
    },
  })
  expect(run.state).toBe('CANCELLED')
  expect(run.checks).toHaveLength(0)
  expect(run.events.filter((e) => e.track === 'Failure')).toHaveLength(0)
})
test('the global deadline wins over a longer assertion window', async () => {
  const s = asynchronousSave()
  s.timeout = 1600
  s.assertions = [{ type: 'text', target: 'status', expected: 'Never', within: 5000 }]
  const run = await experiment(s, 'corrected')
  expect(run.error?.kind).toBe('timeout')
  expect(run.checks).toHaveLength(0)
})
test('invalid observation windows are rejected', () => {
  const s = asynchronousSave()
  for (const within of [0, -1, 60001, 1.25]) {
    s.assertions[0].within = within
    expect(schema.safeParse(s).success).toBe(false)
  }
})
