// Storage access may throw even when just reading the window property.
function preference(area: 'localStorage' | 'sessionStorage', key: string) {
  let memory: string | undefined
  return {
    read() {
      if (memory !== undefined) return memory
      try {
        return window[area].getItem(key)
      } catch {
        return null
      }
    },
    write(value: string) {
      memory = value
      try {
        window[area].setItem(key, value)
      } catch {
        // Keep the current tab usable when persistence is blocked.
      }
    },
  }
}
export const started = preference('localStorage', 'lens-started')
const sampleInfo = preference('sessionStorage', 'lens-sample')

export function rememberSample(value: unknown) {
  sampleInfo.write(JSON.stringify(value))
}
export function cachedSample() {
  try {
    const sample = JSON.parse(sampleInfo.read() ?? 'null')
    if (
      typeof sample?.directory === 'string' &&
      typeof sample.origin === 'string' &&
      (sample.extension === 'ts' || sample.extension === 'js')
    )
      return {
        directory: String(sample.directory),
        origin: String(sample.origin),
        extension: String(sample.extension),
      }
  } catch {
    // A damaged entry must leave manual registration available.
  }
  return null
}
