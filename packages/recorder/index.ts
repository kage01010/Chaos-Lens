import { performance } from 'node:perf_hooks'
import type { Run, TraceEvent } from '../shared/model.ts'
export function recorder(run: Run, notify?: (e: TraceEvent) => void) {
  const origin = performance.now()
  const now = () => Math.round(performance.now() - origin)
  function disableObserver() {
    if (!notify) return
    notify = undefined
    process.emitWarning('Chaos Lens disabled a failing progress observer')
  }
  function record(track: TraceEvent['track'], label: string, detail?: string) {
    const event: TraceEvent = { seq: run.events.length, ms: now(), track, label, detail }
    run.events.push(event)
    if (notify) {
      try {
        void Promise.resolve(notify({ ...event })).catch(disableObserver)
      } catch {
        disableObserver()
      }
    }
    return (information?: string) => {
      event.duration = now() - event.ms
      if (information) event.detail = information
    }
  }
  function transition(state: Run['state']) {
    run.state = state
    record('State', state)
  }
  return { record, now, transition }
}
export type Trace = ReturnType<typeof recorder>
