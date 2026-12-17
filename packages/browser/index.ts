import type { Page, Request } from 'playwright'
import type { Trace } from '../recorder/index.ts'
import type { Condition, Scenario } from '../scenarios/index.ts'
import { setTimeout as wait } from 'node:timers/promises'

import { abortable } from '../shared/abort.ts'
import { controls } from './controls.ts'
export { Unsupported } from './controls.ts'
export function observe(page: Page, trace: Trace) {
  const requests = new Map<Request, ReturnType<Trace['record']>>()
  page.on('console', (msg) => {
    const value = msg.text()
    // Never retain arbitrary console strings, headers, request bodies or query strings.
    const safe = /^(state|recovery):[a-zA-Z0-9 %]+$/.test(value)
    trace.record('Console', msg.type(), safe ? value : undefined)
    if (safe) trace.record(value.startsWith('state:') ? 'State' : 'Recovery', value.split(':')[1])
  })
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/'))
      requests.set(request, trace.record('API', request.method() + ' ' + path))
  })
  const status = new WeakMap<Request, number>()
  page.on('response', (r) => {
    status.set(r.request(), r.status())
    const delay = r.headers()['x-mock-delay']
    if (delay) trace.record('State', 'Mock delay', delay + ' ms')
  })
  page.on('requestfinished', (request) => {
    const code = status.get(request)
    requests.get(request)?.(code === undefined ? 'Response status unobserved' : 'HTTP ' + code)
    requests.delete(request)
  })
  page.on('requestfailed', (r) => {
    requests.get(r)?.(r.failure()?.errorText ?? 'Failed')
    requests.delete(r)
  })
  page.once('close', () => {
    for (const finish of requests.values()) finish('Incomplete at page close')
    requests.clear()
  })
}
export async function workflow(
  page: Page,
  s: Scenario,
  active: Set<Condition>,
  trace: Trace,
  cancellation: AbortSignal,
  check: (signal: AbortSignal) => Promise<void>,
) {
  const pending = new Set(s.conditions)
  const timers: NodeJS.Timeout[] = []
  const open = new Map<Condition, ReturnType<Trace['record']>>()
  const abort = new AbortController()
  const signal = AbortSignal.any([cancellation, abort.signal])
  const closed = () => abort.abort(new Error('The fixture page closed during execution'))
  const crashed = () => abort.abort(new Error('The fixture page crashed during execution'))
  page.once('close', closed)
  page.once('crash', crashed)
  if (page.isClosed()) closed()
  let queue = Promise.resolve()
  // Serialize protocol changes. Interrupt long waits immediately on a failed
  // timer so a later deadline cannot obscure the original browser error.
  function serialize(fn: () => Promise<void>) {
    queue = queue
      .then(async () => {
        if (!signal.aborted) await fn()
      })
      .catch((e) => abort.abort(e))
    return queue
  }
  function ensure() {
    signal.throwIfAborted()
  }
  function later(fn: () => Promise<void>, ms: number) {
    if (!signal.aborted) timers.push(setTimeout(() => void serialize(fn), ms))
  }
  const apply = async (condition: Condition) => {
    await abortable(signal, () => change(condition.type, [...active]))
    ensure()
  }
  let change: Awaited<ReturnType<typeof controls>>
  async function start(c: Condition) {
    pending.delete(c)
    active.add(c)
    await apply(c)
    const finish = trace.record(
      c.type === 'cpu'
        ? 'CPU'
        : c.type === 'latency'
          ? 'Latency'
          : ['background', 'navigate', 'reload', 'viewport'].includes(c.type)
            ? 'State'
            : 'Network',
      c.type,
      JSON.stringify(c),
    )
    if ('duration' in c) {
      open.set(c, finish)
      later(async () => {
        active.delete(c)
        await apply(c)
        open.delete(c)
        finish()
        trace.record('State', c.type + ' ended')
      }, c.duration)
    } else active.delete(c)
  }
  try {
    change = await abortable(signal, () => controls(page, s.conditions))
    // Chromium can report load before painting its first actionable frame.
    // Start the scenario clock only once layout can settle for a real click.
    if (s.workflow.some((step) => step.action === 'click')) {
      const rendered = trace.record('State', 'First stable frame')
      await abortable(signal, () =>
        page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        ),
      )
      rendered()
    }
    const origin = trace.now()
    for (const c of pending)
      if (c.at !== undefined) {
        if (c.at === 0) await serialize(() => start(c))
        else later(() => start(c), Math.max(0, c.at - (trace.now() - origin)))
      }
    for (const a of s.workflow.slice(1)) {
      ensure()
      if ('target' in a)
        for (const c of pending) if (c.before === a.target) await serialize(() => start(c))
      await queue
      ensure()
      const end = trace.record(
        'Interaction',
        a.action + ('target' in a ? ' ' + a.target : ''),
        'duration' in a ? a.duration + ' ms' : undefined,
      )
      try {
        if (a.action === 'type')
          await abortable(signal, () => page.locator('#' + a.target).fill(a.value))
        if (a.action === 'click')
          await abortable(signal, () => page.locator('#' + a.target).click())
        if (a.action === 'wait') await wait(a.duration, undefined, { signal })
      } finally {
        end()
      }
    }
    await queue
    ensure()
    if (pending.size)
      throw new RangeError('Workflow ended before a scheduled condition. Add a wait step.')
    if ([...active].some((c) => c.type === 'background'))
      throw new RangeError('Allow the page to resume before assertions')
    await check(signal)
    await queue
    ensure()
  } catch (error) {
    if (signal.aborted) throw signal.reason
    throw error
  } finally {
    page.off('close', closed)
    page.off('crash', crashed)
    abort.abort()

    timers.forEach(clearTimeout)
    await queue
    for (const finish of open.values()) finish()
    active.clear()
  }
}
