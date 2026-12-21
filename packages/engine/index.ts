import { installed } from './inspect.ts'
import { chromium, type Browser, type Page } from 'playwright'
import { randomUUID } from 'node:crypto'
import { playground } from '../../apps/playground/index.ts'
import { schema, modeSchema, type Mode, type Scenario } from '../scenarios/index.ts'
import { recorder } from '../recorder/index.ts'
import type { Run, TraceEvent } from '../shared/model.ts'
import type { Store } from '../storage/index.ts'
import { observe, Unsupported, workflow } from '../browser/index.ts'
import { abortable } from '../shared/abort.ts'
import { verifyFixture } from '../browser/controls.ts'
import { evaluate, ObservationTimeout } from '../assertions/index.ts'

export interface Options {
  settings?: { width: number; height: number; screenshots?: boolean }
  signal?: AbortSignal
  store?: Store
  baseline?: boolean
  notify?: (event: TraceEvent) => void
  onPage?: (page: Page, signal: AbortSignal) => Promise<void>
}
export async function experiment(input: Scenario, mode: Mode, options: Options = {}): Promise<Run> {
  const scenario = schema.parse(input)
  const run: Run = {
    id: randomUUID(),
    scenario,
    mode: modeSchema.parse(mode),
    baseline: !!options.baseline,
    state: 'CREATED',
    started: new Date().toISOString(),
    ended: '',
    duration: 0,
    environment: {
      node: process.version,
      platform: process.platform + ' ' + process.arch,
      browser: '',
      width: options.settings?.width ?? 1080,
      height: options.settings?.height ?? 680,
    },
    checks: [],
    events: [],
  }
  const trace = recorder(run, options.notify)
  const deadline = new AbortController()
  const timeout = scenario.timeout
  if (timeout > 120000 || timeout < 500) throw Error('Invalid scenario timeout.')
  const timer = setTimeout(() => deadline.abort(), timeout)
  const fault = new AbortController()
  const signal = AbortSignal.any([
    deadline.signal,
    fault.signal,
    ...(options.signal ? [options.signal] : []),
  ])
  let browser: Browser | undefined, service: Awaited<ReturnType<typeof playground>> | undefined
  let closing: Promise<void> | undefined
  const closeBrowser = () => (closing ??= browser?.close())
  const stop = () => {
    void closeBrowser()?.catch(() => {})
  }
  let final: Run['state'] = 'COMPLETED'
  trace.transition('CREATED')
  try {
    trace.transition('PREPARING')
    signal.throwIfAborted()
    service = await playground(0, scenario.seed)
    signal.throwIfAborted()
    if (!installed(chromium))
      throw Error('Chromium browser missing. Install the matching Playwright shell.')
    browser = await chromium.launch({
      timeout: Math.max(1, scenario.timeout - trace.now()),
      handleSIGINT: false,
      handleSIGTERM: false,
    })
    signal.addEventListener('abort', stop, { once: true })
    signal.throwIfAborted()
    run.environment.browser = 'Chromium ' + browser.version()
    const page = await browser.newPage({
      viewport: { width: run.environment.width, height: run.environment.height },
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(Math.min(5000, scenario.timeout))
    observe(page, trace)
    page.on('pageerror', (error) =>
      fault.abort(new Error('Fixture script error: ' + error.message)),
    )
    const setup = options.onPage
    if (setup) await abortable(signal, () => setup(page, signal))
    signal.throwIfAborted()
    trace.transition('RUNNING')
    const end = trace.record('Interaction', 'open')
    try {
      await verifyFixture(
        page,
        await page.goto(service.url + '/' + scenario.fixture + '?mode=' + mode),
      )
    } finally {
      end()
    }
    await workflow(
      page,
      run.baseline ? { ...scenario, conditions: [] } : scenario,
      service.active,
      trace,
      signal,
      (activeSignal) => evaluate(page, run, trace, activeSignal),
    )
    if (options.settings?.screenshots !== false)
      run.screenshot = (await page.screenshot({ type: 'png' })).toString('base64')
    signal.throwIfAborted()
  } catch (e) {
    if (fault.signal.aborted) e = fault.signal.reason
    if (options.signal?.aborted) final = 'CANCELLED'
    else {
      final = 'FAILED'
      run.error = {
        kind:
          deadline.signal.aborted ||
          trace.now() >= scenario.timeout ||
          e instanceof ObservationTimeout
            ? 'timeout'
            : e instanceof Unsupported
              ? 'unsupported'
              : e instanceof RangeError
                ? 'configuration'
                : 'browser',
        message: deadline.signal.aborted
          ? 'Experiment exceeded ' + scenario.timeout + ' ms'
          : String(e).split('\n')[0].slice(0, 260),
      }
      trace.record('State', run.error.kind, run.error.message)
    }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
    // Finish observing the page before stopping its server. Otherwise disposal of
    // the fixture socket can look like a network failure during the workflow.
    let cleanupFailed = false
    try {
      await closeBrowser()
    } catch {
      cleanupFailed = true
    }
    try {
      await service?.close()
    } catch {
      cleanupFailed = true
    }
    if (cleanupFailed) {
      final = 'FAILED'
      run.error = { kind: 'browser', message: 'Resource cleanup failed' }
    }
    trace.transition(final)
    run.duration = trace.now()
    run.ended = new Date().toISOString()
  }
  options.store?.save(run)
  return run
}
