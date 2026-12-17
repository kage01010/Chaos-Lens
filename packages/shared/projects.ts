import { customSchema } from './custom.ts'
import { z } from 'zod'
import { eventSchema } from './model.ts'
import { outcomes, profiles } from './profiles.ts'

const slug = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,47}$/, 'Use a lowercase ID with letters, digits and hyphens')
const label = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[\p{L}\p{N} _().-]+$/u, 'Use a public display name without secrets')
const path = z
  .string()
  .trim()
  .min(1)
  .max(1024)
  .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32), 'Invalid path')
const suite = z.strictObject({
  id: slug,
  file: path.regex(/\.(spec|test)\.[cm]?[jt]s$/, 'Select an existing .spec or .test file'),
})
const timeout = z.int().min(3000).max(300000)
const browser = z.union([
  z.strictObject({
    name: z.literal('chromium').default('chromium'),
    width: z.int().min(320).max(2560).default(1280),
    height: z.int().min(320).max(1600).default(800),
  }),
  z.strictObject({
    name: z.enum(['firefox', 'webkit']),
    width: z.int().min(320).max(2560),
    height: z.int().min(320).max(1600),
  }),
])
const environment = z.enum(['LOCAL', 'STAGING'])
const profile = z.enum(Object.keys(profiles) as (keyof typeof profiles)[])
const date = z.iso.datetime()
export const projectInput = z.strictObject({
  id: slug,
  name: label,
  description: z.string().trim().max(200).default(''),
  directory: path,
  environment,
  origin: z.string().trim().max(512),
  config: path.regex(
    /(^|[\\/])playwright[\w.-]*\.config\.[cm]?[tj]s$|(^|[\\/])playwright\.config\.[cm]?[tj]s$/,
    'Select a Playwright config file',
  ),
  suites: z.array(suite).min(1).max(32),
  selected: slug,
  browser: browser.prefault({}),
  timeout: timeout.default(45000),
  retentionDays: z.int().min(0).max(3650).default(30),
  version: label.optional(),
  commit: z
    .string()
    .regex(/^[0-9a-f]{7,64}$/i)
    .optional(),
  release: label.optional(),
  details: z.boolean().default(true),
  trusted: z.literal(true),
  authorized: z.boolean().default(false),
})
export const projectSchema = projectInput.extend({
  created: date,
  modified: date,
  lastRun: date.nullable(),
  revision: z.uuid(),
  archived: z.boolean(),
})
export type Project = z.infer<typeof projectSchema>
export type ProjectInput = z.input<typeof projectInput>
export const executionSchema = z.strictObject({
  project: slug,
  suite: slug.optional(),
  mode: z.enum(['baseline', 'disrupted', 'compare']).default('compare'),
  profile: profile.default('latency'),
  custom: slug.optional(),
  reviewedProfile: customSchema.optional(),
  timeout: timeout.optional(),
  details: z.boolean().optional(),
  authorized: z.boolean().default(false),
  revision: z.uuid().optional(),
})
export type Execution = z.infer<typeof executionSchema>
export const recordSchema = z.strictObject({
  id: z.uuid(),
  batch: z.uuid(),
  project: slug,
  name: label,
  environment,
  suite: slug,
  revision: z.uuid(),
  fingerprint: z.string(),
  version: label.optional(),
  commit: z
    .string()
    .regex(/^[0-9a-f]{7,64}$/i)
    .optional(),
  release: label.optional(),
  mode: z.enum(['baseline', 'disrupted']),
  profile: profile.nullable(),
  custom: customSchema.optional(),
  timeout,
  details: z.boolean(),
  viewport: browser,
  started: date,
  ended: date,
  duration: z.int().nonnegative(),
  platform: z.string(),
  browser: z.string(),
  playwright: z.string(),
  state: z.enum(['COMPLETED', 'FAILED', 'CANCELLED']),
  outcome: z.enum(outcomes),
  message: z.string(),
  events: z.array(eventSchema.strict()).min(1),
  checks: z.array(
    z.strictObject({ key: z.string(), pass: z.boolean(), ms: z.int().nonnegative() }),
  ),
  tests: z.int().nonnegative(),
  ready: z.boolean(),
  errors: z.int().nonnegative(),
  recoveryMs: z.int().nonnegative().optional(),
  restored: z.boolean(),
  reconnected: z.boolean(),
})
export type ProjectRun = z.infer<typeof recordSchema>
export const summarySchema = recordSchema.omit({ events: true, checks: true })
export type ProjectSummary = Omit<ProjectRun, 'events' | 'checks'>
export function observedRecovery(run: ProjectRun) {
  // Never pair a reconnect with a write in a different test context.
  const online =
    run.tests === 1 && run.events.find((e) => e.track === 'Recovery' && e.label === 'Online')
  if (online) {
    const writes = run.events.filter(
      (e) =>
        e.track === 'API' &&
        e.ms >= online.ms &&
        /^(POST|PUT|PATCH) /.test(e.label) &&
        /^HTTP 2\d\d$/.test(e.detail ?? ''),
    )
    if (writes.length)
      return Math.min(...writes.map((write) => write.ms + (write.duration ?? 0) - online.ms))
  }
}

export function compact(r: ProjectRun): ProjectSummary {
  const { events, checks, ...snapshot } = r
  void events
  void checks
  return snapshot
}
export interface Availability {
  checks?: import('./diagnostics.ts').Diagnostic[]
  status: 'READY' | 'UNAVAILABLE' | 'INVALID' | 'UNCHECKED'
  message: string
}
export interface ProjectList {
  unreadableProjects?: number
  projects: Project[]
  active: string | null
  runs: ProjectSummary[]
  unreadable: string[]
}
