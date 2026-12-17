import { expect, test } from 'vitest'
import { recovery, compare } from '../packages/shared/metrics.ts'
import type { Run } from '../packages/shared/model.ts'
import { preset } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'

test('recovery uses sequence numbers to disambiguate events recorded in the same millisecond', () => {
  const trace: Pick<Run, 'events'> = {
    events: [
      { seq: 0, ms: 5, track: 'Network', label: 'offline' },
      { seq: 1, ms: 12, track: 'State', label: 'Saved' },
      { seq: 2, ms: 12, track: 'Recovery', label: 'Online' },
    ],
  }
  expect(recovery(trace)).toBeNull()
  trace.events.push(
    { seq: 3, ms: 12, track: 'API', label: 'POST /api/save', detail: 'HTTP 200' },
    { seq: 4, ms: 17, track: 'State', label: 'Saved' },
  )
  expect(recovery(trace)).toBe(5)
})
test('an ongoing disruption has a duration clipped to the experiment observation window', async () => {
  const s = preset('interrupted-save')
  s.conditions = [{ type: 'offline', before: 'save-button', duration: 60000 }]
  s.workflow[3] = { action: 'wait', duration: 200 }
  const run = await experiment(s, 'buggy')
  expect(run.state).toBe('COMPLETED')
  const outage = run.events.find((e) => e.label === 'offline')!
  expect(outage.duration).toBeGreaterThanOrEqual(190)
  expect(outage.duration).toBeLessThan(run.duration)
  expect(run.events.some((e) => e.label === 'offline ended')).toBe(false)
})

test('recovery requires the right acknowledgement before the next loss', () => {
  const trace: Pick<Run, 'events'> = {
    events: [
      { seq: 0, ms: 0, track: 'Network', label: 'offline' },
      { seq: 1, ms: 5, track: 'Recovery', label: 'Online' },
      { seq: 2, ms: 7, track: 'API', label: 'POST /api/save', detail: 'HTTP 503' },
      { seq: 3, ms: 7, track: 'API', label: 'POST /api/upload', detail: 'HTTP 200' },
      { seq: 4, ms: 9, track: 'State', label: 'Saved' },
      { seq: 5, ms: 10, track: 'Network', label: 'offline' },
      { seq: 6, ms: 14, track: 'Recovery', label: 'Online' },
      { seq: 7, ms: 16, track: 'API', label: 'POST /api/save', detail: 'HTTP 200' },
      { seq: 8, ms: 18, track: 'State', label: 'Saved' },
    ],
  }
  expect(recovery(trace)).toBeNull()
  trace.events[2].detail = 'HTTP 204'
  expect(recovery(trace)).toBe(4)
})
test('a failed save after reconnect cannot establish recovery', async () => {
  const s = preset('interrupted-save')
  s.conditions.push({ type: 'unavailable', at: 0, duration: 5000 })
  s.workflow.push({ action: 'click', target: 'save-button' }, { action: 'wait', duration: 350 })
  const run = await experiment(s, 'buggy')
  expect(run.events.some((e) => e.detail === 'HTTP 503')).toBe(true)
  expect(run.checks[1].actual).toBe('Saved')
  expect(recovery(run)).toBeNull()
  const other = structuredClone(run)
  other.checks[0].within = 2000
  const rows = compare(run, other).assertions
  expect(rows).toHaveLength(3)
  expect(rows.find((x) => x.key.includes('2000 ms'))?.left).toBeUndefined()
})
