import { test, expect } from 'vitest'
import { report, regression } from '../packages/reporter/index.ts'
import { preset } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'
test('portable reports escape content and generator embeds expected values', async () => {
  const s = preset('interrupted-save')
  s.description = '<script>fake()</script>'
  const run = await experiment(s, 'buggy')
  expect(report(run, 'html')).not.toContain('<script>')
  expect(report(run, 'md')).toContain('data:image/png')
  expect(JSON.parse(report(run, 'json')).checks[0].pass).toBe(false)
  expect(regression(run)).toContain('toBe("My important document")')
  const metadata = { ...run.environment, browser: 'Chromium\r\nsecond line\u2028third line' }
  expect(regression({ ...run, environment: metadata }).split('\n')[0]).toContain(
    'second line third line',
  )
  expect(() => regression({ ...run, state: 'FAILED' })).toThrow()
})
