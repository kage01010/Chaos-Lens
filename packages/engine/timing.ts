import type { Scenario } from '../scenarios/index.ts'

// Search each duration in turn. A later, shorter outage can make a shorter
// recovery wait feasible, so revisit the others after accepting a change.
export async function shrinkDurations(
  source: Scenario,
  budget: number,
  accept: (scenario: Scenario, change: string) => Promise<boolean>,
) {
  let best = source,
    trials = 0,
    shortened = 0
  const fields = (['workflow', 'conditions'] as const).flatMap((section) =>
    source[section].flatMap((item, index) =>
      'duration' in item && item.duration > 1 ? [{ section, index, low: 0 }] : [],
    ),
  )
  while (trials < budget) {
    let attempted = false
    for (const field of fields) {
      if (trials >= budget) break
      const { section, index, low } = field
      const candidate = structuredClone(best)
      const item = candidate[section][index]
      if (!('duration' in item) || item.duration <= low + 1) continue
      const from = item.duration
      item.duration = Math.floor((low + from) / 2)
      attempted = true
      trials++
      if (
        await accept(
          candidate,
          section + '[' + index + '].duration ' + from + ' → ' + item.duration + ' ms',
        )
      ) {
        best = candidate
        shortened++
        for (const other of fields) if (other !== field) other.low = 0
      } else field.low = item.duration
    }
    if (!attempted) break
  }
  return { scenario: best, trials, shortened }
}
