import { test, expect } from 'vitest'
import { nodeProblem } from '../packages/shared/runtime.ts'
import release from '../package.json' with { type: 'json' }

test.each(['20.19.0', '22.12.0', '22.23.5', '24.13.99', '24.14.0-rc.1', 'invalid'])(
  'rejects %s before parsing the command',
  (v) => {
    expect(nodeProblem(v)).toBe(
      'Chaos Lens needs Node ' + release.engines.node + ' (found v' + v + ').',
    )
  },
)
test.each(['24.14.0', '24.24.0', '25.0.0'])('accepts %s under engines.node', (v) =>
  expect(nodeProblem(v)).toBeUndefined(),
)
