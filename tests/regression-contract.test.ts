import { expect, test } from 'vitest'
import { matchesFailures, catalogFilter } from '../scripts/regression-contract.ts'

test('the release gate rejects unrelated, duplicate, incomplete and operational failures', () => {
  const mismatch = (label: string) => ({
    message: 'Error: ' + label + '\r\nExpected: correct\r\nReceived: wrong',
  })
  const editor = mismatch('text-preserved · editor'),
    status = mismatch('text · status')
  expect(matchesFailures('document-editor', [editor])).toBe(true)
  expect(matchesFailures('document-editor', [status])).toBe(false)
  expect(matchesFailures('document-editor', [editor, status])).toBe(false)
  expect(matchesFailures('document-editor', [{ message: 'Error: browser launch failed' }])).toBe(
    false,
  )
  expect(matchesFailures('tasks', [status])).toBe(false)
  expect(matchesFailures('tasks', [status, status])).toBe(false)
  expect(matchesFailures('tasks', [status, mismatch('text · result')])).toBe(true)
})

test('catalog verification selects the exact spec on POSIX and Windows', () => {
  const match = new RegExp(catalogFilter('interrupted-save'))
  expect(match.test('/app/regressions/interrupted-save.spec.ts')).toBe(true)
  expect(match.test(String.raw`C:\My project\regressions\interrupted-save.spec.ts`)).toBe(true)
  expect(match.test('/app/regressions/local-interrupted-save.spec.ts')).toBe(false)
  expect(match.test('/app/regressions/interrupted-saveXspec.ts')).toBe(false)
  expect(match.test('/app/regressions/local/interrupted-save.spec.ts')).toBe(false)
})
