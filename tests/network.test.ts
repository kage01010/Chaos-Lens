import { test, expect, vi } from 'vitest'
import { networkState } from '../packages/browser/controls.ts'
import { experiment } from '../packages/engine/index.ts'
import { preset } from '../packages/scenarios/index.ts'
import { outcome, recovery } from '../packages/shared/model.ts'

test('uses the tightest active limits and releases them independently', () => {
  const common = { duration: 100, at: 0 }
  expect(
    networkState([
      { type: 'offline', ...common },
      { type: 'download', bytesPerSecond: 4096, ...common },
      { type: 'download', bytesPerSecond: 2048, ...common },
      { type: 'upload', bytesPerSecond: 8192, ...common },
      { type: 'latency', ms: 250, ...common },
      { type: 'latency', ms: 30, ...common },
    ]),
  ).toEqual({
    offline: true,
    latency: 250,
    downloadThroughput: 2048,
    uploadThroughput: 8192,
  })
  expect(networkState([])).toEqual({
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  })
})
test('transport and renderer reconnect together under a remaining latency rule', async () => {
  const s = preset('interrupted-save')
  s.conditions.unshift({ type: 'latency', ms: 90, duration: 1250, before: 'save-button' })
  const run = await experiment(s, 'corrected')
  expect(outcome(run), JSON.stringify(run.error)).toBe('PASS')
  const failed = run.events.find((e) => e.detail?.includes('DISCONNECTED'))
  const online = run.events.find((e) => e.label === 'Online')
  const success = run.events.find((e) => e.detail === 'HTTP 200')
  expect(failed!.seq).toBeLessThan(online!.seq)
  expect(online!.seq).toBeLessThan(success!.seq)
  expect(recovery(run)).toBeGreaterThan(0)
  expect(success!.duration).toBeGreaterThanOrEqual(70)
})
test('missing CDP capabilities stop the run before entering a workflow', async () => {
  const run = await experiment(preset('slow-connection'), 'corrected', {
    onPage: async (page) => {
      const context = page.context()
      const session = await context.newCDPSession(page)
      vi.spyOn(context, 'newCDPSession').mockResolvedValue(session)
      vi.spyOn(session, 'send').mockRejectedValue(new Error('Protocol error: method not found'))
    },
  })
  expect(run.error?.kind).toBe('unsupported')
  expect(run.events.some((e) => e.label === 'click process')).toBe(false)
  expect(run.checks).toEqual([])
})
