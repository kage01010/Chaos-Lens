import { readFileSync } from 'node:fs'
import { parse, stringify } from 'yaml'
import { z } from 'zod'
export const modeSchema = z.enum(['buggy', 'corrected'])
export type Mode = z.infer<typeof modeSchema>
export const catalog = {
  'document-editor': ['editor', 'save-button'],
  search: ['query', 'results'],
  upload: ['start', 'progress'],
  form: ['name', 'next', 'step'],
  tasks: ['process', 'result'],
}
const fixtures = ['document-editor', 'search', 'upload', 'form', 'tasks'] as const
const target = z.string().regex(/^[a-z-]{1,32}$/)
const duration = z.int().min(1).max(60000)
const step = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('open') }),
  z.strictObject({ action: z.literal('click'), target }),
  z.strictObject({ action: z.literal('type'), target, value: z.string().max(256) }),
  z.strictObject({ action: z.literal('wait'), duration }),
])
const trigger = { at: z.int().min(0).max(60000).optional(), before: target.optional() }
const timed = { ...trigger, duration }
const rate = z.int().min(1024).max(100000000)
const condition = z.union([
  z.strictObject({
    ...timed,
    type: z.enum(['offline', 'background', 'unavailable', 'timeout', 'session-expired']),
  }),
  z.strictObject({
    ...timed,
    type: z.enum(['latency', 'delay', 'reorder']),
    ms: z.int().min(1).max(10000),
  }),
  z.strictObject({ ...timed, type: z.enum(['download', 'upload']), bytesPerSecond: rate }),
  z.strictObject({ ...timed, type: z.literal('cpu'), rate: z.number().min(1).max(20) }),
  z.strictObject({
    ...timed,
    type: z.literal('viewport'),
    width: z.int().min(300).max(2560),
    height: z.int().min(300).max(1600),
  }),
  z.strictObject({ ...trigger, type: z.enum(['reload', 'navigate']) }),
])
const within = duration.optional()
const check = z.union([
  z.strictObject({ type: z.literal('visible'), target, within }),
  z.strictObject({
    type: z.enum(['text', 'text-preserved']),
    target,
    expected: z.string().max(500),
    within,
  }),
])
export const schema = z
  .strictObject({
    name: z.string().trim().min(1).max(96),
    description: z.string().trim().min(1).max(500),
    fixture: z.enum(fixtures),
    seed: z.int().min(0).max(4294967295).default(42),
    timeout: z.int().min(500).max(120000).default(15000),
    tags: z.array(z.string().max(32)).max(10).default([]),
    workflow: z.array(step).min(1).max(80),
    conditions: z.array(condition).max(30).default([]),
    assertions: z.array(check).min(1).max(20),
  })
  .superRefine((s, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (s.workflow[0]?.action !== 'open' || s.workflow.slice(1).some((x) => x.action === 'open'))
      issue('Start with exactly one open action')
    const targets = [...catalog[s.fixture], 'status', 'recovery-indicator']
    const inputs = ['editor', 'name', 'query']
    for (const a of [...s.workflow, ...s.assertions]) {
      if (!('target' in a)) continue
      if (!targets.includes(a.target)) issue('Unknown target for ' + s.fixture + ': ' + a.target)
      if ('action' in a) {
        if (a.action === 'type' && !inputs.includes(a.target)) issue('Cannot type in ' + a.target)
        if (a.action === 'click' && !['save-button', 'next', 'process', 'start'].includes(a.target))
          issue('Expected a button, got ' + a.target)
      } else if (
        a.type !== 'visible' &&
        inputs.includes(a.target) !== (a.type === 'text-preserved')
      )
        issue('Use text-preserved for inputs, text for output')
    }
    for (const c of s.conditions) {
      if ((c.at === undefined) === (c.before === undefined))
        issue('Choose one trigger: at (ms) or before (target)')
      if (c.before && !s.workflow.some((a) => 'target' in a && a.target === c.before))
        issue('No matching action for ' + c.before)
      if (c.type === 'reorder' && s.fixture !== 'search') issue('reorder requires search')
      if (c.type === 'session-expired' && s.fixture !== 'form')
        issue('session-expired requires form')
    }
  })
export type Scenario = z.infer<typeof schema>
export type Condition = Scenario['conditions'][number]
export const presets = [
  'interrupted-save',
  'subway-ride',
  'elevator',
  'slow-connection',
  'budget-device',
  'sleeping-browser',
  'slow-backend',
  'session-timeout',
  'interrupted-upload',
  'stale-search-results',
]
export function parseScenario(yaml: string, defaultTimeout = 15000) {
  if (typeof yaml !== 'string' || Buffer.byteLength(yaml, 'utf8') > 65536)
    throw Error('Expected at most 64 KiB of UTF-8 YAML')
  const source: unknown = parse(yaml, { maxAliasCount: 0 })
  const parsed = schema.safeParse(
    source && typeof source === 'object' && !Array.isArray(source)
      ? { timeout: defaultTimeout, ...source }
      : source,
  )
  if (!parsed.success)
    throw Error(
      parsed.error.issues
        .map(
          (i) =>
            i.path.join('.') +
            ' ' +
            i.message +
            (i.path[0] === 'conditions' ? ' (check condition type, parameters and duration)' : ''),
        )
        .join('; '),
    )
  return parsed.data
}
export function preset(id: string, defaultTimeout = 15000) {
  if (!presets.includes(id)) throw Error('Unknown preset: ' + id)
  return parseScenario(
    readFileSync(new URL('../../examples/' + id + '.yaml', import.meta.url), 'utf8'),
    defaultTimeout,
  )
}

export { stringify }
