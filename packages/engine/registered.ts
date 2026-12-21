import { installed } from './inspect.ts'
import { randomUUID } from 'node:crypto'
import { launchMatched } from './adapter/legacy.ts'
import { compatibleVersion, capabilities, browserNames } from '../shared/compatibility.ts'
import { chromium, firefox, webkit, type BrowserServer } from 'playwright'
import {
  executionSchema,
  observedRecovery,
  type Project,
  type ProjectRun,
  type Execution,
} from '../shared/projects.ts'
import type { Outcome } from '../shared/profiles.ts'
import type { TraceEvent } from '../shared/model.ts'
import type { Store } from '../storage/index.ts'
import { resolveSuite, probeRun } from './projects.ts'
import { runSuite } from './adapter/runner.ts'
import type { Notice } from './adapter/events.ts'

export const outcomeMessages: Record<Outcome, string> = {
  PASSED: 'The test runner passed and recorded matching assertions.',
  BASELINE_FAILED:
    'An assertion failed without disruption. This baseline cannot establish a regression.',
  ASSERTION_FAILED:
    'A Playwright assertion failed. Inspect the baseline before drawing conclusions.',
  CONFIGURATION_ERROR:
    'Check project dependencies, the selected spec and the supported single-project Playwright configuration.',
  BROWSER_ERROR:
    'Check the selected browser, test setup, navigation, actions and cleanup. A runner error alone cannot establish an assertion mismatch.',
  UNSUPPORTED:
    'This run requires an unsupported browser feature or another origin, window or socket.',
  TIMEOUT: 'The experiment or test deadline elapsed. Inspect the last observed step.',
  ENVIRONMENT_UNAVAILABLE:
    'The approved origin did not return a successful document. Check the running server, port and root path.',
  CANCELLED: 'Execution was stopped. Partial observations cannot establish a result.',
  INCONCLUSIVE: 'The run lacked a complete test, page load, condition or assertion observation.',
}
export interface ProjectProgress {
  mode: ProjectRun['mode']
  start: number
  timeout: number
  label: string
}
export function validateExecution(db: Store, input: unknown) {
  const options = executionSchema.parse(input)
  const project = db.projects.get(options.project)
  if (project.archived) throw Error('Restore the archived project before running.')
  if (options.revision && options.revision !== project.revision)
    throw Error('Registration changed. Review it again.')
  if (project.environment === 'STAGING' && (!project.authorized || !options.authorized))
    throw Error('Confirm staging authorization and synthetic data for this run.')
  const suite = options.suite ?? project.selected
  if (!project.suites.some((s) => s.id === suite)) throw Error('Select a registered suite.')
  const entry = options.custom ? db.profiles.get(options.custom) : undefined
  if (entry?.archived) throw Error('Restore the archived profile first.')
  if (
    options.reviewedProfile &&
    JSON.stringify(entry?.definition) !== JSON.stringify(options.reviewedProfile)
  )
    throw Error('Profile changed. Review the current settings.')
  if (entry) options.profile = entry.definition.type
  return { project, options, suite, custom: entry?.definition }
}
export async function executeProject(
  db: Store,
  input: unknown,
  signal: AbortSignal,
  notify?: (p: ProjectProgress) => void,
  batch = randomUUID(),
) {
  const { project, options, suite, custom } = validateExecution(db, input)
  options.reviewedProfile = custom
  const results: ProjectRun[] = []
  const modes = options.mode === 'compare' ? (['baseline', 'disrupted'] as const) : [options.mode]
  for (const mode of modes) {
    const latest = db.projects.get(project.id)
    if (latest.archived || latest.revision !== project.revision)
      throw Error('Project registration changed during the experiment.')
    const run = await executeOnce(project, suite, mode, options, batch, signal, notify)
    if (signal.aborted && run.state === 'COMPLETED') {
      run.state = 'CANCELLED'
      run.outcome = 'CANCELLED'
      run.message = outcomeMessages.CANCELLED
      const last = run.events.at(-1)!
      last.label = run.state
      last.detail = run.outcome
    }
    db.projects.save(run)
    results.push(run)
    if (signal.aborted || run.state !== 'COMPLETED') break
  }
  return results
}

