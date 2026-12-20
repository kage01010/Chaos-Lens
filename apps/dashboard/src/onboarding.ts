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
export const sampleInfo = preference('sessionStorage', 'lens-sample')
