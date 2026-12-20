export const limits = {
  retentionDays: { min: 0, max: 3650 },
  timeout: { min: 500, max: 120000 },
  width: { min: 320, max: 2400 },
  height: { min: 320, max: 1600 },
} as const