async function executeOnce(
  p: Project,
  suite: string,
  mode: ProjectRun['mode'],
  opts: Execution,
  batch: string,
  external: AbortSignal,
  notify?: (p: ProjectProgress) => void,
) {
  const zero = Date.now(),
    start = performance.now()
  const timeout = opts.timeout ?? p.timeout
  const profile = mode === 'baseline' ? null : opts.profile
  const run: ProjectRun = {
    id: randomUUID(),
    project: p.id,
    batch,
    name: p.name,
    revision: p.revision,
    suite,
    version: p.version,
    commit: p.commit,
    release: p.release,
    environment: p.environment,
    mode,
    profile,
    custom:
      profile && opts.reviewedProfile ? { ...opts.reviewedProfile, description: '' } : undefined,
    timeout,
    viewport: p.browser,
    details: opts.details ?? p.details,
    started: new Date(zero).toISOString(),
    ended: '',
    duration: 0,
    platform: process.platform + ' ' + process.arch,
    state: 'FAILED',
    outcome: 'CONFIGURATION_ERROR',
    message: '',
    tests: 0,
    errors: 0,
    ready: false,
    restored: false,
    reconnected: false,
    checks: [],
    events: [],
    browser: '',
    playwright: '',
    fingerprint: '',
  }
  const elapsed = () => Math.round(performance.now() - start)
  function record(
    track: TraceEvent['track'],
    label: string,
    ms = elapsed(),
    detail?: string,
    duration?: number,
  ) {
    run.events.push({ seq: run.events.length, track, label, ms, detail, duration })
    if (track === 'State' || track === 'Failure' || track === 'Recovery') {
      try {
        notify?.({ mode, start, timeout, label })
      } catch {
        notify = undefined
      }
    }
  }
  const issues = new Set<Outcome>()
  let activation: number | undefined
  let observed = false
  let navigation = 0,
    unavailable: string | undefined
  let loaded: number | undefined
  let complete = false,
    active = 0,
    restored = 0,
    contexts = 0,
    loads = 0
  function observe(e: Notice) {
    const ms = Math.max(0, (e.at ?? Date.now()) - zero)
    if (e.browser && /^\d+(\.\d+)+$/.test(e.browser))
      run.browser = browserNames[p.browser.name] + ' ' + e.browser
    if (e.issue) issues.add(e.issue)
    switch (e.kind) {
      case 'navigation':
        navigation++
        if (
          e.issue === 'ENVIRONMENT_UNAVAILABLE' &&
          e.status &&
          Number.isInteger(e.status) &&
          e.status >= 400 &&
          e.status <= 599
        )
          unavailable ??=
            'Test ' +
            run.tests +
            ', main-frame navigation ' +
            navigation +
            ' returned HTTP ' +
            e.status +
            '. Error documents cannot establish availability, even when expected.'
        break
      case 'test':
        navigation = 0
        if (run.tests > 0 && !observed) issues.add('INCONCLUSIVE')
        activation = undefined
        loaded = undefined
        observed = false
        run.tests++
        break
      case 'begin':
        contexts++
        break
      case 'ready':
        loaded = ms
        loads++
        run.ready = true
        break
      case 'complete':
        complete = true
        break
      case 'error':
        run.errors++
        break
      case 'online':
        run.reconnected = true
        break
      case 'started':
        activation = ms
        active++
        break
      case 'restored':
        restored++
        break
      case 'passed':
      case 'failed':
        // A check that finished before the app loaded cannot attest to its behavior.
        if (
          loaded !== undefined &&
          (!profile || activation !== undefined) &&
          ms + (e.duration ?? 0) >= Math.max(loaded, activation ?? 0)
        )
          observed = true
        if (e.key) run.checks.push({ key: e.key, pass: e.kind === 'passed', ms })
        break
    }
    record(e.track, e.label, ms, e.detail, e.duration)
  }
  const deadline = new AbortController()
  if (timeout > 300000 || timeout < 3000) throw Error('Invalid project timeout.')
  const timer = setTimeout(() => deadline.abort(), timeout)
  const signal = AbortSignal.any([external, deadline.signal])
  let browser:
    | Pick<BrowserServer, 'wsEndpoint' | 'close' | 'kill'>
    | Awaited<ReturnType<typeof launchMatched>>
    | undefined
  let failure: Outcome = 'CONFIGURATION_ERROR'
  async function attempt(): Promise<Outcome> {
    signal.throwIfAborted()
    if (profile && !capabilities(p.browser.name)[profile]) return 'UNSUPPORTED'
    let entry: ReturnType<typeof resolveSuite>
    try {
      entry = resolveSuite(p, suite)
    } catch (error) {
      if (error instanceof Error && !('code' in error)) run.message = error.message
      return 'CONFIGURATION_ERROR'
    }
    run.fingerprint = entry.fingerprint
    run.playwright = entry.version
    record('State', 'Checking approved origin')
    const probe = await probeRun(p, opts.authorized, signal)
    if (!probe.ok) {
      unavailable = probe.message
      return 'ENVIRONMENT_UNAVAILABLE'
    }
    record('State', 'Origin reachable')
    signal.throwIfAborted()
    failure = 'BROWSER_ERROR'
    const opening = elapsed()
    record('State', 'Starting ' + browserNames[p.browser.name])
    const type = { chromium, firefox, webkit }[p.browser.name]
    const local = compatibleVersion(entry.version).local
    if (local && !installed(type)) return 'BROWSER_ERROR'
    browser = !local
      ? await launchMatched(entry.entry, Math.max(1, timeout - elapsed()), signal)
      : await type.launchServer({
          host: '127.0.0.1',
          headless: true,
          timeout: Math.max(timeout - elapsed(), 1),
          handleSIGINT: false,
          handleSIGTERM: false,
        })
    record('Interaction', 'Launch browser', opening, undefined, elapsed() - opening)
    signal.throwIfAborted()
    record('State', 'Running Playwright')
    const code = await runSuite(
      {
        engine: p.browser.name,
        config: entry.config,
        spec: entry.spec,
        entry: entry.entry,
        endpoint: browser.wsEndpoint(),
        origin: p.origin,
        width: p.browser.width,
        height: p.browser.height,
        details: run.details,
        profile,
        custom: run.custom,
        timeout,
      },
      entry.cli,
      p.directory,
      signal,
      observe,
    )
    run.restored = !!profile && active > 0 && active === restored
    for (const issue of [
      'UNSUPPORTED',
      'ENVIRONMENT_UNAVAILABLE',
      'TIMEOUT',
      'CONFIGURATION_ERROR',
      'BROWSER_ERROR',
    ] as const)
      if (issues.has(issue)) return issue
    if (!complete || !run.tests) return 'CONFIGURATION_ERROR'
    if (
      issues.has('INCONCLUSIVE') ||
      contexts !== run.tests ||
      loads !== run.tests ||
      !run.checks.length ||
      !observed ||
      (profile && (!run.restored || active !== run.tests))
    )
      return 'INCONCLUSIVE'
    if (issues.has('ASSERTION_FAILED') && run.checks.some((c) => !c.pass) && code === 1)
      return mode === 'baseline' ? 'BASELINE_FAILED' : 'ASSERTION_FAILED'
    return code === 0 && run.checks.every((c) => c.pass) ? 'PASSED' : 'INCONCLUSIVE'
  }
  record('State', 'PREPARING', 0)
  try {
    run.outcome = await attempt()
  } catch {
    run.outcome = failure
  } finally {
    clearTimeout(timer)
    if (signal.aborted) run.outcome = external.aborted ? 'CANCELLED' : 'TIMEOUT'
    if (browser) {
      try {
        await browser.close()
        record('State', 'Browser closed')
      } catch {
        await browser.kill().catch(() => {})
        run.outcome = 'BROWSER_ERROR'
      }
    }
  }
  if (run.outcome === 'UNSUPPORTED' && profile && !capabilities(p.browser.name)[profile])
    run.message =
      profile +
      ' requires Chromium. Select viewport or offline for ' +
      browserNames[p.browser.name] +
      '.'
  else if (run.outcome === 'ENVIRONMENT_UNAVAILABLE' && unavailable) run.message = unavailable
  else if (!run.message || run.outcome !== 'CONFIGURATION_ERROR')
    run.message = outcomeMessages[run.outcome]
  run.state =
    run.outcome === 'CANCELLED'
      ? 'CANCELLED'
      : ['PASSED', 'BASELINE_FAILED', 'ASSERTION_FAILED', 'INCONCLUSIVE'].includes(run.outcome)
        ? 'COMPLETED'
        : 'FAILED'
  run.duration = elapsed()
  run.ended = new Date().toISOString()
  // Reporter and browser callbacks arrive from separate processes. Clamp wall-clock offsets
  // at the monotonic experiment boundary, then order ties by original delivery order.
  for (const check of run.checks) check.ms = Math.min(check.ms, run.duration)
  for (const e of run.events) {
    e.ms = Math.min(e.ms, run.duration)
    if (e.duration !== undefined) e.duration = Math.min(e.duration, run.duration - e.ms)
  }
  run.events.sort((a, b) => a.ms - b.ms || a.seq - b.seq).forEach((e, i) => (e.seq = i))
  run.recoveryMs = observedRecovery(run)
  record('State', run.state, run.duration, run.outcome)
  return run
}
