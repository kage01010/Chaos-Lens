import { preview } from './custom.ts'
import type { ProjectSummary } from './projects.ts'

export const facets = [
  'project',
  'environment',
  'suite',
  'browser',
  'profile',
  'version',
  'commit',
  'release',
] as const
export type Facet = (typeof facets)[number]
export type Filters = Partial<Record<Facet, string>> & { from?: number; to?: number }
export function value(r: ProjectSummary, k: Facet): string {
  if (k === 'profile') return r.custom?.id ?? r.profile ?? 'Baseline'
  if (k === 'browser') return r.viewport.name
  return r[k] ?? 'Unspecified'
}
export function filterRuns(rows: ProjectSummary[], query: Filters) {
  return rows.filter((r) => {
    const t = Date.parse(r.started)
    return (
      t >= (query.from ?? 0) &&
      t < (query.to ?? Infinity) &&
      facets.every((k) => !query[k] || value(r, k) === query[k])
    )
  })
}
function percentile(xs: number[], p: number) {
  if (!xs.length) return null
  const sorted = [...xs].sort((a, b) => a - b)
  const i = (sorted.length - 1) * p
  const lower = sorted[Math.floor(i)]
  return Math.round(lower + (sorted[Math.ceil(i)] - lower) * (i % 1))
}
export function stats(rows: ProjectSummary[]) {
  const measured = rows.filter((r) =>
    ['PASSED', 'ASSERTION_FAILED', 'BASELINE_FAILED'].includes(r.outcome),
  )
  const durations = measured.map((r) => r.duration)
  const recoveries = rows.flatMap((r) => (r.recoveryMs === undefined ? [] : [r.recoveryMs]))
  const count = (o: string) => rows.filter((r) => r.outcome === o).length
  const passed = count('PASSED'),
    assertions = count('ASSERTION_FAILED'),
    baseline = count('BASELINE_FAILED')
  const disrupted = measured.filter((r) => r.mode === 'disrupted').length
  const cancelled = count('CANCELLED'),
    inconclusive = count('INCONCLUSIVE')
  return {
    total: rows.length,
    measured: measured.length,
    passed,
    assertions,
    baseline,
    disrupted,
    baselines: measured.length - disrupted,
    cancelled,
    inconclusive,
    infra: rows.length - measured.length - cancelled - inconclusive,
    median: percentile(durations, 0.5),
    p95: durations.length < 20 ? null : percentile(durations, 0.95),
    recovery: percentile(recoveries, 0.5),
    recoveryN: recoveries.length,
  }
}
export function groups(rows: ProjectSummary[], facet: Facet | 'day') {
  const map = new Map<string, ProjectSummary[]>()
  for (const r of rows) {
    const key =
      facet === 'profile' && r.custom
        ? r.custom.id + ' · ' + preview(r.custom)
        : facet === 'day'
          ? r.started.slice(0, 10)
          : value(r, facet)
    const group = map.get(key) ?? []
    group.push(r)
    map.set(key, group)
  }
  return Array.from(map, ([key, items]) => ({ key, ...stats(items) })).sort((a, b) =>
    a.key.localeCompare(b.key),
  )
}
