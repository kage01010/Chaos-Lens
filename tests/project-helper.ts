import type { ProjectInput } from '../packages/shared/projects.ts'
import { resolve } from 'node:path'
export function notes(origin = 'http://127.0.0.1:4399'): ProjectInput {
  return {
    id: 'notes',
    name: 'Field Notes',
    environment: 'LOCAL',
    trusted: true,
    directory: resolve('samples/field-notes'),
    origin,
    config: 'playwright.config.ts',
    suites: [{ id: 'save', file: 'tests/save.spec.ts' }],
    selected: 'save',
  }
}
