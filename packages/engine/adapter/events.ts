import { appendFileSync } from 'node:fs'
import type { TraceEvent } from '../../shared/model.ts'
import type { Profile, Outcome } from '../../shared/profiles.ts'

export type Settings = {
  engine: import('../../shared/compatibility.ts').Engine
  origin: string
  entry: string
  config: string
  spec: string
  endpoint: string
  root: string
  profile: Profile | null
  custom?: import('../../shared/custom.ts').Custom
  width: number
  height: number
  details: boolean
  timeout: number
  reports: string
  hooks: string
  output: string
}
export type Notice = {
  label: string
  track: TraceEvent['track']
  detail?: string
  at?: number
  duration?: number
  kind?:
    | 'ready'
    | 'begin'
    | 'passed'
    | 'failed'
    | 'restored'
    | 'started'
    | 'online'
    | 'error'
    | 'complete'
    | 'test'
    | 'navigation'
  status?: number
  issue?: Outcome
  key?: string
  browser?: string
}
export const settings: Settings = JSON.parse(process.env.CHAOS_LENS_JOB!)
export function emit(value: Notice) {
  appendFileSync(
    process.env.CHAOS_LENS_LOG!,
    JSON.stringify({ ...value, at: value.at ?? Date.now() }) + '\n',
  )
}
