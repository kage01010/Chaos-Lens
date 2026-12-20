import { documentHtml, grid, cliInvocation } from './document.ts'
import { preview } from '../shared/custom.ts'
import type { Store } from '../storage/index.ts'
import type { ProjectRun } from '../shared/projects.ts'
import { compareProjects } from '../shared/project-comparison.ts'
import { profiles } from '../shared/profiles.ts'

const limits =
  'Document load is a browser observation. A network reconnect does not establish application recovery. Timing includes setup and teardown. Assertion values, selectors, raw logs, paths and origins are omitted. This report cannot establish causation.'
function reproduction(r: ProjectRun) {
  return (
    cliInvocation +
    ' run --project ' +
    r.project +
    ' --suite ' +
    r.suite +
    ' --' +
    r.mode +
    (r.custom ? ' --custom ' + r.custom.id : r.profile ? ' --profile ' + r.profile : '') +
    ' --timeout ' +
    r.timeout +
    (r.details ? '' : ' --summary-only') +
    (r.environment === 'STAGING' ? ' --authorized' : '')
  )
}

export function projectReport(db: Store, id: string, format: string, peer?: string) {
  const first = db.projects.run(id)
  const other = peer ? db.projects.run(peer) : undefined
  const runs = other ? (first.mode === 'baseline' ? [first, other] : [other, first]) : [first]
  const diff = other ? compareProjects(first, other) : undefined
  if (diff && !diff.compatible)
    throw Error('Select the same suite, registration, browser and timeout for both modes.')
  const commands = runs.map(reproduction)
  const instructions =
    'Use the original reviewed registration and verify the spec fingerprint and saved profile values. If an ID has changed, been archived or deleted, recreate the recorded settings under a new ID before running. Reconfirm permissions before staging.'
  if (format === 'json')
    return JSON.stringify({ runs, comparison: diff, commands, instructions, limits }, null, 2)
  if (!['html', 'md'].includes(format)) throw Error('Choose html, md or json')
  const sections: Array<[string, string]> = []
  const status = diff?.outcome ?? first.outcome
  if (diff)
    sections.push([
      'Comparison',
      [
        diff.explanation,
        'Baseline     ' + diff.baseline,
        'Disrupted    ' + diff.disrupted,
        'Duration difference   ' + (diff.durationDelta > 0 ? '+' : '') + diff.durationDelta + ' ms',
        ...diff.assertions.map(
          (a) =>
            a.key +
            '   ' +
            observed(a.baseline) +
            ' → ' +
            observed(a.disrupted) +
            (a.changed ? '   changed' : ''),
        ),
      ].join('\n'),
    ])
  for (const r of runs) {
    sections.push([
      r.mode + ' · ' + r.outcome,
      [
        r.message,
        'Experiment   ' + r.id,
        'Batch        ' + r.batch,
        'Project      ' + r.name + ' / ' + r.project + ' · ' + r.environment,
        'Commit       ' + (r.commit ?? 'Unspecified'),
        'Release      ' + (r.release ?? 'Unspecified'),
        'Online to successful write   ' +
          (r.recoveryMs === undefined ? 'Unobserved' : r.recoveryMs + ' ms'),
        'Application  ' + (r.version ?? 'Version unspecified'),
        'Suite        ' + r.suite + ' · ' + (r.fingerprint || 'Fingerprint unavailable'),
        'Runtime      ' +
          (r.browser || 'No browser observation') +
          ' · ' +
          r.platform +
          ' · Playwright ' +
          (r.playwright || 'unavailable'),
        'Viewport     ' + r.viewport.width + ' × ' + r.viewport.height,
        'Profile      ' +
          (r.custom
            ? r.custom.name + ' · ' + preview(r.custom)
            : r.profile
              ? profiles[r.profile].detail
              : 'Baseline'),
        'Restoration  ' + (!r.profile ? 'No condition' : r.restored ? 'Observed' : 'Unconfirmed'),
        'Started      ' + r.started,
        'Ended        ' + r.ended,
        'Duration     ' + r.duration + ' ms / ' + r.timeout + ' ms budget',
        'Test count   ' + r.tests,
        'Page errors  ' + r.errors,
        'Document     ' + (r.ready ? 'Loaded' : 'Load unobserved'),
        'Reconnect    ' + (r.reconnected ? 'Online event observed' : 'Unobserved'),
        ...r.checks.map((c) => c.key + '   ' + observed(c.pass) + '   ' + c.ms + ' ms'),
      ].join('\n'),
    ])
    sections.push([
      r.mode + ' timeline',
      r.events
        .map(
          (e) =>
            String(e.ms).padStart(6) +
            ' ms   ' +
            e.track.padEnd(12) +
            e.label +
            (e.detail ? ' · ' + e.detail : '') +
            (e.duration === undefined ? '' : ' (' + e.duration + ' ms)'),
        )
        .join('\n'),
    ])
  }
  sections.push(
    ['Reproduction', [instructions, ...commands].join('\n')],
    ['Measurement limits', limits],
  )
  const title = 'Chaos Lens · ' + first.name + ' · ' + status
  if (format === 'md')
    return (
      '# ' +
      title +
      '\n\n' +
      (diff?.explanation ?? first.message) +
      '\n\n' +
      sections
        .map(
          ([h, v]) =>
            '## ' +
            h +
            '\n\n' +
            v
              .split('\n')
              .map((t) => '    ' + t)
              .join('\n'),
        )
        .join('\n\n') +
      '\n'
    )
  const tables: Record<string, string> = {}
  if (diff)
    tables.Comparison =
      grid(
        ['Mode', 'Outcome', 'Duration'],
        runs.map((r) => [r.mode, r.outcome, r.duration + ' ms']),
      ) +
      grid(['Change', 'Disrupted minus baseline'], [['Duration', diff.durationDelta + ' ms']]) +
      grid(
        ['Assertion', 'Baseline', 'Disrupted'],
        diff.assertions.map((a) => [
          a.key + (a.changed ? ' · changed' : ''),
          observed(a.baseline),
          observed(a.disrupted),
        ]),
      )
  for (const r of runs)
    tables[r.mode + ' timeline'] = grid(
      ['Time', 'Track', 'Observation', 'Detail'],
      r.events.map((e) => [
        e.ms + ' ms',
        e.track,
        e.label,
        (e.detail ?? '') + (e.duration === undefined ? '' : ' · ' + e.duration + ' ms'),
      ]),
    )
  return documentHtml(
    first.name,
    'PLAYWRIGHT / ' + first.environment,
    status,
    diff?.explanation ?? first.message,
    sections,
    tables,
  )
}
function observed(x: boolean | null) {
  return x === null ? 'Unobserved' : x ? 'Passed' : 'Failed'
}
