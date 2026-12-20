import { useState, useMemo, useEffect } from 'react'
import { errorMessage, api } from './session.ts'
import {
  facets,
  groups,
  filterRuns,
  value,
  stats,
  type Facet,
  type Filters,
} from '../../../packages/shared/trends.ts'
import { ResultBadge } from './ProjectStatus.tsx'
import { Loading, LoadError } from './Status.tsx'
import type { ProjectList } from '../../../packages/shared/projects.ts'
import { Activity, ArrowUpRight } from 'lucide-react'
const rate = (n: number, d: number) => (d ? ((100 * n) / d).toFixed(1) + '%' : '—')
const ms = (n: number | null) => (n === null ? '—' : n.toLocaleString() + ' ms')
export function Trends() {
  const [data, set] = useState<ProjectList>()
  const [revision, retry] = useState(0)
  const [error, fail] = useState('')
  const [days, range] = useState('30')
  const [start, from] = useState('')
  const [end, to] = useState('')
  const [filters, select] = useState<Filters>({})
  const [facet, by] = useState<Facet>('profile')
  const [limit, more] = useState(25)
  useEffect(() => {
    let live = true
    fail('')
    api<ProjectList>('projects')
      .then((d) => {
        if (live) set(d)
      })
      .catch((e) => {
        if (live) fail(errorMessage(e))
      })
    return () => {
      live = false
    }
  }, [revision])
  const rows = useMemo(
    () =>
      filterRuns(data?.runs ?? [], {
        ...filters,
        from:
          days === 'custom'
            ? start
              ? Date.parse(start)
              : 0
            : Date.now() - Number(days) * 86400000,
        to: days === 'custom' && end ? Date.parse(end) + 86400000 : Date.now() + 1,
      }),
    [data, filters, start, end, days],
  )
  const s = useMemo(() => stats(rows), [rows])
  const timeline = useMemo(() => groups(rows, 'day'), [rows])
  const breakdown = useMemo(() => groups(rows, facet), [rows, facet])
  if (error) return <LoadError message={error} retry={() => retry(revision + 1)} />
  if (!data) return <Loading label="Reading project history…" />
  const peak = Math.max(1, ...timeline.map((t) => t.total))
  return (
    <>
      <div className="heading">
        <div>
          <h1>Reliability trends</h1>
          <p>Registered projects · individual runs by start time in UTC</p>
        </div>
        <button onClick={() => retry(revision + 1)}>Refresh</button>
      </div>
      {data.unreadable.length > 0 && (
        <p role="alert">{data.unreadable.length} unreadable records excluded.</p>
      )}
      <section className="panel filters3">
        <label>
          Period
          <select value={days} onChange={(e) => range(e.target.value)}>
            {['1', '7', '30', '90', 'custom'].map((n) => (
              <option value={n} key={n}>
                {n === 'custom'
                  ? 'Custom dates'
                  : n === '1'
                    ? 'Last 24 hours'
                    : 'Last ' + n + ' days'}
              </option>
            ))}
          </select>
        </label>
        {days === 'custom' && (
          <>
            <label>
              Start
              <input type="date" value={start} onChange={(e) => from(e.target.value)} />
            </label>
            <label>
              End
              <input type="date" min={start} value={end} onChange={(e) => to(e.target.value)} />
            </label>
          </>
        )}
        {facets.map((k) => (
          <label key={k}>
            {k}
            <select
              value={filters[k] ?? ''}
              onChange={(e) => select({ ...filters, [k]: e.target.value })}
            >
              <option value="">All</option>
              {Array.from(new Set(data.runs.map((r) => value(r, k))))
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
        ))}
        <button
          onClick={() => {
            select({})
            range('30')
            from('')
            to('')
          }}
        >
          Reset filters
        </button>
      </section>
      {!rows.length ? (
        <section className="panel empty">
          <h2>{data.runs.length ? 'No runs match these filters' : 'No project experiments yet'}</h2>
          <p>Run a baseline and a comparison to start collecting observations.</p>
          <a className="button" href="#new">
            New experiment
          </a>
        </section>
      ) : (
        <>
          <section className="panel measures">
            {[
              ['Experiments', s.total, s.measured + ' measured'],
              ['Pass rate', rate(s.passed, s.measured), s.passed + ' / ' + s.measured],
              [
                'Assertion failures',
                rate(s.assertions, s.disrupted),
                s.assertions + ' / ' + s.disrupted + ' disrupted',
              ],
              [
                'Baseline failures',
                rate(s.baseline, s.baselines),
                s.baseline + ' / ' + s.baselines + ' normal',
              ],
              ['Median duration', ms(s.median), 'n = ' + s.measured],
              ['P95 duration', ms(s.p95), s.measured < 20 ? 'Needs 20 runs' : 'n = ' + s.measured],
              ['Online to write', ms(s.recovery), 'Median · n = ' + s.recoveryN],
              [
                'Inconclusive',
                s.inconclusive,
                s.infra + ' operational · ' + s.cancelled + ' cancelled',
              ],
            ].map(([name, v, sub]) => (
              <div key={name}>
                <small>{name}</small>
                <strong>{v}</strong>
                <small>{sub}</small>
              </div>
            ))}
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>
                <Activity />
                Daily observations
              </h2>
              <small>Dates with runs · UTC</small>
            </div>
            <div className="daily">
              {timeline.map((t) => (
                <div key={t.key} className="daily-row">
                  <code>{t.key}</code>
                  <div aria-hidden="true">
                    {[
                      t.passed,
                      t.assertions + t.baseline,
                      t.infra + t.cancelled + t.inconclusive,
                    ].map((v, i) => (
                      <i key={i} style={{ width: (100 * v) / peak + '%' }} />
                    ))}
                  </div>
                  <span>
                    {t.passed} passed · {t.assertions + t.baseline} mismatches ·{' '}
                    {t.infra + t.cancelled + t.inconclusive} other
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>Outcomes</h2>
              <label>
                Group by{' '}
                <select value={facet} onChange={(e) => by(e.target.value as Facet)}>
                  {facets.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Outcome groups">
              <table>
                <thead>
                  <tr>
                    {[
                      facet,
                      'Runs',
                      'Passed',
                      'Assertion',
                      'Baseline',
                      'Inconclusive',
                      'Operational',
                      'Cancelled',
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map((g) => (
                    <tr key={g.key}>
                      {[
                        g.key,
                        g.total,
                        g.passed,
                        g.assertions,
                        g.baseline,
                        g.inconclusive,
                        g.infra,
                        g.cancelled,
                      ].map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <details>
              <summary>How metrics are calculated</summary>
              <p className="pad">
                Each mode counts as one run. Rates and duration percentiles use passes and recorded
                mismatches only. Assertion and baseline failure rates use their respective modes.
                Quantiles interpolate between sorted samples. Other outcomes are excluded from these
                rates. Online to write measures from the first online event to the first observed
                successful POST, PUT or PATCH initiated after it. This proxy cannot prove business
                recovery. Blank values have insufficient data.
              </p>
            </details>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h2>Inspect or compare</h2>
              <small>Open a run to select a compatible peer</small>
            </div>
            {rows.slice(0, limit).map((r) => (
              <a key={r.id} className="project-row" href={'#result/' + r.id}>
                <strong>{r.name}</strong>
                <code>{value(r, 'profile')}</code>
                <ResultBadge value={r.outcome} />
                <code>{ms(r.duration)}</code>
                <small>{r.started.slice(0, 16)}</small>
                <ArrowUpRight />
              </a>
            ))}
            {rows.length > limit && <button onClick={() => more(limit + 25)}>Show more</button>}
          </section>
        </>
      )}
    </>
  )
}
