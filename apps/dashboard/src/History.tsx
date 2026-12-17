import type { ProjectList } from '../../../packages/shared/projects.ts'
import { labels } from '../../../packages/shared/profiles.ts'
import { useState, useEffect } from 'react'
import {
  ChartNoAxesCombined,
  GitCompareArrows,
  Play,
  Search,
  ChevronRight,
  CircleCheck,
  CircleX,
  TriangleAlert,
  Ban,
  Activity,
  ListX,
  SearchX,
  FlaskConical,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react'
import { api, outcome, useLab, seconds, time, go, type Summary } from './session.ts'
function ActiveProject() {
  const [info, set] = useState<ProjectList>()
  useEffect(() => {
    let live = true
    api<ProjectList>('projects')
      .then((p) => {
        if (live) set(p)
      })
      .catch(() => {
        if (live) set(undefined)
      })
    return () => {
      live = false
    }
  }, [])
  const p = info?.projects.find((p) => p.id === info.active)
  if (!p) return null
  const last = info?.runs.find((x) => x.project === p.id && x.revision === p.revision)
  return (
    <section className="panel spread active-project">
      <div>
        <div className="row">
          <h2>
            <a href={'#project/' + p.id}>{p.name}</a>
          </h2>
          <span className="env">{p.environment}</span>
          <small>Active project</small>
        </div>
        <code>
          {p.origin} · {p.selected}
        </code>
      </div>
      <div className="row">
        {last && (
          <a href={'#result/' + last.id}>
            {last.mode} · {labels[last.outcome]} →
          </a>
        )}
        <a className="button" href={'#new/' + p.id}>
          <Play />
          Run experiment
        </a>
      </div>
    </section>
  )
}
const outcomes: Record<string, LucideIcon> = {
  PASS: CircleCheck,
  FAIL: CircleX,
  ERROR: TriangleAlert,
  CANCELLED: Ban,
}
export function Badge({ run }: { run: Summary }) {
  const value = outcome(run)
  const Icon = outcomes[value] ?? Activity
  return (
    <span className={'badge ' + value}>
      <Icon />
      {value}
    </span>
  )
}
function Trend({ runs }: { runs: Summary[] }) {
  const data = runs.slice(0, 20).reverse()
  const [highlight, focus] = useState<string>()
  const active = data.find((r) => r.id === highlight)
  const top = Math.max(500, Math.ceil(Math.max(...data.map((r) => r.duration)) / 500) * 500)
  const points = data.map((r, i) => ({
    x: data.length === 1 ? 50 : (100 * i) / (data.length - 1),
    y: 100 - (100 * r.duration) / top,
  }))
  const line = points.map(({ x, y }) => x + ',' + y).join(' ')
  return (
    <div className="trend">
      <h2>
        <ChartNoAxesCombined />
        Duration trend{' '}
        <small>
          Last {data.length} {data.length === 1 ? 'run' : 'runs'}
        </small>
      </h2>
      <div className="plot">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="guide" style={{ top: i * 25 + '%' }}>
            <code>{((top * (4 - i)) / 4000).toFixed(2)}s</code>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--violet)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--violet)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {data.length > 1 && <polygon points={'0,100 ' + line + ' 100,100'} fill="url(#area)" />}
          <polyline
            fill="none"
            stroke="var(--violet)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            points={line}
          />
        </svg>
        {data.map((r, i) => (
          <a
            key={r.id}
            href={'#run/' + r.id}
            aria-label={
              r.scenario.name + ', ' + outcome(r) + ', ' + r.duration + ' ms, ' + time(r.started)
            }
            className={'plot-point ' + outcome(r)}
            style={{ left: points[i].x + '%', top: points[i].y + '%' }}
            onMouseEnter={() => focus(r.id)}
            onFocus={() => focus(r.id)}
            onBlur={() => focus(undefined)}
            onMouseLeave={() => focus(undefined)}
          />
        ))}
      </div>
      <div className="spread chart-note">
        {active ? (
          <>
            <strong>{active.scenario.name}</strong>
            <code>
              {active.duration} ms · {outcome(active)}
            </code>
          </>
        ) : (
          <>
            <small>Oldest</small>
            <small>Most recent</small>
          </>
        )}
      </div>
    </div>
  )
}
export function History({ overview = false }: { overview?: boolean }) {
  const { runs, info, pair, launch, busy, progress, connected } = useLab()
  const [q, search] = useState(''),
    [status, filter] = useState(''),
    [fixture, choose] = useState('')
  const failed = new Map<string, number>()
  for (const r of runs)
    if (outcome(r) === 'FAIL')
      for (const a of r.checks)
        if (!a.pass) {
          const key = r.scenario.fixture + ' / ' + a.target
          failed.set(key, (failed.get(key) ?? 0) + 1)
        }
  const ranked = [...failed].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const rows = overview
    ? runs.slice(0, 7)
    : runs.filter(
        (r) =>
          (!fixture || r.scenario.fixture === fixture) &&
          (!status || status === outcome(r)) &&
          [r.id, r.scenario.name, r.mode, r.scenario.seed]
            .join(' ')
            .toLowerCase()
            .includes(q.toLowerCase()),
      )
  const quick = info!.presets[0]
  const quickRun = (
    <button
      className="primary"
      disabled={busy || !!progress || !connected}
      onClick={() => launch({ yaml: quick.yaml })}
    >
      <Play />
      Run {quick.scenario.name}
    </button>
  )
  if (!runs.length)
    return (
      <>
        <h1>{overview ? 'Overview' : 'Experiments'}</h1>
        <ActiveProject />
        <div className="row">
          <a className="button" href="#projects">
            Connect a project
          </a>
          <a href="#records">Project history →</a>
        </div>
        <section className="panel empty welcome">
          <div className="scope" aria-hidden="true">
            <FlaskConical />
          </div>
          {busy || progress ? (
            <>
              <h2>Recording the first experiment</h2>
              <p>The timeline will be available when the run finishes.</p>
            </>
          ) : (
            <>
              <h2>Ready for your first experiment</h2>
              <p>
                In the playground, take a document editor offline during a save. Inspect the failed
                request and see whether the draft survived.
              </p>
              <div className="row">
                {quickRun}
                <a className="button" href="#scenarios">
                  Explore scenarios <ArrowUpRight />
                </a>
              </div>
            </>
          )}
        </section>
      </>
    )
  return (
    <>
      <div className="heading">
        <div>
          <h1>{overview ? 'Overview' : 'Experiments'}</h1>
          <p>
            {overview
              ? 'Reliability across local fixture runs.'
              : 'Search playground history or choose two runs to compare.'}
          </p>
        </div>
        <a className="button" href="#records">
          Project history
        </a>
        {overview ? (
          quickRun
        ) : (
          <button disabled={pair.length !== 2} onClick={() => go('comparison')}>
            <GitCompareArrows />
            Compare ({pair.length})
          </button>
        )}
      </div>
      <ActiveProject />
      {overview && (
        <>
          <section className="panel metrics">
            {['All runs', 'PASS', 'FAIL', 'ERROR', 'CANCELLED'].map((v, i) => {
              const Icon = outcomes[v] ?? Activity
              return (
                <div key={v}>
                  <small>
                    <Icon className={v} />
                    {['Experiments', 'Passed', 'Failed', 'Engine errors', 'Cancelled'][i]}
                  </small>
                  <strong className={v}>
                    {i ? runs.filter((r) => outcome(r) === v).length : runs.length}
                  </strong>
                </div>
              )
            })}
          </section>
          <div className="split charts">
            <section className="panel">
              <Trend runs={runs} />
            </section>
            <section className="panel">
              <h2>
                <ListX />
                Frequent assertion failures
              </h2>
              {ranked.map(([label, n]) => (
                <div className="stat" key={label}>
                  <code>{label}</code>
                  <div>
                    <i style={{ width: (n / ranked[0][1]) * 100 + '%' }} />
                  </div>
                  <strong>{n}</strong>
                </div>
              ))}
              {!failed.size && (
                <div className="empty compact">
                  <CircleCheck />
                  <p>No mismatches recorded.</p>
                </div>
              )}
            </section>
          </div>
        </>
      )}
      <section className="panel">
        {overview ? (
          <div className="panel-title">
            <h2>Recent experiments</h2>
            <a href="#experiments">View all →</a>
          </div>
        ) : (
          <div className="panel-title">
            <div className="row filters">
              <label className="search-box">
                <Search />
                <input
                  type="search"
                  aria-label="Search experiments"
                  value={q}
                  placeholder="Name, mode, seed, or ID"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select value={status} aria-label="Status" onChange={(e) => filter(e.target.value)}>
                <option value="">All outcomes</option>
                {['PASS', 'FAIL', 'ERROR', 'CANCELLED'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select value={fixture} aria-label="Fixture" onChange={(e) => choose(e.target.value)}>
                <option value="">All fixtures</option>
                {[...new Set(runs.map((r) => r.scenario.fixture))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <small>
              {rows.length} of {runs.length} runs
            </small>
          </div>
        )}
        {rows.length ? (
          <div className="table-wrap">
            <table className="runs-table">
              <thead>
                <tr>
                  {!overview && <th>Pair</th>}
                  <th>Scenario</th>
                  <th>Result</th>
                  <th>Fixture</th>
                  <th>Mode</th>
                  <th>Seed</th>
                  <th>Duration</th>
                  <th>Started</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    {!overview && (
                      <td className="select-run">
                        <input
                          aria-label={'Compare ' + r.id}
                          type="checkbox"
                          checked={pair.includes(r.id)}
                          onChange={() =>
                            useLab.setState({
                              pair: pair.includes(r.id)
                                ? pair.filter((id) => id !== r.id)
                                : [...pair.slice(-1), r.id],
                            })
                          }
                        />
                      </td>
                    )}
                    <td className="run-name">
                      <a href={'#run/' + r.id}>{r.scenario.name}</a>
                      {r.baseline && <small> · baseline</small>}
                    </td>
                    <td className="run-outcome">
                      <Badge run={r} />
                    </td>
                    <td className="fixture-name">{r.scenario.fixture}</td>
                    <td className="run-mode">{r.mode}</td>
                    <td className="run-seed">
                      <code>{r.scenario.seed}</code>
                    </td>
                    <td className="run-duration">
                      <code>{seconds(r.duration)}</code>
                    </td>
                    <td className="started">{time(r.started)}</td>
                    <td className="open-run">
                      <a aria-label="Inspect run" tabIndex={-1} href={'#run/' + r.id}>
                        <ChevronRight />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <SearchX />
            <h2>No matching runs</h2>
            <p>Try a different search, outcome or fixture.</p>
            <button
              onClick={() => {
                search('')
                filter('')
                choose('')
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
    </>
  )
}
