import { sampleInfo } from './onboarding.ts'
import { browserNames, browserHints, engines } from '../../../packages/shared/compatibility.ts'
import { Inspect, Checks } from './Welcome.tsx'
import type { Availability } from '../../../packages/shared/projects.ts'
import { useRef, useEffect, useState } from 'react'
import {
  Activity,
  Archive,
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardCheck,
  FolderKanban,
  FolderPlus,
  Play,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react'
import { errorMessage, api, go, complain, time, seconds } from './session.ts'
import { Loading } from './Status.tsx'
import { Wizard } from './Wizard.tsx'
import { AvailabilityCheck, ResultBadge } from './ProjectStatus.tsx'
import { profiles } from '../../../packages/shared/profiles.ts'
import type { Project, ProjectList, ProjectSummary } from '../../../packages/shared/projects.ts'

function Registration({ project: p }: { project?: Project }) {
  const sample = location.hash.endsWith('/sample')
    ? (JSON.parse(sampleInfo.read() ?? 'null') as {
        directory: string
        origin: string
        extension: string
      } | null)
    : null
  const [report, show] = useState<Availability>()
  const [env, environment] = useState<Project['environment']>(
    p?.environment ?? (location.hash.endsWith('/STAGING') ? 'STAGING' : 'LOCAL'),
  )
  const generation = useRef(0)
  const form = useRef<HTMLFormElement>(null)
  const [source, sourceChanged] = useState(0)
  function invalidate(directory = false) {
    generation.current++
    show(undefined)
    if (directory) sourceChanged((x) => x + 1)
    form.current
      ?.querySelectorAll<HTMLInputElement>('[name=trusted],[name=authorized]')
      .forEach((box) => (box.checked = false))
  }
  const [suites, change] = useState(
    p?.suites ??
      (sample
        ? [{ id: 'save', file: 'tests/save.spec.' + sample.extension }]
        : [{ id: '', file: '' }]),
  )
  const [defaultSuite, selectSuite] = useState(
    p ? p.suites.findIndex((s) => s.id === p.selected) : 0,
  )
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  return (
    <>
      <div className="heading">
        <div>
          <h1>{p ? 'Project settings' : 'Add project'}</h1>
          <p>Select a reviewed Playwright workspace on this machine.</p>
        </div>
        <a href="#projects">All projects</a>
      </div>
      <form
        className="project-form"
        ref={form}
        onChange={(e) => {
          const name = e.target.getAttribute('name') ?? ''
          if (!['trusted', 'authorized'].includes(name)) invalidate(name === 'directory')
          else {
            generation.current++
            show(undefined)
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const text = (k: string) => String(data.get(k) ?? '').trim()
          const input = {
            id: text('id'),
            name: text('name'),
            environment: env,
            description: text('description'),
            commit: text('commit') || undefined,
            release: text('release') || undefined,
            version: text('version') || undefined,
            directory: text('directory'),
            config: text('config'),
            origin: text('origin'),
            suites,
            selected: suites[defaultSuite].id,
            browser: {
              name: text('browser'),
              width: Number(text('width')),
              height: Number(text('height')),
            },
            retentionDays: Number(text('retentionDays')),
            timeout: Number(text('timeout')),
            details: data.has('details'),
            trusted: data.has('trusted'),
            authorized: data.has('authorized'),
          }
          wait(true)
          fail('')
          try {
            if ((e.nativeEvent as SubmitEvent).submitter?.id === 'readiness') {
              const request = generation.current
              const status = await api<Availability>('readiness', input)
              if (request === generation.current) show(status)
              return
            }
            if (
              p &&
              input.retentionDays > 0 &&
              (!p.retentionDays || input.retentionDays < p.retentionDays) &&
              !confirm(
                'Delete runs older than ' +
                  input.retentionDays +
                  (input.retentionDays === 1 ? ' day' : ' days') +
                  ' and save project settings?',
              )
            )
              return
            const saved = await api<Project>(
              p ? 'projects/' + p.id : 'projects',
              p ? { input, revision: p.revision } : input,
              p ? 'PUT' : 'POST',
            )
            go('project/' + saved.id)
          } catch (e) {
            fail(errorMessage(e))
          } finally {
            wait(false)
          }
        }}
      >
        <section className="panel project-fields">
          <h2>
            <FolderKanban /> 1 · Environment &amp; application
          </h2>
          <div className="form-grid">
            <label>
              Environment
              <select
                value={env}
                onChange={(e) => environment(e.target.value as Project['environment'])}
              >
                <option value="LOCAL">Local development</option>
                <option value="STAGING">Authorized staging</option>
              </select>
            </label>
            <label className="wide">
              Project directory
              <input
                name="directory"
                required
                defaultValue={p?.directory ?? (sample ? sample.directory : undefined)}
                placeholder="Absolute path or samples/field-notes"
              />
            </label>
            <Inspect
              key={source}
              onPick={() => invalidate(false)}
              onSuite={(file) => change([{ id: suites[0].id || 'main', file }, ...suites.slice(1)])}
            />{' '}
            <label>
              Project name
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={p?.name ?? (sample ? 'Field Notes' : undefined)}
                placeholder="Field Notes"
              />
            </label>
            <label>
              Project ID
              <input
                name="id"
                required
                readOnly={!!p}
                pattern="[a-z][a-z0-9\-]{0,47}"
                defaultValue={p?.id ?? (sample ? 'notes' : undefined)}
                placeholder="field-notes"
              />
            </label>
            <label>
              Approved origin
              <input
                type="url"
                name="origin"
                required
                defaultValue={p?.origin ?? (sample ? sample.origin : undefined)}
                placeholder={env === 'LOCAL' ? 'http://127.0.0.1:4399' : 'HTTPS staging origin'}
              />
            </label>
            <label>
              Playwright config
              <input
                name="config"
                required
                defaultValue={p?.config ?? 'playwright.config.' + (sample?.extension ?? 'ts')}
              />
            </label>
            <label>
              Browser engine
              <select name="browser" defaultValue={p?.browser.name ?? 'chromium'}>
                {engines.map((engine) => (
                  <option key={engine} value={engine}>
                    {browserNames[engine]} · {browserHints[engine]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              App version (optional)
              <input name="version" defaultValue={p?.version} placeholder="Release label" />
            </label>
            <label>
              Commit ID
              <input name="commit" placeholder="7–64 hex digits" defaultValue={p?.commit} />
            </label>
            <label>
              Release label
              <input name="release" defaultValue={p?.release} />
            </label>
            <label className="wide">
              Description (optional)
              <input name="description" maxLength={200} defaultValue={p?.description} />
            </label>
          </div>
        </section>
        <section className="panel project-fields">
          <div className="spread">
            <h2>
              <ClipboardCheck /> 2 · Reliability suites
            </h2>
            <button
              type="button"
              disabled={suites.length >= 32}
              onClick={() => {
                invalidate()
                change([...suites, { id: '', file: '' }])
              }}
            >
              <Plus />
              Add suite
            </button>
          </div>
          <p>Give each trusted spec an ID. Paths are relative to the project directory.</p>
          {suites.map((s, i) => (
            <div className="suite-line" key={i}>
              <label>
                Suite ID
                <input
                  required
                  value={s.id}
                  placeholder="save"
                  onChange={(e) =>
                    change(suites.map((v, j) => (i === j ? { ...v, id: e.target.value } : v)))
                  }
                />
              </label>
              <label>
                Spec file
                <input
                  required
                  value={s.file}
                  placeholder="tests/save.spec.ts"
                  onChange={(e) =>
                    change(suites.map((v, j) => (i === j ? { ...v, file: e.target.value } : v)))
                  }
                />
              </label>
              {suites.length > 1 && (
                <button
                  type="button"
                  aria-label={'Remove suite ' + (i + 1)}
                  onClick={() => {
                    invalidate()
                    selectSuite((current) =>
                      current === i ? 0 : current > i ? current - 1 : current,
                    )
                    change(suites.filter((_, j) => j !== i))
                  }}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          ))}
          {suites.length > 1 && (
            <label>
              Default suite
              <select
                name="defaultSuite"
                value={defaultSuite}
                onChange={(e) => selectSuite(Number(e.target.value))}
              >
                {suites.map((s, i) => (
                  <option value={i} key={i}>
                    {s.id || 'Suite ' + (i + 1)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <details open={!!p}>
            <summary>Browser, timeout &amp; retention</summary>
            <div className="form-grid pad">
              {(
                [
                  ['width', 'Viewport width', 1280, 320, 2560],
                  ['height', 'Height', 800, 320, 1600],
                  ['timeout', 'Timeout (ms)', 45000, 3000, 300000],
                  ['retentionDays', 'Retention days (0 keeps all)', 30, 0, 3650],
                ] as const
              ).map(([name, title, initial, min, max]) => (
                <label key={name}>
                  {title}
                  <input
                    type="number"
                    required
                    min={min}
                    max={max}
                    defaultValue={
                      (name === 'width' || name === 'height' ? p?.browser[name] : p?.[name]) ??
                      initial
                    }
                    name={name}
                  />
                </label>
              ))}
              <label className="consent wide">
                <input name="details" type="checkbox" defaultChecked={p?.details ?? true} />
                Keep sanitized request events
              </label>
            </div>
          </details>
        </section>
        <section className="panel project-fields trust-box">
          <h2>Trust &amp; permissions</h2>
          <p>
            Running a suite executes its configuration, imports and test code with your local
            permissions. Use public labels and synthetic data. No project source files are edited.
          </p>
          <label className="consent">
            <input name="trusted" required type="checkbox" />I reviewed this project and trust its
            code.
          </label>
          {env === 'STAGING' && (
            <label className="consent">
              <input name="authorized" type="checkbox" required />
              I’m authorized to test this non-production origin using synthetic accounts and data.
            </label>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <div className="row">
            {!p && (
              <button id="readiness" disabled={busy}>
                Check readiness
              </button>
            )}
            <button disabled={busy} className="primary">
              <Check />
              {busy ? 'Saving…' : p ? 'Save changes' : 'Register project'}
            </button>
            <a href="#projects" className="button">
              Cancel
            </a>
          </div>
          {report?.checks && <Checks rows={report.checks} />}
        </section>
      </form>
    </>
  )
}

function Records({ rows }: { rows: ProjectSummary[] }) {
  const [limit, more] = useState(50)
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>
          <Activity /> Project history
        </h2>
        <code>{rows.length} runs</code>
      </div>
      {rows.length === 0 ? (
        <p className="pad">
          No project results yet. Start with a baseline to check the environment.
        </p>
      ) : (
        rows.slice(0, limit).map((r) => (
          <a key={r.id} className="project-row" href={'#result/' + r.id}>
            <div>
              <strong>{r.name}</strong>
              <small>
                {r.environment} · {r.suite}
              </small>
            </div>
            <code>
              {r.custom ? r.custom.name : r.profile ? profiles[r.profile].name : 'Baseline'}
            </code>
            <ResultBadge value={r.outcome} />
            <code>{seconds(r.duration)}</code>
            <small>{time(r.started)}</small>
            <ChevronRight />
          </a>
        ))
      )}
      {rows.length > limit && <button onClick={() => more(limit + 50)}>Show 50 more</button>}{' '}
    </section>
  )
}
export function ProjectWorkspace({ page, id }: { page: string; id: string }) {
  const [data, set] = useState<ProjectList>()
  const [error, fail] = useState('')
  const [revision, refresh] = useState(0)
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
  if (error)
    return (
      <div role="alert" className="error spread">
        {error}
        <button onClick={() => refresh((r) => r + 1)}>Retry</button>
      </div>
    )
  if (!data) return <Loading label="Loading projects…" />
  const project = data.projects.find((p) => p.id === id)
  if (id && (!project || (page === 'new' && project.archived)))
    return (
      <div className="error">
        Project unavailable. <a href="#projects">All projects</a>
      </div>
    )
  if (page === 'register' || page === 'edit') return <Registration project={project} />
  if (page === 'new') return <Wizard data={data} initial={project} />
  if (page === 'records')
    return (
      <>
        <div className="heading">
          <div>
            <h1>Project experiments</h1>
            <p>Open a result to inspect it or select a compatible comparison.</p>
          </div>
          <a className="button" href="#experiments">
            Playground history
          </a>
        </div>
        {data.unreadable.length > 0 && (
          <p role="alert">{data.unreadable.length} unreadable records excluded.</p>
        )}
        <Records rows={data.runs} />
      </>
    )
  const list = project ? [project] : data.projects
  async function action(p: Project, op: string) {
    if (
      op === 'remove' &&
      !confirm(
        'Permanently delete ' + p.name + ' and its project history? Exported files will remain.',
      )
    )
      return
    try {
      await api(
        op === 'remove' ? 'projects/' + p.id : 'projects/' + p.id + '/' + op,
        { revision: p.revision },
        op === 'remove' ? 'DELETE' : 'POST',
      )
      if (op === 'remove' && project) go('projects')
      else refresh((n) => n + 1)
    } catch (e) {
      complain(e)
    }
  }
  return (
    <>
      <div className="heading">
        <div>
          <h1>{project?.name ?? 'Projects'}</h1>
          <p>
            {project?.description ||
              'Manage approved origins and developer-owned Playwright suites.'}
          </p>
        </div>
        {project ? (
          <a className="button" href="#projects">
            All projects
          </a>
        ) : (
          <a href="#register" className="button primary">
            <FolderPlus />
            Add project
          </a>
        )}
      </div>
      {!!data.unreadableProjects && (
        <p role="alert">
          {data.unreadableProjects} unreadable registrations excluded. Originals retained.
        </p>
      )}
      {!!data.unreadable.length && (
        <div className="error">Unreadable project records · {data.unreadable.join(', ')}</div>
      )}
      {!list.length && (
        <section className="panel empty welcome">
          <FolderKanban />
          <h2>Connect your first application</h2>
          <p>
            Start your app and select an existing Playwright spec. Compare its normal behavior with
            a slower network or a temporary outage.
          </p>
          <a href="#register" className="button primary">
            Register a project <ArrowRight />
          </a>
          <p>
            <a href="#welcome">Start the independent sample</a> from Get started.
          </p>
        </section>
      )}
      {list.map((p) => {
        const rows = data.runs.filter((r) => r.project === p.id)
        return (
          <section className="panel project-card" key={p.id}>
            <div className="panel-title">
              <div className="row">
                <FolderKanban />
                <h2>{project ? p.name : <a href={'#project/' + p.id}>{p.name}</a>}</h2>
                <span className="env">{p.environment}</span>
                {p.archived ? (
                  <small>Archived</small>
                ) : p.id === data.active ? (
                  <span className="PASS">Active</span>
                ) : (
                  <button onClick={() => action(p, 'select')}>Make active</button>
                )}
              </div>
              <div className="row">
                <a className="button" href={'#edit/' + p.id}>
                  <Settings2 />
                  Configure
                </a>
                {!p.archived && (
                  <a className="button primary" href={'#new/' + p.id}>
                    <Play />
                    Run experiment
                  </a>
                )}
              </div>
            </div>
            <div className="project-summary">
              <div>
                <small>Application origin</small>
                <code>{p.origin}</code>
                {!p.archived && <AvailabilityCheck id={p.id} />}
              </div>
              <div>
                <small>Playwright · {p.browser.name}</small>
                <code>{p.config}</code>
                <span>{p.suites.map((s) => s.id).join(' · ')}</span>
              </div>
              {(['baseline', 'disrupted'] as const).map((mode) => {
                const last = rows.find((r) => r.mode === mode && r.revision === p.revision)
                return (
                  <div key={mode}>
                    <small>Latest {mode}</small>
                    {last ? (
                      <a href={'#result/' + last.id}>
                        <ResultBadge value={last.outcome} />
                      </a>
                    ) : (
                      <span>No run for these settings</span>
                    )}
                    {last && <small>{time(last.started)}</small>}
                  </div>
                )
              })}
            </div>
            <div className="spread project-actions">
              {project ? (
                <code>
                  {p.browser.width} × {p.browser.height} · {p.timeout / 1000}s ·{' '}
                  {p.retentionDays ? p.retentionDays + ' days' : 'No expiry'}
                </code>
              ) : (
                <a href={'#project/' + p.id}>View history ({rows.length}) →</a>
              )}
              <div className="row">
                {p.lastRun && <small>Last run {time(p.lastRun)}</small>}
                <button onClick={() => action(p, p.archived ? 'restore' : 'archive')}>
                  <Archive />
                  {p.archived ? 'Restore' : 'Archive'}
                </button>
                {p.archived && (
                  <button onClick={() => action(p, 'remove')}>
                    <Trash2 />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </section>
        )
      })}
      {project && <Records rows={data.runs.filter((r) => r.project === project.id)} />}
    </>
  )
}
