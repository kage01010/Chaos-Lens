import { limits } from '../../../packages/shared/settings-limits.ts'
import { useEffect, useState } from 'react'
import {
  Play,
  Check,
  CodeXml,
  FlaskConical,
  FileCode2,
  TriangleAlert,
  LoaderCircle,
  HardDrive,
  SlidersHorizontal,
} from 'lucide-react'
import {
  errorMessage,
  api,
  complain,
  useLab,
  type Mode,
  type Scenario,
  type Settings,
} from './session.ts'
function fixturePreview(origin: string, fixture: Scenario['fixture'], mode: Mode) {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)) return undefined
  if (!['document-editor', 'search', 'upload', 'form', 'tasks'].includes(fixture)) return undefined
  return origin + '/' + fixture + (mode === 'corrected' ? '?mode=corrected' : '?mode=buggy')
}

export function Controls({ preview = false }: { preview?: boolean }) {
  const { info, launch, busy, connected, progress } = useLab()
  const { presets, settings } = info!
  const [selected, select] = useState(presets[0])
  const [yaml, edit] = useState(selected.yaml),
    [mode, setMode] = useState<Mode>(settings.mode),
    [baseline, setBase] = useState(false)
  const [repeat, times] = useState(1)
  const [validation, set] = useState<{ yaml: string; error?: string; scenario?: Scenario }>({
    yaml: '',
  })
  useEffect(() => {
    let live = true
    const id = setTimeout(
      () =>
        api<Scenario>('validate', { yaml })
          .then((scenario) => {
            if (live) set({ yaml, scenario })
          })
          .catch((e) => {
            if (live) set({ yaml, error: errorMessage(e) })
          }),
      180,
    )
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [yaml])
  const valid = validation.yaml === yaml && validation.scenario
  const s = valid || selected.scenario
  return (
    <>
      <div className="heading">
        <div>
          <h1>{preview ? 'Playground' : 'Scenarios'}</h1>
          <p>
            {preview
              ? 'Explore a synthetic fixture. Each run opens a separate clean browser.'
              : 'Select a preset and edit its YAML. Changes apply to this run.'}
          </p>
        </div>
      </div>
      <div className="workbench">
        <section className="panel library">
          <div className="spread">
            <h2>Presets</h2>
            <code>{presets.length}</code>
          </div>
          {presets.map((p) => (
            <button
              aria-pressed={p.id === selected.id}
              className={p.id === selected.id ? 'active' : ''}
              key={p.id}
              onClick={() => {
                select(p)
                edit(p.yaml)
              }}
            >
              <strong>{p.scenario.name}</strong>
              <small>{p.scenario.fixture}</small>
            </button>
          ))}
        </section>
        <section className="panel editor">
          <div className="pad">
            <h2>
              {preview ? <FlaskConical /> : <CodeXml />}
              {s.name}
            </h2>
            <p>{s.description}</p>
          </div>
          <div className="row controls">
            <select
              aria-label="Implementation"
              value={mode}
              onChange={(e) => setMode(e.target.value === 'corrected' ? 'corrected' : 'buggy')}
            >
              <option value="buggy">Buggy</option>
              <option value="corrected">Corrected</option>
            </select>
            <label>
              Repeat{' '}
              <select value={repeat} onChange={(e) => times(+e.target.value)}>
                {[1, 2, 3, 5, 10].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={baseline}
                onChange={(e) => setBase(e.target.checked)}
              />{' '}
              Baseline
            </label>
            <button
              className="primary"
              disabled={!valid || busy || !connected || !!progress}
              onClick={() => launch({ yaml, mode, baseline, repeat })}
            >
              <Play />
              Run scenario
            </button>
          </div>
          {preview ? (
            <iframe
              title="Local fixture preview"
              key={mode + s.fixture}
              src={fixturePreview(info!.preview, s.fixture, mode)}
            />
          ) : (
            <>
              <div className="code-heading spread">
                <span className="row">
                  <FileCode2 />
                  Scenario YAML
                </span>
                {valid && (
                  <code>
                    {valid.workflow.length} step{valid.workflow.length === 1 ? '' : 's'} ·{' '}
                    {valid.conditions.length} condition{valid.conditions.length === 1 ? '' : 's'} ·{' '}
                    {valid.assertions.length} check{valid.assertions.length === 1 ? '' : 's'}
                  </code>
                )}
              </div>
              <textarea
                aria-label="Scenario YAML"
                aria-invalid={!!(validation.yaml === yaml && validation.error)}
                aria-describedby="validation"
                spellCheck={false}
                value={yaml}
                onChange={(e) => edit(e.target.value)}
              />
              <div
                id="validation"
                role="status"
                className={
                  'row validation ' +
                  (valid ? 'PASS' : validation.yaml === yaml && validation.error ? 'ERROR' : '')
                }
              >
                {valid ? (
                  <>
                    <Check />
                    Valid configuration · {valid.fixture} · {valid.timeout} ms deadline
                  </>
                ) : validation.yaml === yaml ? (
                  <>
                    <TriangleAlert />
                    <span>{validation.error}</span>
                  </>
                ) : (
                  <>
                    <LoaderCircle className="spin" />
                    Validating…
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </>
  )
}
export function Preferences() {
  const { info, reload } = useLab()
  const [previous, savedSettings] = useState(info!.settings)
  const [s, set] = useState(info!.settings),
    [saved, mark] = useState(false)
  function change(partial: Partial<Settings>) {
    set({ ...s, ...partial })
    mark(false)
  }
  return (
    <>
      <div className="heading">
        <div>
          <h1>Settings</h1>
          <p>Defaults are saved to chaos-lens.json.</p>
        </div>
      </div>
      <form
        className="panel prefs"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            if (
              s.retentionDays > 0 &&
              s.retentionDays !== info!.settings.retentionDays &&
              !confirm('Delete runs older than ' + s.retentionDays + ' days and save settings?')
            )
              return
            await api('settings', { previous, value: s })
            savedSettings(s)
            await reload()
            mark(true)
          } catch (e) {
            complain(e)
          }
        }}
      >
        <h2>
          <HardDrive />
          Local storage
        </h2>
        <code>{info!.location}</code>
        <p>Set directory in chaos-lens.json and restart to relocate future results.</p>
        <h2>
          <SlidersHorizontal />
          Run defaults
        </h2>
        {(
          [
            ['retentionDays', 'Keep runs for days (0 keeps all)'],
            ['timeout', 'Execution timeout (ms)'],
            ['width', 'Chromium width (px)'],
            ['height', 'Chromium height (px)'],
          ] as const
        ).map(([key, label]) => (
          <label className="spread" key={key}>
            {label}
            <input
              required
              type="number"
              {...limits[key]}
              value={Number.isNaN(s[key]) ? '' : s[key]}
              onChange={(e) => change({ [key]: e.target.valueAsNumber })}
            />
          </label>
        ))}
        <label className="spread">
          Save final screenshot
          <input
            type="checkbox"
            checked={s.screenshots}
            onChange={(e) => change({ screenshots: e.target.checked })}
          />
        </label>
        <label className="spread">
          Default implementation
          <select value={s.mode} onChange={(e) => change({ mode: e.target.value as Mode })}>
            <option>buggy</option>
            <option>corrected</option>
          </select>
        </label>
        <label className="spread">
          Appearance
          <select
            value={s.appearance}
            onChange={(e) => change({ appearance: e.target.value as Settings['appearance'] })}
          >
            <option value="graphite">Dark · graphite</option>
            <option value="light">Light</option>
            <option value="system">Follow system</option>
            <option value="contrast">High contrast</option>
          </select>
        </label>
        <button type="submit" className="primary">
          {saved ? 'Saved' : 'Save settings'}
        </button>
      </form>
    </>
  )
}
