import '../../../packages/shared/dashboard-validation.ts'
import { started } from './onboarding.ts'
import { Boundary } from './Boundary.tsx'
import { Trends } from './Trends.tsx'
import { ChartNoAxesCombined } from 'lucide-react'
import { Profiles } from './Profiles.tsx'
import { SlidersHorizontal } from 'lucide-react'
import { Welcome } from './Welcome.tsx'
import release from '../../../package.json' with { type: 'json' }
import { createRoot } from 'react-dom/client'
import { Fragment, useLayoutEffect, useState, useEffect, useRef } from 'react'
import {
  FolderKanban,
  PlusCircle,
  Menu,
  HardDrive,
  LoaderCircle,
  Activity,
  PanelsTopLeft,
  GitCompareArrows,
  Braces,
  FlaskConical,
  Settings2,
  ChevronRight,
  Plus,
  Square,
  X,
} from 'lucide-react'
import { useLab, api, complain, seconds } from './session.ts'
import { Loading, LoadError } from './Status.tsx'
import { History } from './History.tsx'
import { Details, Comparison } from './Details.tsx'
import { Controls, Preferences } from './Controls.tsx'
import { ProjectWorkspace } from './ProjectWorkspace.tsx'
import { ProjectResult } from './ProjectResult.tsx'
import './style.css'
import './projects.css'
import './timeline.css'
import './theme.css'
const links = [
  ['overview', 'Overview', PanelsTopLeft],
  ['projects', 'Projects', FolderKanban],
  ['new', 'New experiment', PlusCircle],
  ['experiments', 'Experiments', Activity],
  ['comparison', 'Comparison', GitCompareArrows],
  ['trends', 'Trends', ChartNoAxesCombined],
  ['profiles', 'Profiles', SlidersHorizontal],
  ['scenarios', 'Scenarios', Braces],
  ['playground', 'Playground', FlaskConical],
  ['settings', 'Settings', Settings2],
] as const
function App() {
  const [open, show] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const content = useRef<HTMLElement>(null)
  const [hash, route] = useState(location.hash.slice(1))
  const {
    info,
    error,
    busy,
    progress,
    reload,
    poll,
    connected,
    connectionError,
    ready,
    clock,
    unreadable,
  } = useLab()
  useLayoutEffect(() => {
    if (info) document.documentElement.dataset.theme = info.settings.appearance
  }, [info?.settings.appearance])
  const [routeName, id = '', other = ''] = hash.split('/')
  const page = !routeName
    ? started.read()
      ? 'overview'
      : 'welcome'
    : routeName === 'run' && !id
      ? 'experiments'
      : routeName
  useEffect(() => {
    const change = () => {
      show(false)
      route(location.hash.slice(1))
      content.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    void reload()
    return () => window.removeEventListener('hashchange', change)
  }, [reload])
  useEffect(() => {
    let live = true
    const interval = busy || progress ? 400 : 4500
    const refresh = async () => {
      if (info) await poll()
      else await reload()
      if (live) timer = setTimeout(refresh, interval)
    }
    let timer = setTimeout(refresh, interval)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [busy, progress, poll, info, reload])
  const current = ['register', 'edit', 'project'].includes(page)
    ? 'projects'
    : ['run', 'result', 'records'].includes(page)
      ? 'experiments'
      : page || 'overview'

  const label =
    page === 'welcome' ? 'Get started' : (links.find(([key]) => key === current)?.[1] ?? 'Overview')
  useEffect(() => {
    document.title = (page === 'run' ? 'Run ' + id.slice(0, 8) : label) + ' · Chaos Lens'
  }, [page, id, label])
  return (
    <div className={'shell ' + (info?.settings.appearance ?? 'graphite')}>
      <a
        className="skip-link"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          content.current?.focus()
        }}
      >
        Skip to content
      </a>
      <aside
        className="sidebar"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            show(false)
            menu.current?.focus()
          }
        }}
      >
        <div className="side-head">
          <a href="#overview" className="brand" onClick={() => show(false)}>
            <svg viewBox="0 0 38 38" fill="none" aria-hidden="true">
              <g transform="rotate(-32 19 19)" strokeWidth="2.6">
                <ellipse cx="15" cy="19" rx="10.5" ry="15.3" stroke="#8864ef" />
                <ellipse cx="23" cy="19" rx="10.5" ry="15.3" stroke="#c6b3ff" />
              </g>
              <path
                d="M19 12.5 Q20.1 18 25.5 19 Q20.1 20 19 25.5 Q17.9 20 12.5 19 Q17.9 18 19 12.5Z"
                fill="var(--text)"
              />
            </svg>
            Chaos Lens
          </a>
          <a href="#new" className="button primary mobile-run" onClick={() => show(false)}>
            <Plus />
            New run
          </a>
          <button
            ref={menu}
            className="menu-toggle"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            aria-controls="navigation"
            aria-expanded={open}
            onClick={() => show(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <nav aria-label="Workspace" id="navigation" className={open ? 'expanded' : ''}>
          {links.map(([key, name, Icon]) => (
            <Fragment key={key}>
              {key === 'overview' && <small>Workspace</small>}
              {key === 'scenarios' && <small>Tools</small>}
              <a
                href={'#' + key}
                onClick={() => show(false)}
                aria-current={key === current ? 'page' : undefined}
              >
                <Icon />
                {name}
              </a>
            </Fragment>
          ))}
          <a href="#welcome" className="mobile-start" onClick={() => show(false)}>
            Get started
          </a>
        </nav>
        <footer className="spread">
          <span className="row">
            <HardDrive />
            Local only
          </span>
          <code>v{release.version}</code>
        </footer>
      </aside>
      <main>
        <header>
          <div className="row crumbs">
            <a href="#overview">Workspace</a>
            <ChevronRight />
            {page === 'run' ? (
              <>
                <a href="#experiments">Experiments</a>
                <ChevronRight />
                <code>{id.slice(0, 8)}</code>
              </>
            ) : (
              label
            )}
          </div>
          <div className="row">
            <a href="#welcome" className="start-link">
              Get started
            </a>
            <small className={'online ' + (connected ? '' : 'off')}>
              <i />
              {connected ? 'Connected' : connectionError ? 'Disconnected' : 'Connecting'}
            </small>
            <a className="button primary" href="#new">
              <Plus />
              New run
            </a>
          </div>
        </header>
        <article tabIndex={-1} ref={content} id="content">
          {!ready &&
            (connectionError ? (
              <LoadError workspace message={connectionError} retry={reload} />
            ) : (
              <Loading label="Loading workspace…" />
            ))}
          {ready && connectionError && (
            <div className="error spread" role="alert">
              <span>Connection lost. Showing the last available results.</span>
              <button onClick={reload}>Reconnect</button>
            </div>
          )}
          {error && (
            <div role="alert" className="error spread">
              {error}
              <button title="Dismiss" onClick={() => useLab.setState({ error: '' })}>
                <X />
              </button>
            </div>
          )}
          {!!unreadable?.length && (
            <details className="error">
              <summary>Skipped {unreadable.length} unreadable stored run(s)</summary>
              <p>Back up the database before repairing or removing damaged records.</p>
              <pre>{unreadable.join('\n')}</pre>
            </details>
          )}
          {(busy || progress) && (
            <div role="status" className="spread running">
              <LoaderCircle className="spin" />
              <span>{progress || 'Starting experiment…'}</span>
              {clock && (
                <code role="timer">
                  {seconds(clock.elapsed)} elapsed · {seconds(clock.timeout)} deadline
                </code>
              )}
              <button
                disabled={!clock?.batch}
                onClick={() => clock && api('cancel', { batch: clock.batch }).catch(complain)}
              >
                <Square />
                Cancel
              </button>
              {clock && (
                <progress
                  aria-label="Elapsed experiment budget"
                  max={clock.timeout}
                  value={Math.min(clock.timeout, clock.elapsed)}
                />
              )}
            </div>
          )}
          <Boundary key={hash}>
            {info &&
              ready &&
              (page === 'trends' ? (
                <Trends />
              ) : page === 'profiles' ? (
                <Profiles />
              ) : page === 'welcome' ? (
                <Welcome />
              ) : page === 'result' ? (
                <ProjectResult key={hash} id={id} other={other} />
              ) : ['projects', 'project', 'edit', 'register', 'new', 'records'].includes(page) ? (
                <ProjectWorkspace key={hash} page={page} id={id} />
              ) : page === 'run' ? (
                <Details id={id} />
              ) : page === 'experiments' ? (
                <History />
              ) : page === 'comparison' ? (
                <Comparison />
              ) : page === 'scenarios' || page === 'playground' ? (
                <Controls key={page} preview={page === 'playground'} />
              ) : page === 'settings' ? (
                <Preferences />
              ) : (
                <History overview />
              ))}
          </Boundary>
        </article>
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
