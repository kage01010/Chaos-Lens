import type { TraceEvent } from '../../../packages/shared/model.ts'

export interface Group {
  start: number
  end: number
  events: TraceEvent[]
}

// Measurements stay in milliseconds. Only the display geometry is in pixels.
// Stagger overlapping spans and cluster close points on the same line.
export function pack(events: TraceEvent[], pixelsPerMs: number) {
  const rows: Group[][] = [[]]
  for (const event of events) {
    const start = event.ms * pixelsPerMs
    const width = (event.duration ?? 0) * pixelsPerMs
    let placed = false
    for (const row of rows) {
      const last = row.at(-1)
      if (last && last.end - last.start < 19 && width < 19 && start - last.start < 21) {
        last.events.push(event)
        placed = true
        break
      }
      if (last && start < last.end - 0.01) continue
      row.push({ start, end: start + width, events: [event] })
      placed = true
      break
    }
    if (!placed) rows.push([{ start, end: start + width, events: [event] }])
  }
  return rows
}

export function viewportLeft(cursor: number, max: number, zoom: number, width: number) {
  return Math.min(width * (zoom - 1), Math.max(0, ((cursor / max) * zoom - 0.5) * width))
}
