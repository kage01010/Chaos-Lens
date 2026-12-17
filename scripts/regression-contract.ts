import { stripVTControlCharacters } from 'node:util'
import type { Scenario } from '../packages/scenarios/index.ts'

// Playwright treats CLI filters as regular expressions against absolute paths.
export function catalogFilter(id: string) {
  return String.raw`[\\/]regressions[\\/]${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\.spec\.ts$`
}

// These are the invariants each bundled disruption is designed to break.
// A different failure in the same workflow is a regression in the demonstration.
export const expectedMismatches = {
  'document-editor': ['text-preserved · editor'],
  search: ['text · results'],
  form: ['text-preserved · name'],
  tasks: ['text · status', 'text · result'],
  upload: ['text · progress', 'text · status'],
} satisfies Record<Scenario['fixture'], string[]>

export function matchesFailures(fixture: Scenario['fixture'], errors: { message?: string }[]) {
  const labels = expectedMismatches[fixture]
  const messages = errors.map((e) =>
    stripVTControlCharacters(e.message ?? '').replaceAll('\r\n', '\n'),
  )
  return (
    messages.length === labels.length &&
    labels.every((label) =>
      messages.some(
        (message) =>
          message.startsWith('Error: ' + label + '\n') &&
          message.includes('Expected:') &&
          message.includes('Received:'),
      ),
    )
  )
}
