import type { ProjectRun, ProjectSummary } from './projects.ts'

export function compatible(a: ProjectSummary, b: ProjectSummary) {
  return (
    a.project === b.project &&
    a.revision === b.revision &&
    a.environment === b.environment &&
    a.suite === b.suite &&
    a.mode !== b.mode &&
    a.fingerprint === b.fingerprint &&
    a.timeout === b.timeout &&
    a.browser === b.browser &&
    a.playwright === b.playwright &&
    a.platform === b.platform
  )
}
export function compareProjects(a: ProjectRun, b: ProjectRun) {
  const [baseline, disrupted] = a.mode === 'baseline' ? [a, b] : [b, a]
  const same = compatible(a, b)
  const assertions = [...new Set([...baseline.checks, ...disrupted.checks].map((c) => c.key))].map(
    (key) => {
      const left = baseline.checks.find((x) => x.key === key)?.pass ?? null
      const right = disrupted.checks.find((x) => x.key === key)?.pass ?? null
      return { key, baseline: left, disrupted: right, changed: left !== right }
    },
  )
  const outcome: ProjectRun['outcome'] =
    !same ||
    baseline.outcome !== 'PASSED' ||
    !['PASSED', 'ASSERTION_FAILED'].includes(disrupted.outcome)
      ? 'INCONCLUSIVE'
      : disrupted.outcome === 'ASSERTION_FAILED'
        ? 'ASSERTION_FAILED'
        : 'PASSED'
  const explanation = !same
    ? 'Inputs or runtime differ. These results are not comparable.'
    : baseline.outcome !== 'PASSED'
      ? 'The baseline did not pass. A disruption effect cannot be established.'
      : outcome === 'INCONCLUSIVE'
        ? 'The disrupted run did not provide a complete observation.'
        : outcome === 'ASSERTION_FAILED'
          ? 'An assertion failed under disruption. Reproduce the difference before drawing a causal conclusion.'
          : 'Both runs passed their recorded checks.'
  return {
    outcome,
    explanation,
    compatible: same,
    baseline: baseline.outcome,
    disrupted: disrupted.outcome,
    durationDelta: disrupted.duration - baseline.duration,
    assertions,
  }
}
export function exitCode(runs: ProjectRun[]) {
  if (runs.some((r) => r.outcome === 'CANCELLED')) return 130
  if (runs.some((r) => !['PASSED', 'ASSERTION_FAILED', 'BASELINE_FAILED'].includes(r.outcome)))
    return 2
  if (runs.length === 2 && !compatible(runs[0], runs[1])) return 2
  return runs.some((r) => r.outcome !== 'PASSED') ? 1 : 0
}
