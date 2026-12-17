export const verifiedVersions = ['1.64.1', '1.65.2', '1.66.0'] as const
export function compatibleVersion(version: string) {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version)
  if (!match || !verifiedVersions.some((v) => v === version))
    throw Error(
      'Playwright version mismatch. Use @playwright/test ' +
        verifiedVersions.join(', ') +
        ' in a reviewed workspace and install its matching browsers.',
    )
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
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
