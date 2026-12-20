import { create } from 'zustand'
import type { Run, Summary } from '../../../packages/shared/model.ts'
import type { Scenario, Mode } from '../../../packages/scenarios/index.ts'
import type { Settings } from '../../../packages/engine/settings.ts'
export type { Run, Summary, Scenario, Mode, Settings }
export { outcome, tracks, compare } from '../../../packages/shared/metrics.ts'
export type Preset = { id: string; scenario: Scenario; yaml: string }
type Info = { settings: Settings; location: string; presets: Preset[]; preview: string }
export async function api<T>(
  path: string,
  data?: unknown,
  method = data ? 'POST' : 'GET',
): Promise<T> {
  const res = await fetch('/api/' + path, {
    method,
    headers: { 'x-chaos-lens': 'local', ...(data ? { 'Content-Type': 'application/json' } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  })
  const result = await res.json()
  if (!res.ok) throw Error(result.message)
  return result
}
export function go(page: string) {
  location.hash = page
}
export type Launch = {
  repeat?: number
  mode?: Mode
  baseline?: boolean
  yaml?: string
  replay?: string
}
export type Snapshot = {
  runs: Summary[]
  progress: string
  clock: { batch: string; elapsed: number; timeout: number } | null
  unreadable: string[]
}
type State = Snapshot & {
  info?: Info
  busy: boolean
  ready: boolean
  connectionError: string
  connected: boolean
  poll: () => Promise<void>
  error: string
  pair: string[]
  reload: () => Promise<void>
  launch: (o: Launch) => Promise<void>
}
let snapshotVersion = 0
export const useLab = create<State>((set, get) => ({
  runs: [],
  clock: null,
  unreadable: [],
  progress: '',
  busy: false,
  ready: false,
  connectionError: '',
  connected: false,
  error: '',
  pair: [],
  async poll() {
    const version = ++snapshotVersion
    try {
      const snapshot = await api<Snapshot>('runs')
      if (version === snapshotVersion)
        set({
          ...snapshot,
          connected: true,
          ready: true,
          connectionError: '',
          pair: get().pair.filter((id) => snapshot.runs.some((r) => r.id === id)),
        })
    } catch (error) {
      if (version === snapshotVersion)
        set({ connected: false, connectionError: errorMessage(error) })
    }
  },
  async reload() {
    try {
      const info = await api<Info>('info')
      set({ info })
      await get().poll()
    } catch (e) {
      set({ connected: false, connectionError: errorMessage(e) })
    }
  },
  async launch(o) {
    if (get().busy || get().progress || !get().connected) return
    set({ busy: true, error: '' })
    try {
      const { id } = await api<{ id: string }>('run', o)
      await get().reload()
      go('run/' + id)
    } catch (e) {
      set({ error: errorMessage(e) })
    } finally {
      set({ busy: false })
    }
  },
}))
export function complain(e: unknown) {
  useLab.setState({ error: errorMessage(e) })
}
export const seconds = (ms: number) => (ms / 1000).toFixed(2) + 's'
export const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

export function errorMessage(value: unknown) {
  return value instanceof Error ? value.message : String(value)
}
