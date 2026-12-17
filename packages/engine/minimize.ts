import { schema, type Scenario, type Mode } from '../scenarios/index.ts'
import { shrinkDurations } from './timing.ts'
import { outcome, type Run } from '../shared/model.ts'

// Start with a known failing input. Try deleting progressively smaller contiguous
// blocks. Never mutate the accepted input during a rejected trial.
export async function minimize<T>(
  input: readonly T[],
  preserves: (candidate: T[]) => Promise<boolean>,
  budget = 40,
) {
  let best = [...input],
    size = 2,
    trials = 0
  while (best.length && trials < budget) {
    const width = Math.ceil(best.length / size)
    let changed = false
    for (let start = 0; start < best.length && trials < budget; start += width) {
      const candidate = [...best.slice(0, start), ...best.slice(start + width)]
      trials++
      if (await preserves(candidate)) {
        best = candidate
        size = Math.max(2, size - 1)
        changed = true
        break
      }
    }
    if (!changed) {
      if (size >= best.length) break
      size = Math.min(best.length, size * 2)
    }
  }
  return { best, trials }
}

type Probe = (s: Scenario, mode: Mode, baseline: boolean) => Promise<Run>
export interface ReductionEvidence {
  trial: number
  change: string
  buggy: Run
  baseline: Run
  corrected: Run
}
interface ReductionOptions {
  budget?: number
  retain?: (record: ReductionEvidence) => void
}
export async function minimizeRun(source: Run, probe: Probe, options: ReductionOptions = {}) {
  const budget = options.budget ?? 24
  if (!Number.isInteger(budget) || budget < 1 || budget > 24)
    throw Error('Reduction budget must be 1–24 trials')
  let trial = 0
  const target = source.checks.findIndex((c) => !c.pass)
  if (source.mode !== 'buggy' || source.baseline || outcome(source) !== 'FAIL' || target < 0)
    throw Error('Choose a failed, disrupted buggy run')
  const s = source.scenario
  async function preserves(s: Scenario, change: string) {
    const buggy = await probe(s, 'buggy', false)
    if (outcome(buggy) !== 'FAIL' || source.checks.some((c, i) => c.pass !== buggy.checks[i]?.pass))
      return false
    const normal = await probe(s, 'buggy', true)
    if (outcome(normal) !== 'PASS') return false
    const corrected = await probe(s, 'corrected', false)
    if (outcome(corrected) !== 'PASS') return false
    options.retain?.({ trial, change, buggy, baseline: normal, corrected })
    return true
  }
  if (!(await preserves(s, 'confirm source')))
    throw Error('Could not confirm the same failure with passing controls')
  // Keep declarations and expectations fixed. An orphaned trigger invalidates the candidate.
  const units = [
    ...s.workflow.slice(1).map((step) => ({ step })),
    ...s.conditions.map((condition) => ({ condition })),
  ]
  const materialize = (parts: typeof units) => ({
    ...s,
    workflow: [s.workflow[0], ...parts.flatMap((x) => ('step' in x ? [x.step] : []))],
    conditions: parts.flatMap((x) => ('condition' in x ? [x.condition] : [])),
  })
  const { best, trials } = await minimize(
    units,
    async (parts) => {
      trial++
      const parsed = schema.safeParse(materialize(parts))
      return (
        parsed.success &&
        (await preserves(parsed.data, 'retain ' + parts.length + ' steps and conditions'))
      )
    },
    budget,
  )
  const reduced = await shrinkDurations(
    materialize(best),
    budget - trials,
    async (candidate, change) => {
      trial++
      return preserves(candidate, change)
    },
  )
  return {
    scenario: reduced.scenario,
    trials: trials + reduced.trials,
    removed: units.length - best.length,
    shortened: reduced.shortened,
  }
}
