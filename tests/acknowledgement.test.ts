import { test, vi, expect } from 'vitest'
import { EventEmitter } from 'node:events'
import type { Page } from 'playwright'
import { instrument } from '../packages/engine/adapter/hooks.ts'
import { emit } from '../packages/engine/adapter/events.ts'
vi.mock('../packages/engine/adapter/events.ts', () => ({
  emit: vi.fn(),
  settings: { details: true, engine: 'webkit', profile: null, origin: 'http://127.0.0.1:8181' },
}))
test('a no-content acknowledgement survives teardown before requestfinished, once', async () => {
  const context = Object.assign(new EventEmitter(), {
    route: vi.fn(),
    routeWebSocket: vi.fn(),
    browser: () => null,
  })
  const page = Object.assign(new EventEmitter(), {
    context: () => context,
    viewportSize: () => ({ width: 800, height: 600 }),
  })
  const dispose = await instrument(page as unknown as Page)
  function post(status: number) {
    const req = {
      method: () => 'POST',
      resourceType: () => 'fetch',
      isNavigationRequest: () => false,
      url: () => 'http://127.0.0.1:8181/notes',
    }
    page.emit('request', req)
    page.emit('response', { request: () => req, status: () => status })
    return req
  }
  const ack = post(204)
  post(200)
  await dispose()
  page.emit('requestfinished', ack)
  const writes = vi
    .mocked(emit)
    .mock.calls.map(([e]) => e)
    .filter((e) => e.track === 'API')
  expect(writes.map((e) => e.detail)).toEqual(['HTTP 204', 'Incomplete at test end'])
})
