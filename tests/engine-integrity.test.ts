import { expect, test, vi } from 'vitest'
import { setTimeout as wait } from 'node:timers/promises'
import { playground } from '../apps/playground/index.ts'
import { experiment } from '../packages/engine/index.ts'
import { preset, type Scenario } from '../packages/scenarios/index.ts'
import { outcome } from '../packages/shared/model.ts'

function editor(): Scenario {
  return {
    ...preset('interrupted-save'),
    workflow: [{ action: 'open' }],
    conditions: [],
    assertions: [{ type: 'visible', target: 'editor' }],
  }
}

test.each(['http', 'script', 'reload'])(
  'a failed %s load cannot become a fixture mismatch',
  async (kind) => {
    const s = editor()
    if (kind === 'reload') s.conditions = [{ type: 'reload', at: 0 }]
    const run = await experiment(s, 'corrected', {
      onPage: async (page) => {
        let visits = 0
        if (kind === 'script') await page.route('**/fixture.js', (route) => route.abort())
        else
          await page.route('**/document-editor*', (route) =>
            kind === 'reload' && !visits++
              ? route.continue()
              : route.fulfill({ status: 503, body: 'unavailable' }),
          )
      },
    })
    expect(outcome(run)).toBe('ERROR')
    expect(run.error?.kind).toBe('browser')
    expect(run.error?.message).toContain(kind === 'script' ? 'initialization' : 'HTTP 503')
    expect(run.checks).toEqual([])
    expect(run.events.some((e) => e.track === 'Failure')).toBe(false)
  },
)

test('a delayed first observation cannot prove a pass or a mismatch', async () => {
  const s = editor()
  s.assertions[0].within = 40
  const run = await experiment(s, 'corrected', {
    onPage: async (page) => {
      const el = page.locator('#editor')
      vi.spyOn(el, 'isVisible').mockImplementation(async () => {
        await wait(150)
        return true
      })
      vi.spyOn(page, 'locator').mockReturnValue(el)
    },
  })
  expect(run.error?.kind).toBe('timeout')
  expect(run.error?.message).toContain('No observation')
  expect(run.checks).toHaveLength(0)
})

test('a slow sibling cannot block retries or replace the last timely result', async () => {
  const s = editor()
  s.assertions = [
    { type: 'visible', target: 'editor', within: 250 },
    { type: 'text', target: 'status', expected: 'Ready' },
    { type: 'visible', target: 'save-button', within: 250 },
  ]
  const run = await experiment(s, 'corrected', {
    onPage: async (page) => {
      const visible = page.locator('#editor'),
        status = page.locator('#status'),
        button = page.locator('#save-button')
      vi.spyOn(visible, 'isVisible').mockResolvedValueOnce(false).mockResolvedValue(true)
      vi.spyOn(status, 'innerText').mockImplementation(async () => {
        await wait(500)
        return 'Ready'
      })
      vi.spyOn(button, 'isVisible')
        .mockResolvedValueOnce(false)
        .mockImplementation(async () => {
          await wait(400)
          return true
        })
      vi.spyOn(page, 'locator').mockImplementation((selector) =>
        selector === '#editor' ? visible : selector === '#status' ? status : button,
      )
    },
  })
  expect(run.checks.map((c) => c.actual)).toEqual(['true', 'Ready', 'false'])
  const spans = run.events.filter((e) => e.track === 'Assertion')
  expect(spans[0].duration!).toBeLessThan(spans[1].duration!)
  expect(spans[2].duration!).toBeLessThan(spans[1].duration!)
  expect(outcome(run)).toBe('FAIL')
})

test('a cancelled setup hook cannot strand browser cleanup or reenter RUNNING', async () => {
  const ctrl = new AbortController()
  let resume!: () => void
  const hook = new Promise<void>((resolve) => {
    resume = resolve
  })
  let aborted = false
  let closed = false
  try {
    const run = await experiment(editor(), 'corrected', {
      signal: ctrl.signal,
      onPage: async (page, signal) => {
        page.on('close', () => {
          closed = true
        })
        ctrl.abort()
        aborted = signal.aborted
        await hook
      },
    })
    expect(run.state).toBe('CANCELLED')
    expect(closed).toBe(true)
    expect(aborted).toBe(true)
    expect(run.events.map((e) => e.label)).toEqual(['CREATED', 'PREPARING', 'CANCELLED'])
  } finally {
    resume()
  }
})

