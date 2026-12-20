import { preview, type Entry } from '../../../packages/shared/custom.ts'
import { useEffect } from 'react'
import { capabilities, browserNames } from '../../../packages/shared/compatibility.ts'
import { useState } from 'react'
import {
  ArrowRight,
  FlaskConical,
  Laptop,
  Server,
  Play,
  ClipboardCheck,
  WifiOff,
  Monitor,
  Download,
  Upload,
  Cpu,
  Timer,
} from 'lucide-react'
import { errorMessage, complain, api, useLab, go } from './session.ts'
import { AvailabilityCheck } from './ProjectStatus.tsx'
import type { Execution, Project, ProjectList } from '../../../packages/shared/projects.ts'
import { profiles, type Profile, type Environment } from '../../../packages/shared/profiles.ts'

const icons = {
  latency: Timer,
  offline: WifiOff,
  download: Download,
  upload: Upload,
  cpu: Cpu,
  viewport: Monitor,
}
function defaultProfile(project?: Project): Profile {
  return project && project.browser.name !== 'chromium' ? 'viewport' : 'latency'
}
export function Wizard({ data, initial }: { data: ProjectList; initial?: Project }) {
  const [env, setEnv] = useState<Environment | undefined>(initial?.environment)
  const [id, setId] = useState(initial?.id ?? data.active)
  const [error, setError] = useState('')
  const [review, confirm] = useState(false)
  const [profile, choose] = useState<Profile>(defaultProfile(initial))
  const [custom, pick] = useState('')
  const [entries, update] = useState<Entry[]>([])
  useEffect(() => {
    api<Entry[]>('profiles').then(update).catch(complain)
  }, [])
  const selectedProfile = entries.find((x) => !x.archived && x.definition.id === custom)?.definition
  const [mode, runMode] = useState<Execution['mode']>('compare')
  const options = data.projects.filter((p) => !p.archived && p.environment === env)
  const project = options.find((p) => p.id === id) ?? options[0]
  const [suite, select] = useState('')
  const [timeout, limit] = useState<number>()
  const [details, retain] = useState<boolean>()
  const [authorized, approve] = useState(false)
  const { busy, progress, connected } = useLab()
  const changeProject = (id: string | null, environment = env) => {
    const available = data.projects.filter((p) => !p.archived && p.environment === environment)
    setId(id)
    pick('')
    choose(defaultProfile(available.find((p) => p.id === id) ?? available[0]))
    select('')
    limit(undefined)
    retain(undefined)
    approve(false)
    setError('')
  }
  const selected = suite || project?.selected
  async function launch() {
    if (!project || useLab.getState().busy) return
    useLab.setState({ busy: true, error: '' })
    setError('')
    try {
      const { ids } = await api<{ ids: string[] }>('project-runs', {
        project: project.id,
        revision: project.revision,
        suite: selected,
        profile,
        custom: mode === 'baseline' ? undefined : selectedProfile?.id,
        reviewedProfile: mode === 'baseline' ? undefined : selectedProfile,
        timeout,
        details,
        mode,
        authorized,
      })
      await useLab.getState().poll()
      go('result/' + ids.join('/'))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      useLab.setState({ busy: false })
    }
  }
  if (review && project)
    return (
      <>
        <div className="heading">
          <div>
            <h1>Review experiment</h1>
            <p>Confirm the exact origin, trusted code and browser settings.</p>
          </div>
          <span className="env">{env}</span>
        </div>
        <section className="panel review">
          <div className="panel-title">
            <h2>
              <ClipboardCheck />
              {project.name}
            </h2>
            <code>{selected}</code>
          </div>
          <dl>
            {Object.entries({
              'Approved origin': project.origin,
              'Project directory': project.directory,
              Configuration: project.config,
              'Test suite': project.suites.find((s) => s.id === selected)?.file,
              Execution: mode === 'compare' ? 'Baseline → disrupted' : mode,
              Condition:
                mode === 'baseline'
                  ? 'Normal browser'
                  : selectedProfile
                    ? preview(selectedProfile)
                    : profiles[profile].detail,
              [browserNames[project.browser.name]]:
                project.browser.width +
                ' × ' +
                project.browser.height +
                ' · ' +
                (timeout ?? project.timeout) / 1000 +
                ' s per run',
              Artifacts:
                ((details ?? project.details)
                  ? 'Include request metadata'
                  : 'Omit request metadata') +
                ' · ' +
                (project.retentionDays ? project.retentionDays + ' days' : 'No expiry'),
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  <code>{v}</code>
                </dd>
              </div>
            ))}
          </dl>
          <div className="project-fields">
            <p>
              This runs developer-owned code with your local permissions in a fresh{' '}
              {browserNames[project.browser.name]} session for each run.
            </p>
            {env === 'STAGING' && (
              <label className="consent">
                <input
                  type="checkbox"
                  checked={authorized}
                  onChange={(e) => approve(e.target.checked)}
                />
                I confirm authorization for this staging run and synthetic data.
              </label>
            )}
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            <div className="row">
              <button
                disabled={busy}
                onClick={() => {
                  confirm(false)
                  approve(false)
                }}
              >
                Back
              </button>
              <button
                className="primary"
                disabled={busy || !!progress || !connected || (env === 'STAGING' && !authorized)}
                onClick={launch}
              >
                <Play />
                {busy ? 'Running…' : mode === 'compare' ? 'Run comparison' : 'Start experiment'}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  return (
    <>
      <div className="heading">
        <div>
          <h1>New experiment</h1>
          <p>Choose an environment, then review the workflow before it runs.</p>
        </div>
      </div>
      <section className="panel project-fields">
        <h2>Environment</h2>
        <div className="choices">
          {(
            [
              ['PLAYGROUND', FlaskConical, 'Playground', 'Explore the bundled synthetic apps.'],
              ['LOCAL', Laptop, 'Local development', 'Run a trusted test on loopback.'],
              ['STAGING', Server, 'Authorized staging', 'Use an approved QA origin.'],
            ] as const
          ).map(([key, Icon, name, hint]) => (
            <button
              key={key}
              aria-pressed={key === env}
              onClick={() => {
                setEnv(key)
                changeProject(data.active, key)
              }}
            >
              <Icon />
              <strong>{name}</strong>
              <small>{hint}</small>
            </button>
          ))}
        </div>
      </section>
      {env === 'PLAYGROUND' ? (
        <section className="panel project-fields">
          <h2>Playground scenarios</h2>
          <p>
            Choose one of ten presets, edit its YAML and select the implementation and controls.
          </p>
          <a className="button primary" href="#scenarios">
            Choose a scenario <ArrowRight />
          </a>
        </section>
      ) : (
        env &&
        (!project ? (
          <section className="panel empty compact">
            <h2>No active {env.toLowerCase()} projects</h2>
            <a href={'#register//' + env} className="button primary">
              Add project
            </a>
          </section>
        ) : (
          <form
            className="wizard"
            onSubmit={(e) => {
              e.preventDefault()
              confirm(true)
              window.scrollTo(0, 0)
            }}
          >
            <section className="panel project-fields">
              <div className="spread">
                <h2>Project &amp; test</h2>
                <AvailabilityCheck key={project.id} id={project.id} />
              </div>
              <div className="form-grid">
                <label>
                  Project
                  <select value={project.id} onChange={(e) => changeProject(e.target.value)}>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.origin}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Reliability suite
                  <select value={selected} onChange={(e) => select(e.target.value)}>
                    {project.suites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} · {s.file}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
            <section className="panel project-fields">
              <div className="spread">
                <h2>Execution</h2>
                <code>
                  {browserNames[project.browser.name]} · {project.browser.width} ×{' '}
                  {project.browser.height}
                </code>
              </div>
              <div className="row modes">
                {(
                  [
                    ['compare', 'Baseline + disrupted'],
                    ['baseline', 'Baseline only'],
                    ['disrupted', 'Disrupted only'],
                  ] as const
                ).map(([v, title]) => (
                  <button
                    type="button"
                    key={v}
                    aria-pressed={mode === v}
                    onClick={() => runMode(v)}
                  >
                    {title}
                  </button>
                ))}
              </div>
              {mode !== 'baseline' && (
                <>
                  <div className="spread">
                    <label className="row">
                      Custom profile
                      <select value={custom} onChange={(e) => pick(e.target.value)}>
                        <option value="">Use built-in settings</option>
                        {entries
                          .filter((x) => !x.archived)
                          .map(({ definition: d }) => (
                            <option
                              key={d.id}
                              value={d.id}
                              disabled={!capabilities(project.browser.name)[d.type]}
                            >
                              {d.name} · {preview(d)}{' '}
                              {!capabilities(project.browser.name)[d.type]
                                ? ' · Chromium only'
                                : ''}
                            </option>
                          ))}
                      </select>
                    </label>
                    <a href="#profiles">Manage profiles</a>
                  </div>
                  <div className="choices profiles">
                    {(Object.keys(profiles) as Profile[]).map((key) => {
                      const Icon = icons[key]
                      return (
                        <button
                          type="button"
                          key={key}
                          disabled={!capabilities(project.browser.name)[key]}
                          aria-pressed={!custom && profile === key}
                          onClick={() => {
                            pick('')
                            choose(key)
                          }}
                        >
                          <Icon />
                          <strong>{profiles[key].name}</strong>
                          <small>
                            {capabilities(project.browser.name)[key]
                              ? profiles[key].detail
                              : 'Requires Chromium'}
                          </small>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
              <div className="spread">
                <label>
                  Timeout per run (ms)
                  <input
                    type="number"
                    min={3000}
                    max={300000}
                    required
                    value={Number.isNaN(timeout) ? '' : (timeout ?? project.timeout)}
                    onChange={(e) => limit(e.target.valueAsNumber)}
                  />
                </label>
                <label className="consent">
                  <input
                    type="checkbox"
                    checked={details ?? project.details}
                    onChange={(e) => retain(e.target.checked)}
                  />
                  Keep sanitized request events
                </label>
                <button className="primary">
                  Review experiment <ArrowRight />
                </button>
              </div>
            </section>
          </form>
        ))
      )}
    </>
  )
}
