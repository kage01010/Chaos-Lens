import type { Condition } from '../scenarios/index.ts'

export const environments = ['PLAYGROUND', 'LOCAL', 'STAGING'] as const
export type Environment = (typeof environments)[number]
export const profiles = {
  latency: {
    name: 'Network latency',
    detail: 'Add 350 ms of browser network latency.',
    track: 'Latency',
  },
  offline: {
    name: 'Temporary outage',
    detail: 'Go offline for 1.5 s after the first page loads.',
    track: 'Network',
  },
  download: { name: 'Slow download', detail: 'Limit downloads to 128 KiB/s.', track: 'Network' },
  upload: { name: 'Slow upload', detail: 'Limit uploads to 64 KiB/s.', track: 'Network' },
  cpu: { name: 'CPU slowdown', detail: 'Apply a 4× CPU slowdown to the page.', track: 'CPU' },
  viewport: { name: 'Narrow viewport', detail: 'Resize to 390 × 844 CSS pixels.', track: 'State' },
} as const
export type Profile = keyof typeof profiles
// The workflow scheduler uses timed conditions. Project hooks own their lifetime instead.
export function condition(id: Profile): Condition {
  const fields = { at: 0, duration: 1500 }
  switch (id) {
    case 'latency':
      return { ...fields, type: id, ms: 350 }
    case 'offline':
      return { ...fields, type: id }
    case 'download':
      return { ...fields, type: id, bytesPerSecond: 131072 }
    case 'upload':
      return { ...fields, type: id, bytesPerSecond: 65536 }
    case 'cpu':
      return { ...fields, type: id, rate: 4 }
    case 'viewport':
      return { ...fields, type: id, width: 390, height: 844 }
  }
}
export const outcomes = [
  'PASSED',
  'ASSERTION_FAILED',
  'BASELINE_FAILED',
  'CONFIGURATION_ERROR',
  'ENVIRONMENT_UNAVAILABLE',
  'BROWSER_ERROR',
  'UNSUPPORTED',
  'TIMEOUT',
  'CANCELLED',
  'INCONCLUSIVE',
] as const
export type Outcome = (typeof outcomes)[number]
export const labels: Record<Outcome, string> = {
  PASSED: 'Passed',
  ASSERTION_FAILED: 'Assertion failed',
  BASELINE_FAILED: 'Baseline failed',
  CONFIGURATION_ERROR: 'Configuration error',
  ENVIRONMENT_UNAVAILABLE: 'Unavailable',
  BROWSER_ERROR: 'Browser error',
  UNSUPPORTED: 'Unsupported',
  TIMEOUT: 'Timeout',
  CANCELLED: 'Cancelled',
  INCONCLUSIVE: 'Inconclusive',
}