test.each(['throw', 'reject'])(
  'an observer that can %s cannot prevent a terminal result',
  async (failure) => {
    const warning = vi.spyOn(process, 'emitWarning').mockImplementation(() => {})
    const delivered: string[] = []
    const notify = (event: { label: string }) => {
      delivered.push(event.label)
      if (failure === 'reject') return Promise.reject(Error('observer'))
      throw Error('observer')
    }
    try {
      const run = await experiment(editor(), 'corrected', { notify })
      expect(outcome(run)).toBe('PASS')
      // CREATED and PREPARING may both be sent before a rejected promise settles.
      expect(delivered[0]).toBe('CREATED')
      expect(delivered).not.toContain('RUNNING')
      expect(delivered).not.toContain('COMPLETED')
      expect(
        warning.mock.calls.filter(([message]) => String(message).includes('progress observer')),
      ).toHaveLength(1)
      expect(warning).toHaveBeenCalledWith(expect.stringContaining('progress observer'))
      expect(run.events.at(-1)?.label).toBe('COMPLETED')
    } finally {
      warning.mockRestore()
    }
  },
)

test('abort during a protocol mutation does not wait for it or record an unapplied condition', async () => {
  const s = editor()
  s.conditions = [{ type: 'viewport', at: 0, duration: 1000, width: 390, height: 700 }]
  const ctrl = new AbortController()
  let resume!: () => void
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })
  try {
    const run = await experiment(s, 'corrected', {
      signal: ctrl.signal,
      onPage: async (page) => {
        const original = page.setViewportSize.bind(page)
        vi.spyOn(page, 'setViewportSize').mockImplementation(async (size) => {
          if (size.width !== 390) return original(size)
          ctrl.abort()
          await pending
        })
      },
    })
    expect(run.state).toBe('CANCELLED')
    expect(run.events.some((e) => e.label === 'viewport')).toBe(false)
    resume()
    await wait(0)
    expect(run.events.at(-1)?.label).toBe('CANCELLED')
  } finally {
    resume()
  }
})

test('stopping the fixture during a delayed request cannot send an early acknowledgement', async () => {
  const app = await playground()
  let resolve!: () => void
  const promise = new Promise<void>((ready) => {
    resolve = ready
  })
  const iterate = app.active[Symbol.iterator].bind(app.active)
  app.active.add({ type: 'delay', before: 'process', ms: 3000, duration: 5000 })
  vi.spyOn(app.active, Symbol.iterator).mockImplementation(() => {
    resolve()
    return iterate()
  })
  const request = fetch(app.url + '/api/process', { method: 'POST' }).then(
    (response) => response.status,
    () => null,
  )
  try {
    // Wait for the actual handler, without relying on host scheduling or a sleep.
    await Promise.race([
      promise,
      request.then(() => {
        throw Error('Request ended before delay')
      }),
    ])
  } finally {
    await app.close()
  }
  expect(await request).toBeNull()
})

test('shutdown clips an unfinished API span without inventing a response', async () => {
  const s = preset('slow-backend')
  s.conditions = [{ type: 'delay', before: 'process', ms: 3000, duration: 5000 }]
  s.workflow[2] = { action: 'wait', duration: 200 }
  const run = await experiment(s, 'corrected', {
    settings: { width: 1080, height: 680, screenshots: false },
  })
  const request = run.events.find((e) => e.label === 'POST /api/process')
  expect(request?.duration).toBeGreaterThan(0)
  expect(request?.detail).toMatch(/Incomplete at page close|ERR_ABORTED/)
  expect(request!.ms + request!.duration!).toBeLessThanOrEqual(run.duration)
})

test('an uncaught fixture exception is an operational error', async () => {
  const run = await experiment(editor(), 'corrected', {
    onPage: async (page) => {
      await page.addInitScript(() => {
        throw new Error('test fixture crashed')
      })
    },
  })
  expect(run.error?.kind).toBe('browser')
  expect(run.error?.message).toContain('test fixture crashed')
  expect(run.checks).toHaveLength(0)
})
