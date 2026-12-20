import { preview } from '../../../packages/shared/custom.ts'
import { useState, useEffect } from 'react'
import { Download, GitCompareArrows, Trash2, CheckCheck, Activity } from 'lucide-react'
import { errorMessage, api, go, complain, time } from './session.ts'
import { ResultBadge } from './ProjectStatus.tsx'
import { Loading, LoadError } from './Status.tsx'
import { Timeline } from './Timeline.tsx'
import type { ProjectList, ProjectRun } from '../../../packages/shared/projects.ts'
import { profiles } from '../../../packages/shared/profiles.ts'
import { compareProjects, compatible } from '../../../packages/shared/project-comparison.ts'

function mark(pass: boolean | null) {
  return (
    <span className={pass === true ? 'PASS' : pass === false ? 'FAIL' : ''}>
      {pass === null ? 'Unobserved' : pass ? 'Passed' : 'Failed'}
    </span>
  )
}
export function ProjectResult({ id, other }: { id: string; other: string }) {
  const [value, set] = useState<{ records: ProjectRun[]; data: ProjectList }>()
  const [error, fail] = useState('')
  const [n, retry] = useState(0)
  useEffect(() => {
    let live = true
    fail('')
    Promise.all([
      api<ProjectList>('projects'),
      Promise.all([id, other].filter(Boolean).map((k) => api<ProjectRun>('project-runs/' + k))),
    ])
      .then(([data, records]) => {
        if (live) set({ data, records })
      })
      .catch((e) => {
        if (live) fail(errorMessage(e))
      })
    return () => {
      live = false
    }
  }, [id, other, n])
  if (error) return <LoadError message={error} retry={() => retry(n + 1)} />
  if (!value) return <Loading label="Loading project evidence…" />
  const { data, records } = value
  const r = records[0]
  const peer = records[1]
  const diff = peer ? compareProjects(r, peer) : undefined
  const ordered = peer && r.mode === 'disrupted' ? [peer, r] : records
  const choices = data.runs.filter((s) => compatible(s, r))
  const p = data.projects.find((x) => x.id === r.project)
  const details = ordered.map((row) => ({ ...row, scenario: { name: row.suite } }))
  return (
    <>
      <div className="heading detail-heading">
        <div>
          <div className="row">
            <h1>{r.name}</h1>
            <ResultBadge value={diff?.outcome ?? r.outcome} />
            <span className="env">{r.environment}</span>
          </div>
          <p>
            <a href={'#project/' + r.project}>Project history</a> · <code>{r.suite}</code> ·{' '}
            {time(r.started)} · {r.version || 'Version unspecified'}
          </p>
        </div>
        <div className="row">
          {!peer && (
            <button
              title="Delete project run"
              onClick={async () => {
                if (confirm('Delete this stored project result?')) {
                  try {
                    await api('project-runs/' + id, undefined, 'DELETE')
                    go('project/' + r.project)
                  } catch (e) {
                    complain(e)
                  }
                }
              }}
            >
              <Trash2 />
            </button>
          )}
          {p && !p.archived && (
            <a className="button primary" href={'#new/' + p.id}>
              New experiment
            </a>
          )}
        </div>
      </div>
      <div className="spread">
        <label className="row">
          <GitCompareArrows />
          Compare with
          <select
            aria-label="Compare with"
            value={other}
            onChange={(e) => go('result/' + id + (e.target.value ? '/' + e.target.value : ''))}
          >
            <option value="">Single run</option>
            {peer && !diff?.compatible && <option value={peer.id}>Incompatible run</option>}
            {choices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.mode} ·{' '}
                {s.custom ? s.custom.name + ' · ' + preview(s.custom) : (s.profile ?? 'control')} ·{' '}
                {time(s.started)} · {s.id.slice(0, 8)}
              </option>
            ))}
          </select>
        </label>
        {(!diff || diff.compatible) && (
          <div className="row">
            <Download />
            Export report{' '}
            {['html', 'md', 'json'].map((f) => (
              <a
                className="button"
                key={f}
                download
                href={'/api/project-reports/' + r.id + '/' + f + (other ? '?peer=' + other : '')}
              >
                {f.toUpperCase()}
              </a>
            ))}
          </div>
        )}
      </div>
      <section className="panel evidence">
        <div className="panel-title">
          <h2>
            <Activity />
            {diff ? 'Baseline comparison' : 'Run outcome'}
          </h2>
          {diff && diff.compatible && (
            <code>
              Duration Δ {diff.durationDelta > 0 ? '+' : ''}
              {diff.durationDelta} ms
            </code>
          )}
        </div>
        <p className="pad">{diff?.explanation ?? r.message}</p>
        <div className="split">
          {ordered.map((row) => (
            <div className="evidence-run" key={row.id}>
              <div className="spread">
                <a href={'#result/' + row.id}>
                  <strong>
                    {row.custom
                      ? row.custom.name + ' · ' + preview(row.custom)
                      : row.profile
                        ? profiles[row.profile].name
                        : 'Baseline'}
                  </strong>{' '}
                  · <code>{row.id.slice(0, 8)}</code>
                </a>
                <ResultBadge value={row.outcome} />
              </div>
              <div className="meta">
                <span>{row.duration} ms</span>
                <span>
                  {row.checks.filter((c) => c.pass).length}/{row.checks.length} checks
                </span>
                <span>{row.ready ? 'Document loaded' : 'Load unobserved'}</span>
                <span>{row.errors} page errors</span>
                {row.profile && (
                  <span>{row.restored ? 'Condition restored' : 'Restore unconfirmed'}</span>
                )}
                {row.reconnected && <span>Online observed</span>}
              </div>
              {peer && row.outcome !== 'PASSED' && <p>{row.message}</p>}
            </div>
          ))}
        </div>
      </section>
      {(!diff || diff.compatible) && (
        <>
          <Timeline runs={details} key={records.map((x) => x.id).join(',')} />
          <section className="panel">
            <div className="panel-title">
              <h2>
                <CheckCheck />
                Assertion results
              </h2>
              <small>Test · source line and column</small>
            </div>
            <div className="table-wrap project-checks">
              <table>
                <thead>
                  <tr>
                    <th>Check</th>
                    {ordered.map((x) => (
                      <th key={x.id}>{x.mode}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {diff
                    ? diff.assertions.map((c) => (
                        <tr key={c.key}>
                          <td>
                            {c.key}
                            {c.changed ? ' · changed' : ''}
                          </td>
                          <td>{mark(c.baseline)}</td>
                          <td>{mark(c.disrupted)}</td>
                        </tr>
                      ))
                    : r.checks.map((c) => (
                        <tr key={c.key}>
                          <td>{c.key}</td>
                          <td>{mark(c.pass)}</td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {!ordered.some((x) => x.checks.length > 0) && (
              <p className="pad">No assertion observations.</p>
            )}
            <details>
              <summary>Environment &amp; reproduction</summary>
              {ordered.map((row) => (
                <pre key={row.id}>
                  {JSON.stringify(
                    {
                      id: row.id,
                      browser: row.browser,
                      platform: row.platform,
                      playwright: row.playwright,
                      timeout: row.timeout,
                      viewport: row.viewport,
                      profile: row.custom ?? row.profile,
                      fingerprint: row.fingerprint,
                    },
                    null,
                    2,
                  )}
                </pre>
              ))}
            </details>
          </section>
        </>
      )}
    </>
  )
}
