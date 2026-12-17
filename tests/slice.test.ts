import { readFileSync } from 'node:fs'
import { format, resolveConfig } from 'prettier'
import { expectedMismatches } from '../scripts/regression-contract.ts'
import { regression } from '../packages/reporter/index.ts'
import { test, expect } from 'vitest'
import { preset, presets } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'
import { outcome } from '../packages/shared/model.ts'
for (const id of presets) {
  test(id + ' · buggy control', async () => {
    const run = await experiment(preset(id), 'buggy', { baseline: true })
    expect(outcome(run), JSON.stringify([run.error, run.checks])).toBe('PASS')
    expect(
      run.events.some((e) => e.track === 'Network' || e.track === 'Latency' || e.track === 'CPU'),
    ).toBe(false)
  })
  test.each(['buggy', 'corrected'] as const)(
    id + ' · %s',
    async (mode) => {
      const run = await experiment(preset(id), mode)
      expect(
        outcome(run),
        JSON.stringify([run.error, run.checks, run.events.map((e) => e.label)]),
      ).toBe(mode === 'corrected' ? 'PASS' : 'FAIL')
      expect(run.events.every((e, i) => e.seq === i && e.ms >= (run.events[i - 1]?.ms ?? 0))).toBe(
        true,
      )
      expect(run.events.some((e) => e.track === 'API')).toBe(true)
      if (mode === 'buggy') {
        const failures = run.checks.filter((c) => !c.pass).map((c) => c.type + ' · ' + c.target)
        expect(failures).toEqual(expectedMismatches[run.scenario.fixture])
        const filepath = 'regressions/' + id + '.spec.ts'
        // Run UUID and browser version describe the original capture.
        const body = (code: string) => code.replaceAll('\r', '').split('\n').slice(1).join('\n')
        const generated = await format(regression(run), {
          ...(await resolveConfig(filepath)),
          filepath,
        })
        expect(body(readFileSync(filepath, 'utf8'))).toEqual(body(generated))
      }
      if (id === 'interrupted-save') {
        expect(run.events.some((e) => e.detail?.includes('DISCONNECTED'))).toBe(true)
        expect(run.checks[1].pass).toBe(true)
      }
    },
    25000,
  )
}
