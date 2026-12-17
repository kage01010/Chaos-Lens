import { z } from 'zod'
import { profiles, condition, type Profile } from './profiles.ts'
import type { Condition } from '../scenarios/index.ts'
export const fields = {
  latency: { label: 'Latency (ms)', min: 1, max: 5000, initial: 350 },
  offline: { label: 'Outage (ms)', min: 100, max: 30000, initial: 1500 },
  download: { label: 'Download (KiB/s)', min: 1, max: 102400, initial: 128 },
  upload: { label: 'Upload (KiB/s)', min: 1, max: 102400, initial: 64 },
  cpu: { label: 'CPU slowdown (×)', min: 2, max: 20, initial: 4 },
  viewport: { label: 'Width (px)', min: 320, max: 2560, initial: 390 },
} as const
export const customSchema = z
  .strictObject({
    format: z.literal(1),
    id: z
      .string()
      .regex(/^[a-z][a-z0-9-]{0,47}$/)
      .refine((x) => !Object.hasOwn(profiles, x)),
    name: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[\p{L}\p{N} _().-]+$/u),
    description: z.string().trim().max(180).default(''),
    type: z.enum(Object.keys(fields) as Profile[]),
    value: z.int(),
    height: z.int().min(320).max(1600).optional(),
  })
  .refine((c) => {
    const f = fields[c.type]
    return (
      c.value >= f.min && c.value <= f.max && (c.type === 'viewport') === (c.height !== undefined)
    )
  }, 'Check the profile range and viewport height')
export type Custom = z.infer<typeof customSchema>
export interface Entry {
  definition: Custom
  archived: boolean
}
export function preview(c: Custom) {
  const unit = fields[c.type].label
  return c.type === 'viewport' ? c.value + ' × ' + c.height + ' CSS px' : unit + ' · ' + c.value
}
export function buildCondition(id: Profile, c?: Custom): Condition {
  const base = condition(id)
  if (!c) return base
  if (id !== c.type) throw Error('Profile type changed. Review the profile.')
  switch (base.type) {
    case 'latency':
      return { ...base, ms: c.value }
    case 'upload':
    case 'download':
      return { ...base, bytesPerSecond: c.value * 1024 }
    case 'cpu':
      return { ...base, rate: c.value }
    case 'offline':
      return { ...base, duration: c.value }
    case 'viewport':
      return { ...base, width: c.value, height: c.height! }
    default:
      throw Error('Unsupported profile type.')
  }
}
export function builtin(type: Profile): Custom {
  return {
    format: 1,
    id: type + '-copy',
    name: profiles[type].name + ' copy',
    description: '',
    type,
    value: fields[type].initial,
    ...(type === 'viewport' ? { height: 844 } : {}),
  }
}
