export const verifiedVersions = ['1.64.1', '1.65.2', '1.66.0'] as const
export class RunnerMismatch extends Error {}
export function runnerWarning(version: unknown) {
  if (verifiedVersions.some((v) => v === version)) return
  const found =
    typeof version === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)
      ? version
      : version == null
        ? 'no installation'
        : 'an invalid or unverified version'
  return (
    'Playwright version mismatch. Found ' +
    found +
    '. Accepted: ' +
    verifiedVersions.join(', ') +
    '. In the reviewed project run npm i -D @playwright/test@1.66.0 and install its matching browsers.'
  )
}
export function compatibleVersion(version: string) {
  const warning = runnerWarning(version)
  if (warning) throw new RunnerMismatch(warning)
  const [major, minor, patch] = version.split('.').map(Number)
  return {
    major,
    minor,
    patch,
    local: version === '1.66.0',
  }
}

export const engines = ['chromium', 'firefox', 'webkit'] as const
export type Engine = (typeof engines)[number]
export const browserNames = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit' }
export const browserHints = {
  chromium: 'all profiles',
  firefox: 'experimental · verify a baseline first · viewport and offline only',
  webkit: 'viewport and offline only',
}
export const browserHelp = engines.map((name) => name + ' (' + browserHints[name] + ')').join(', ')
export function capabilities(engine: Engine) {
  const cdp = engine === 'chromium'
  return {
    baseline: true,
    viewport: true,
    offline: true,
    cpu: cdp,
    latency: cdp,
    download: cdp,
    upload: cdp,
    timeline: true,
    report: true,
    screenshot: false,
  }
}
