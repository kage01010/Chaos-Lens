import { expect, test } from 'vitest'
import { shrinkDurations } from '../packages/engine/timing.ts'
import { minimizeRun, type ReductionEvidence } from '../packages/engine/minimize.ts'
import { preset, type Scenario } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'

function times(s: Scenario) {
  const wait = s.workflow.find((step) => step.action === 'wait')
  const fault = s.conditions[0]
  return { wait: wait?.duration ?? 0, offline: fault && 'duration' in fault ? fault.duration : 0 }
}
test('duration search respects a hard candidate budget and leaves the source alone', async () => {
  const input = preset('interrupted-save')
  const limited = await shrinkDurations(input, 2, async () => true)
  expect(limited.trials).toBe(2)
  expect(times(limited.scenario)).toEqual({ wait: 500, offline: 250 })
  expect(times(input)).toEqual({ wait: 1000, offline: 500 })
  const result = await shrinkDurations(
    input,
    50,
    async (s) => times(s).wait >= 550 && times(s).offline >= 215,
  )
  expect(times(result.scenario)).toEqual({ wait: 550, offline: 215 })
  const zero = await shrinkDurations(input, 0, async () => true)
  expect(zero.scenario).toEqual(input)
  expect(zero.trials).toBe(0)
})
test('accepted reductions contain all three traces and keep the failure signature', async () => {
  const s = preset('interrupted-save')
  const source = await experiment(s, 'buggy')
  expect(source.checks.map((c) => c.pass)).toEqual([false, true])
  const kept: ReductionEvidence[] = []
  const result = await minimizeRun(
    source,
    async (scenario, mode, baseline) => {
      const { wait, offline } = times(scenario)
      const typed = scenario.workflow.some((a) => a.action === 'type')
      const checks = source.checks.map((original, i) => {
        const pass = i === 1 ? wait >= 450 : typed && (mode === 'corrected' || baseline || !offline)
        return { ...original, pass, actual: pass ? original.expected : '' }
      })
      return { ...source, scenario, mode, baseline, checks }
    },
    { budget: 14, retain: (record) => kept.push(record) },
  )
  expect(kept[0].trial).toBe(0)
  expect(result.shortened).toBeGreaterThan(0)
  expect(result.trials).toBeLessThanOrEqual(14)
  expect(times(result.scenario).wait).toBeGreaterThanOrEqual(450)
  expect(kept.at(-1)?.buggy.scenario).toEqual(result.scenario)
  for (const item of kept) {
    expect(item.buggy.checks.map((c) => c.pass)).toEqual([false, true])
    expect(item.baseline.checks.every((c) => c.pass)).toBe(true)
    expect(item.corrected.checks.every((c) => c.pass)).toBe(true)
  }
  await expect(minimizeRun(source, async () => source, { budget: 0 })).rejects.toThrow('budget')
})
