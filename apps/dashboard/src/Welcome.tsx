import { started, rememberSample } from './onboarding.ts'
import { FlaskConical, FolderPlus, NotebookPen, ArrowRight, FolderOpen } from 'lucide-react'
import { useState } from 'react'
import type { Diagnostic, Inspection } from '../../../packages/shared/diagnostics.ts'
import { errorMessage, api, complain, go } from './session.ts'

declare global {
  interface Window {
    lensDesktop?: { directory: () => Promise<string | null> }
  }
}

export function Checks({ rows }: { rows: Diagnostic[] }) {
  const [result, set] = useState('')
  return (
    <div className="checks" aria-live="polite">
      {rows.map((d, i) => (
        <details key={d.code + i} open={d.level === 'Error' || d.level === 'Unsupported'}>
          <summary>
            <span className={d.level === 'Ready' ? 'PASS' : d.level === 'Error' ? 'FAIL' : ''}>
              {d.level}
            </span>{' '}
            {d.title} <code>{d.code}</code>
          </summary>
          <p>
            {d.explanation} {d.action}
          </p>
          <small>
            {d.field} · {d.docs}
          </small>
        </details>
      ))}
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              rows.map((x) => [x.code, x.level, x.field, x.action].join(' · ')).join('\n'),
            )
            set('Copied')
          } catch {
            set('Clipboard unavailable. Select a code to copy it.')
          }
        }}
      >
        Copy diagnostics
      </button>{' '}
      {result}
    </div>
  )
}

export function Welcome() {
  const [starting, set] = useState(false)
  const finish = (next: string) => {
    started.write('1')
    go(next)
  }
  return (
    <section className="welcome-start">
      <small>CHAOS LENS / GET STARTED</small>
      <h1>What happens when the network drops?</h1>
      <p>
        Compare a normal run with a disrupted one. Follow each request, assertion and recovery on
        the timeline.
      </p>
      <div className="welcome-options">
        <button onClick={() => finish('playground')}>
          <FlaskConical />
          <strong>Explore Playground</strong>
          <small>Investigate a lost draft in the bundled editor.</small>
        </button>
        <button onClick={() => finish('new')}>
          <FolderPlus />
          <strong>Connect Existing Project</strong>
          <small>Bring an approved origin and a trusted Playwright test.</small>
        </button>
        <button
          disabled={starting}
          onClick={async () => {
            set(true)
            try {
              const sample = await api<{ origin: string; directory: string; existing?: string }>(
                'sample',
                {},
              )
              rememberSample(sample)
              finish(sample.existing ? 'project/' + sample.existing : 'register//sample')
            } catch (e) {
              complain(e)
            } finally {
              set(false)
            }
          }}
        >
          <NotebookPen />
          <strong>{starting ? 'Starting Field Notes…' : 'Try Independent Sample'}</strong>
          <small>Start the local survey journal on port 4399 and review its save test.</small>
        </button>
      </div>
      <div className="spread">
        <small>No account needed. Results stay in this workspace.</small>
        <button onClick={() => finish('overview')}>
          Skip setup <ArrowRight />
        </button>
      </div>
    </section>
  )
}

export function Inspect({
  onSuite,
  onPick,
}: {
  onPick: () => void
  onSuite: (file: string) => void
}) {
  const [meta, set] = useState<Inspection>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const field = (name: string) =>
    document.querySelector<HTMLInputElement>('.project-form [name="' + name + '"]')!
  async function inspect(pick = false) {
    const input = field('directory')
    const before = input.value
    wait(true)
    fail('')
    set(undefined)
    try {
      if (pick) {
        const path = await window.lensDesktop?.directory()
        if (!path) return
        if (!input.isConnected || input.value !== before) return
        input.value = path
        onPick()
      }
      const directory = input.value
      const found = await api<Inspection>('inspect', directory)
      if (!input.isConnected || input.value !== directory) return
      set(found)
      // Programmatic field assignments do not fire the form's change event.
      if (found.name && (!field('name').value || !field('id').value)) onPick()
      if (!field('name').value)
        field('name').value = found.name.replace(/[^a-zA-Z0-9_. -]/g, ' ').trim()
      if (!field('id').value)
        field('id').value = found.name
          .toLowerCase()
          .replace(/^[^a-z]+/, '')
          .replace(/[^a-z0-9-]+/g, '-')
          .slice(0, 48)
    } catch (e) {
      fail(errorMessage(e))
    } finally {
      wait(false)
    }
  }
  return (
    <div className="wide inspect-project">
      <div className="row">
        {window.lensDesktop && (
          <button type="button" disabled={busy} onClick={() => inspect(true)}>
            <FolderOpen />
            Browse folders
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => inspect()}>
          {busy ? 'Reading package…' : 'Inspect project'}
        </button>
        <small>Read local metadata without running code.</small>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {meta && (
        <div className="detected">
          <strong>Detected</strong> · {meta.name} · {meta.manager} · Playwright{' '}
          {meta.version ?? 'missing'}
          <p>
            Browser files found · {meta.browsers.join(', ') || 'None detected'}. Run readiness to
            verify launch.
          </p>
          <div className="form-grid">
            <label>
              Detected configurations
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) field('config').value = e.target.value
                }}
              >
                <option value="">Use a configuration…</option>
                {meta.configs.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <label>
              Candidate test files
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) onSuite(e.target.value)
                }}
              >
                <option value="">Set the first suite…</option>
                {meta.specs.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          </div>
          <small>
            Check the suggested fields below. Test selection and trust are yours to confirm.
          </small>
        </div>
      )}
    </div>
  )
}
