import type { Summary, Run } from './model.ts'
export const tracks = [
  'Network',
  'Latency',
  'CPU',
  'Interaction',
  'API',
  'State',
  'Console',
  'Assertion',
  'Failure',
  'Recovery',
] as const
export function matchingRuns(r: Summary, runs: Summary[]) {
  const scenario = JSON.stringify(r.scenario)
  return runs.filter(
    (other) =>
      other.mode === r.mode &&
      other.baseline === r.baseline &&
      other.environment.width === r.environment.width &&
      other.environment.height === r.environment.height &&
      JSON.stringify(other.scenario) === scenario,
  )
}
export function outcome(r: Summary) {
  if (r.state !== 'COMPLETED') return r.state === 'FAILED' ? 'ERROR' : r.state
  return r.checks.every((c) => c.pass) ? 'PASS' : 'FAIL'
}
export function recovery(r: Pick<Run, 'events'>) {
  const loss = r.events.find((e) => e.track === 'Network' && e.label === 'offline')
  const restored = r.events.find(
    (e) => e.track === 'Recovery' && e.label === 'Online' && e.seq > (loss?.seq ?? Infinity),
  )
  if (!restored) return null
  // Limit the measurement to the first reconnect episode. The intentionally
  // broken editor can announce Saved even after a rejected request.
  const operations = new Map([
    ['Saved', 'POST /api/save'],
    ['Uploaded', 'POST /api/upload'],
    ['Completed', 'POST /api/process'],
  ])
  const responses = new Map<string, string | undefined>()
  for (const event of r.events) {
    if (event.seq <= restored.seq) continue
    if (event.track === 'Network' && event.label === 'offline') break
    if (event.track === 'API') responses.set(event.label, event.detail)
    const operation = event.track === 'State' && operations.get(event.label)
    if (operation && /^HTTP 2\d\d$/.test(responses.get(operation) ?? ''))
      return event.ms - restored.ms
  }
  return null
}
export function compare(a: Run, b: Run) {
  const rows = (r: Run) =>
    r.checks.map((c, i) => ({
      key:
        c.type +
        ' · ' +
        c.target +
        (c.within ? ' within ' + c.within + ' ms' : '') +
        ' #' +
        (1 +
          r.checks
            .slice(0, i)
            .filter((x) => x.type === c.type && x.target === c.target && x.within === c.within)
            .length),
      ...c,
    }))
  const left = rows(a),
    right = rows(b)
  return {
    durationDelta: b.duration - a.duration,
    recoveryMs: [recovery(a), recovery(b)],
    assertions: [...new Set([...left, ...right].map((c) => c.key))].map((key) => ({
      key,
      left: left.find((c) => c.key === key),
      right: right.find((c) => c.key === key),
    })),
  }
}
