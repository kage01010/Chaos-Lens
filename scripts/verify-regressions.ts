import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { basename } from 'node:path'
import { catalogFilter, matchesFailures } from './regression-contract.ts'
import type { JSONReport } from '@playwright/test/reporter'
import { preset, presets } from '../packages/scenarios/index.ts'

const cli = fileURLToPath(import.meta.resolve('@playwright/test/cli'))
const files = presets.map(catalogFilter)

// A red Playwright process alone cannot distinguish an infrastructure error
// from the expected defect. Verify every mismatched assertion by its label.
for (const mode of ['buggy', 'corrected'] as const) {
  const child = spawnSync(process.execPath, [cli, 'test', '--reporter=json', ...files], {
    env: { ...process.env, CHAOS_MODE: mode },
    encoding: 'utf8',
    timeout: 360000,
    maxBuffer: 16 * 1024 * 1024,
  })
  if (child.error) throw child.error
  if (!child.stdout.trim()) throw Error(child.stderr || 'No Playwright results')
  const result: JSONReport = JSON.parse(child.stdout)
  if (result.errors.length) throw Error(JSON.stringify(result.errors))
  for (const id of presets) {
    const runs = result.suites
      .filter((s) => basename(s.file) === id + '.spec.ts')
      .flatMap((s) => s.specs)
      .flatMap((s) => s.tests)
      .flatMap((t) => t.results)
    if (runs.length !== 1) throw Error(id + ' expected exactly one test result, got ' + runs.length)
    const run = runs[0]
    const messages = run.errors.map((e) => e.message ?? '')
    const expectedFailure =
      run.status === 'failed' && matchesFailures(preset(id).fixture, run.errors)
    const passed = run.status === 'passed' && messages.length === 0
    if (mode === 'buggy' ? !expectedFailure : !passed)
      throw Error(id + ' · ' + mode + ' · unexpected ' + run.status + '\n' + messages.join('\n'))
    console.log(
      id +
        ' · ' +
        mode +
        ' · ' +
        (passed ? 'passed' : 'detected mismatch') +
        ' · ' +
        run.duration +
        ' ms',
    )
  }
  if (child.status !== (mode === 'buggy' ? 1 : 0))
    throw Error('Unexpected Playwright exit ' + child.status + ' ' + child.stderr)
}
