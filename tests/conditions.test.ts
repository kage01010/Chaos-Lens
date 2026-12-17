import { test, expect } from 'vitest'
import { preset } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'
import { outcome } from '../packages/shared/model.ts'
test('timeout condition aborts fetch and retry completes', async () => {
  const s = preset('slow-backend')
  s.conditions = [{ type: 'timeout', duration: 400, before: 'process' }]
  s.workflow[2] = { action: 'wait', duration: 2800 }
  const run = await experiment(s, 'corrected')
  expect(outcome(run)).toBe('PASS')
  expect(run.events.some((e) => e.detail === 'net::ERR_ABORTED')).toBe(true)
})
test('a missed trigger is a configuration error, not a mismatch', async () => {
  const s = preset('interrupted-save')
  s.conditions = [{ type: 'navigate', at: 5000 }]
  const r = await experiment(s, 'buggy')
  expect(r.error?.kind).toBe('configuration')
  expect(r.checks).toHaveLength(0)
})
test('deadline cancels a long wait', async () => {
  const s = preset('interrupted-save')
  s.timeout = 1500
  s.workflow[3] = { action: 'wait', duration: 6000 }
  const r = await experiment(s, 'corrected')
  expect(r.error?.kind).toBe('timeout')
  expect(outcome(r)).toBe('ERROR')
})
test('corrected draft survives local navigation and autosave interruption', async () => {
  const s = preset('interrupted-save')
  s.workflow = [...s.workflow.slice(0, 2), { action: 'wait', duration: 2200 }]
  s.conditions = [{ type: 'offline', at: 800, duration: 750 }]
  const r = await experiment(s, 'corrected')
  expect(r.events.some((e) => e.detail?.includes('DISCONNECTED'))).toBe(true)
  expect(outcome(r)).toBe('PASS')
  s.conditions = [{ type: 'navigate', at: 500 }]
  const navigated = await experiment(s, 'corrected')
  expect(outcome(navigated)).toBe('PASS')
  expect(
    navigated.events.some((e) => e.label === 'POST /api/save' && e.detail === 'HTTP 200'),
  ).toBe(true)
})

test('the corrected form restores the last acknowledged step on reload', async () => {
  const s = preset('session-timeout')
  s.workflow = [...s.workflow.slice(0, 3), { action: 'wait', duration: 1500 }]
  s.conditions = [{ type: 'reload', at: 950 }]
  const run = await experiment(s, 'corrected')
  expect(outcome(run), JSON.stringify(run.error)).toBe('PASS')
  const ack = run.events.find((e) => e.detail === 'HTTP 200')
  const reload = run.events.find((e) => e.label === 'reload')
  expect(ack!.seq).toBeLessThan(reload!.seq)
  expect(run.checks.map((c) => c.actual)).toEqual(['Orion', 'Step 2 of 2'])
})
