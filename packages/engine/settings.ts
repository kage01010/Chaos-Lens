import { limits } from '../shared/settings-limits.ts'
import { existsSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { modeSchema } from '../scenarios/index.ts'
export const settings = z.strictObject({
  directory: z.string().min(1).default('.chaos-lens'),
  retentionDays: z.int().min(limits.retentionDays.min).max(limits.retentionDays.max).default(30),
  mode: modeSchema.default('buggy'),
  timeout: z.int().min(limits.timeout.min).max(limits.timeout.max).default(15000),
  screenshots: z.boolean().default(true),
  width: z.int().min(limits.width.min).max(limits.width.max).default(1080),
  height: z.int().min(limits.height.min).max(limits.height.max).default(680),
  appearance: z.enum(['graphite', 'contrast', 'light', 'system']).default('graphite'),
})
export type Settings = z.infer<typeof settings>
export function config(file = 'chaos-lens.json') {
  return settings.parse(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {})
}
export function saveConfig(input: unknown, create = false, file = 'chaos-lens.json') {
  const parsed = settings.parse(input)
  const data = JSON.stringify(parsed, null, 2) + '\n'
  if (create) writeFileSync(file, data, { flag: 'wx', mode: 0o600 })
  else {
    const temporary = file + '.' + randomUUID() + '.tmp'
    try {
      writeFileSync(temporary, data, { flag: 'wx', mode: 0o600, flush: true })
      renameSync(temporary, file)
    } finally {
      rmSync(temporary, { force: true })
    }
  }
  return parsed
}
