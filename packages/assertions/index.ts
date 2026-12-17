import { setTimeout as wait } from 'node:timers/promises'
import type { Page } from 'playwright'
import type { Run } from '../shared/model.ts'
import { abortable } from '../shared/abort.ts'
import type { Trace } from '../recorder/index.ts'

export class ObservationTimeout extends Error {}

// One start time, independent sampling. Only a value returned inside the
// observation window can prove a match or a mismatch.
export async function evaluate(page: Page, run: Run, trace: Trace, signal: AbortSignal) {
  const stop = new AbortController()
  const start = trace.now()
  async function sample(a: Run['scenario']['assertions'][number]) {
    const el = page.locator('#' + a.target)
    const expected = a.type === 'visible' ? 'true' : a.expected
    const read = async () =>
      a.type === 'text-preserved'
        ? el.inputValue()
        : a.type === 'visible'
          ? String(await el.isVisible())
          : el.innerText()
    const finish = trace.record(
      'Assertion',
      a.type + ' · ' + a.target,
      a.within ? 'Within ' + a.within + ' ms' : undefined,
    )
    const expiry = new AbortController()
    const active = AbortSignal.any([signal, stop.signal, expiry.signal])
    const deadline = a.within ? start + a.within : Infinity
    const timer = a.within
      ? setTimeout(() => expiry.abort(), Math.max(0, deadline - trace.now()))
      : undefined
    let actual: string | undefined
    try {
      while (trace.now() < deadline) {
        const value = await abortable(active, read)
        active.throwIfAborted()
        if (trace.now() > deadline) break
        actual = value
        if (!a.within || actual === expected) break
        await wait(25, undefined, { signal: active })
      }
    } catch (error) {
      if (!expiry.signal.aborted) throw error
    } finally {
      clearTimeout(timer)
      finish(JSON.stringify({ expected, actual, within: a.within }))
    }
    signal.throwIfAborted()
    if (actual === undefined)
      throw new ObservationTimeout('No observation of ' + a.target + ' within ' + a.within + ' ms')
    return { ...a, expected, actual, pass: actual === expected }
  }
  const tasks = run.scenario.assertions.map(sample)
  try {
    const checks = await Promise.all(tasks)
    signal.throwIfAborted()
    run.checks.push(...checks)
    for (const c of checks)
      if (!c.pass)
        trace.record(
          'Failure',
          c.target + ' mismatch',
          JSON.stringify({ expected: c.expected, actual: c.actual, within: c.within }),
        )
  } finally {
    stop.abort()
    await Promise.allSettled(tasks)
  }
}
