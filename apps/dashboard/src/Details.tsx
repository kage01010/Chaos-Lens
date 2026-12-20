import { useState, useEffect } from 'react'
import {
  RotateCcw,
  Trash2,
  Download,
  CheckCheck,
  ArrowLeftRight,
  GitCompareArrows,
  Clock3,
  ListChecks,
  Hash,
  Timer,
  Activity,
  CircleX,
  CircleCheck,
} from 'lucide-react'
import {
  errorMessage,
  api,
  compare,
  outcome,
  complain,
  useLab,
  go,
  time,
  seconds,
  type Run,
} from './session.ts'
import { matchingRuns } from '../../../packages/shared/metrics.ts'
import { Timeline } from './Timeline.tsx'
import { Loading, LoadError } from './Status.tsx'
import { Badge } from './History.tsx'

function useRun(id?: string) {
  const [run, set] = useState<Run>()
  const [error, fail] = useState('')
  const [attempt, repeat] = useState(0)
  useEffect(() => {
    let live = true
    fail('')
    if (id)
      api<Run>('runs/' + id)
        .then((r) => {
          if (live) set(r)
        })
        .catch((error) => {
          if (live) fail(errorMessage(error))
        })
    return () => {
      live = false
    }
  }, [id, attempt])
  return { data: run?.id === id ? run : undefined, error, retry: () => repeat((n) => n + 1) }
}
export function Details({ id }: { id: string }) {
  const { data: r, error, retry } = useRun(id)
  const { busy, progress, connected, launch, reload, runs } = useLab()
  if (error) return <LoadError message={error} retry={retry} />
  if (!r) return <Loading label="Loading trace…" />
  const s = r.scenario
  const matching = matchingRuns(r, runs)
  const observed = matching.filter((row) => row.state === 'COMPLETED')
  return (
    <>
      <div className="heading detail-heading">
        <div>
          <div className="row">
            <h1>{s.name}</h1>
            <Badge run={r} />
          </div>
          <p>
            <code>{s.fixture}</code> · {r.mode} · {r.baseline ? 'baseline' : 'disrupted'} ·{' '}
            {time(r.started)}
          </p>
        </div>
        <div className="row">
          <button
            title="Delete run"
            onClick={async () => {
              if (confirm('Delete this run and its screenshot?')) {
                try {
                  await api('runs/' + id, undefined, 'DELETE')
                  await reload()
                  useLab.setState({ pair: [] })
                  go('experiments')
                } catch (error) {
                  complain(error)
                }
              }
            }}
          >
            <Trash2 />
          </button>
          <button
            onClick={() => {
              useLab.setState({ pair: [id] })
              go('comparison')
            }}
          >
            <ArrowLeftRight />
            Compare
          </button>
          <button
            className="primary"
            disabled={busy || !!progress || !connected}
            onClick={() => launch({ replay: id })}
          >
            <RotateCcw />
            Replay
          </button>
        </div>
      </div>

      <div className="meta">
        <span>
          <Clock3 />
          Duration <code>{r.duration} ms</code>
        </span>
        <span>
          <ListChecks />
          Passed{' '}
          <code>
            {r.checks.length
              ? r.checks.filter((a) => a.pass).length + ' / ' + r.checks.length
              : '—'}
          </code>
        </span>
        <span>
          <Timer />
          Deadline <code>{seconds(s.timeout)}</code>
        </span>
        <span>
          <Hash />
          Seed <code>{s.seed}</code>
        </span>
        {matching.length > 1 && (
          <span title="Matching configuration, mode, and viewport">
            <Activity />
            Matching failures{' '}
            <code>
              {observed.length
                ? observed.filter((row) => outcome(row) === 'FAIL').length + ' / ' + observed.length
                : '—'}
            </code>
          </span>
        )}
        <span>
          <code>{r.environment.browser || 'Browser unavailable'}</code>
        </span>
      </div>
      {r.error && (
        <div className="error">
          {r.error.kind} · {r.error.message}
        </div>
      )}
      <Timeline runs={[r]} key={id} />
      <div className="split results">
        <section className="panel">
          <div className="panel-title">
            <h2>
              <CheckCheck />
              Assertions
            </h2>
          </div>
          {!r.checks.length && (
            <p className="pad">This run ended before any assertions were recorded.</p>
          )}
          {r.checks.map((a, i) => (
            <div key={i} className="check">
              <div className="spread">
                <strong>
                  {a.type} · {a.target}
                  {a.within && ' · within ' + a.within + ' ms'}
                </strong>
                <span className={'row ' + (a.pass ? 'PASS' : 'FAIL')}>
                  {a.pass ? <CircleCheck /> : <CircleX />}
                  {a.pass ? 'Pass' : 'Fail'}
                </span>
              </div>
              <code>
                Expected {JSON.stringify(a.expected)} · Observed {JSON.stringify(a.actual)}
              </code>
            </div>
          ))}
          <details>
            <summary>Scenario &amp; conditions</summary>
            <pre>{JSON.stringify(s, null, 2)}</pre>
          </details>
          <details>
            <summary>Run environment</summary>
            <pre>
              {JSON.stringify(
                { id: r.id, ...r.environment, started: r.started, ended: r.ended },
                null,
                2,
              )}
            </pre>
          </details>
        </section>
        <section className="panel">
          <div className="panel-title">
            <h2>
              <Download />
              Export run
            </h2>
          </div>
          <div className="row pad">
            {['html', 'md', 'json', ...(r.state === 'COMPLETED' ? ['spec.ts'] : [])].map((f) => (
              <a key={f} className="button" download href={'/api/download/' + id + '/' + f}>
                {f === 'spec.ts' ? 'Playwright' : f.toUpperCase()}
              </a>
            ))}
          </div>
          {r.screenshot && (
            <details>
              <summary>Final screenshot</summary>
              <img alt="Final fixture state" src={'data:image/png;base64,' + r.screenshot} />
            </details>
          )}
        </section>
      </div>
    </>
  )
}
export function Comparison() {
  const { pair, runs } = useLab()
  const ids = [
    pair[0] ?? runs[0]?.id,
    pair[1] ?? runs.find((r) => r.id !== (pair[0] ?? runs[0]?.id))?.id,
  ]
  const a = useRun(ids[0]),
    b = useRun(ids[1])
  const left = a.data,
    right = b.data
  const problem = a.error ? a : b
  const diff = left && right ? compare(left, right) : undefined
  return (
    <>
      <div className="heading">
        <div>
          <h1>Comparison</h1>
          <p>Two playground traces aligned to experiment start.</p>
          <a href="#records">Compare project runs →</a>
        </div>
      </div>
      {runs.length < 2 ? (
        <div className="panel empty">
          <GitCompareArrows />
          <h2>Two runs needed</h2>
          <p>Run a scenario in buggy and corrected modes to compare its assertions and timeline.</p>
          <a className="button primary" href="#scenarios">
            Choose a scenario
          </a>
        </div>
      ) : (
        <div className="split">
          {ids.map((id, i) => (
            <select
              aria-label={i ? 'Right run' : 'Left run'}
              key={i}
              value={id}
              onChange={(e) =>
                useLab.setState({ pair: ids.map((v, j) => (i === j ? e.target.value : v)) })
              }
            >
              {runs.map((r) => (
                <option disabled={r.id === ids[1 - i]} value={r.id} key={r.id}>
                  {r.scenario.name} · {r.mode} · {r.baseline ? 'baseline' : 'disrupted'} ·{' '}
                  {r.id.slice(0, 8)}
                </option>
              ))}
            </select>
          ))}
        </div>
      )}
      {runs.length >= 2 &&
        !diff &&
        (problem.error ? (
          <LoadError message={problem.error} retry={problem.retry} />
        ) : (
          <Loading label="Loading both traces…" />
        ))}
      {left && right && diff && (
        <>
          <div className="panel table-wrap comparison-data">
            <table>
              <thead>
                <tr>
                  <th>Observation</th>
                  <th>
                    <Badge run={left} /> A · {left.mode}
                  </th>
                  <th>
                    <Badge run={right} /> B · {right.mode}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Duration</td>
                  <td>{left.duration} ms</td>
                  <td>
                    {right.duration} ms ({diff.durationDelta > 0 ? '+' : ''}
                    {diff.durationDelta} ms)
                  </td>
                </tr>
                <tr>
                  <td>Online to acknowledged completion</td>
                  {diff.recoveryMs.map((v, i) => (
                    <td key={i}>{v === null ? 'Unobserved' : v + ' ms'}</td>
                  ))}
                </tr>
                {diff.assertions.map((a) => (
                  <tr key={a.key}>
                    <td>{a.key}</td>
                    {[a.left, a.right].map((c, i) => (
                      <td key={i} className={!c ? '' : c.pass ? 'PASS' : 'FAIL'}>
                        {c ? (
                          <div className="compared">
                            {c.pass ? (
                              <CircleCheck aria-label="Passed" />
                            ) : (
                              <CircleX aria-label="Failed" />
                            )}
                            <div>
                              {JSON.stringify(c.actual)}
                              {!c.pass && <small>Expected {JSON.stringify(c.expected)}</small>}
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Timeline key={ids.join()} runs={[left, right]} />
        </>
      )}
    </>
  )
}
