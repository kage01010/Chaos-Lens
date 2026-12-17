import { z } from 'zod'
import { schema, modeSchema } from '../scenarios/index.ts'
import { tracks } from './metrics.ts'
export * from './metrics.ts'
export const eventSchema = z.object({
  seq: z.int().nonnegative(),
  ms: z.number().nonnegative(),
  track: z.enum(tracks),
  label: z.string(),
  detail: z.string().optional(),
  duration: z.number().nonnegative().optional(),
})
export type TraceEvent = z.infer<typeof eventSchema>
export const runSchema = z.object({
  id: z.uuid(),
  scenario: schema,
  mode: modeSchema,
  baseline: z.boolean(),
  started: z.iso.datetime(),
  ended: z.iso.datetime(),
  duration: z.number().nonnegative(),
  state: z.enum(['CREATED', 'PREPARING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED']),
  environment: z.object({
    node: z.string(),
    platform: z.string(),
    browser: z.string(),
    width: z.int().positive(),
    height: z.int().positive(),
  }),
  events: z.array(eventSchema).min(1),
  checks: z.array(
    z.object({
      type: z.string(),
      target: z.string(),
      expected: z.string(),
      actual: z.string(),
      within: z.int().positive().optional(),
      pass: z.boolean(),
    }),
  ),
  screenshot: z.string().optional(),
  error: z
    .object({
      kind: z.enum(['configuration', 'browser', 'unsupported', 'timeout', 'storage']),
      message: z.string(),
    })
    .optional(),
})
export type Run = z.infer<typeof runSchema>
export type Summary = Omit<Run, 'events' | 'screenshot'>
export function summary(run: Run): Summary {
  const { events, screenshot, ...rest } = run
  void events
  void screenshot
  return rest
}
