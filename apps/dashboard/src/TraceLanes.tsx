import {
  useRef,
  useState,
  useLayoutEffect,
  useMemo,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import { scaleLinear } from 'd3-scale'
import {
  WifiOff,
  Timer,
  Cpu,
  MousePointer2,
  ArrowLeftRight,
  Layers,
  Terminal,
  ListChecks,
  CircleX,
  RefreshCw,
  Clock3,
} from 'lucide-react'
import type { TraceEvent } from '../../../packages/shared/model.ts'
export interface TraceRun {
  id: string
  duration: number
  events: TraceEvent[]
  mode: string
  scenario: { name: string }
}
import { pack, viewportLeft, type Group } from './traceLayout.ts'

export type Track = TraceEvent['track']
export type Point = { run: TraceRun; event: TraceEvent }
export const lanes = {
  Network: { title: 'Network', Icon: WifiOff, tint: 'var(--track-Network, #ffbb65)' },
  Latency: { title: 'Latency', Icon: Timer, tint: 'var(--track-Latency, #e9d17b)' },
  CPU: { title: 'CPU throttle', Icon: Cpu, tint: 'var(--track-CPU, #ff9776)' },
  Interaction: {
    title: 'Interactions',
    Icon: MousePointer2,
    tint: 'var(--track-Interaction, #b49aff)',
  },
  API: { title: 'API requests', Icon: ArrowLeftRight, tint: 'var(--track-API, #76bfff)' },
  State: { title: 'App state', Icon: Layers, tint: 'var(--track-State, #64d9d4)' },
  Console: { title: 'Console', Icon: Terminal, tint: 'var(--track-Console, #afb9d1)' },
  Assertion: { title: 'Assertions', Icon: ListChecks, tint: 'var(--track-Assertion, #d5a0ff)' },
  Failure: { title: 'Failures', Icon: CircleX, tint: 'var(--track-Failure, #ff8095)' },
  Recovery: { title: 'Recovery', Icon: RefreshCw, tint: 'var(--track-Recovery, #61dfaf)' },
} satisfies Record<Track, { title: string; Icon: typeof WifiOff; tint: string }>

export const tint = (track: Track) => ({ '--tint': lanes[track].tint }) as CSSProperties
type Popup = { x: number; y: number; event: TraceEvent; count: number }
interface Props {
  run: TraceRun
  visible: Track[]
  cursor: number
  max: number
  zoom: number
  selected?: TraceEvent
  choose: (p: Point) => void
  offset: number
  scroll: (offset: number) => void
  follow: boolean
  peer?: TraceRun
  seek: (ms: number, left: number) => void
}

function caption(e: TraceEvent, count: number) {
  if (count > 1 && e.track === 'Assertion') return 'checks'
  if (e.track === 'Console' && e.detail) return e.detail.replace(/^(state|recovery):/, '')
  if (e.track === 'API' && e.detail?.startsWith('HTTP ')) return e.label + ' · ' + e.detail.slice(5)
  return e.label
}

function Mark({
  group,
  previous,
  next,
  selected,
  select,
  hover,
  limit,
}: {
  group: Group
  previous?: Group
  next?: Group
  limit: number
  selected?: TraceEvent
  select: (e: TraceEvent) => void
  hover: (p?: Popup) => void
}) {
  const { events, start, end } = group
  const index = selected ? events.indexOf(selected) : -1
  const event = events[Math.max(index, 0)]
  const span = end - start
  const many = events.length > 1
  const bar = span >= 19
  const requestError = event.track === 'API' && /^(net::|HTTP [45])/.test(event.detail ?? '')
  const label = caption(event, events.length)
  const duration = event.duration !== undefined && !many ? event.duration + ' ms' : ''
  const length = label.length * 7.25 + 6
  const external = !bar || span < length + 8
  const right = (next?.start ?? limit) - (bar ? end : start)
  const left = start - (previous?.end ?? 0)
  // Each caption owns at most its half of a shared gap.
  const roomRight = (next ? right / 2 : right) - (bar ? 6 : 16)
  const roomLeft = (previous ? left / 2 : left) - (bar ? 6 : 16)
  const before = roomRight < length && roomLeft > roomRight
  const room = before ? roomLeft : roomRight
  const reveal = (node: HTMLElement) => {
    const rect = node.getBoundingClientRect()
    hover({ x: rect.x + Math.min(rect.width / 2, 120), y: rect.y, event, count: events.length })
  }
  return (
    <button
      type="button"
      className={[
        'mark',
        bar ? 'bar' : 'point',
        many ? 'cluster' : '',
        index >= 0 ? 'selected' : '',
        requestError ? 'rejected' : '',
      ].join(' ')}
      style={{ left: start, width: bar ? span : undefined }}
      tabIndex={index >= 0 ? 0 : -1}
      aria-pressed={index >= 0}
      aria-label={
        event.label +
        ' at ' +
        event.ms +
        ' milliseconds' +
        (duration ? ', duration ' + duration : '') +
        (many ? ', ' + events.length + ' grouped events. Activate to cycle.' : '')
      }
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') reveal(e.currentTarget)
      }}
      onPointerLeave={() => hover()}
      onBlur={() => hover()}
      onFocus={(e) => {
        if (e.currentTarget.matches(':focus-visible')) reveal(e.currentTarget)
      }}
      onClick={() => {
        hover()
        select(events[(index + 1) % events.length])
      }}
    >
      {bar ? (
        <span className="span-fill" aria-hidden="true">
          {!external && (
            <>
              {label}
              {duration && span > label.length * 7 + 92 && <em>{duration}</em>}
            </>
          )}
        </span>
      ) : (
        <span aria-hidden="true" className="pin">
          {many ? events.length : requestError ? '!' : ''}
        </span>
      )}
      {external && room >= length && (
        <span
          aria-hidden="true"
          className={'mark-caption ' + (before ? 'leading' : '')}
          style={{ maxWidth: room }}
        >
          {label}
          {duration && room > length + duration.length * 7 + 15 && <em>{duration}</em>}
        </span>
      )}
    </button>
  )
}

export function TraceLanes({
  run,
  visible,
  cursor,
  max,
  zoom,
  selected,
  choose,
  scroll,
  offset,
  follow,
  peer,
  seek,
}: Props) {
  const pane = useRef<HTMLDivElement>(null)
  const [width, measure] = useState(0)
  const [popup, hover] = useState<Popup>()
  const [guide, preview] = useState<number>()
  const axisRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = pane.current!
    const observe = new ResizeObserver(() => measure(el.clientWidth))
    observe.observe(el)
    measure(el.clientWidth)
    return () => observe.disconnect()
  }, [])
  const pad = 20,
    grid = Math.max(1, width * zoom - pad * 2)
  const scale = useMemo(() => scaleLinear().domain([0, max]).range([0, grid]), [max, grid])
  const axis = scale.ticks(Math.max(2, Math.floor(grid / 90)))
  const x = scale(cursor)
  const rows = useMemo(
    () =>
      visible.map((track) => {
        const events = run.events.filter((e) => e.track === track)
        const lines = pack(events, grid / max)
        if (peer) {
          const height = pack(
            peer.events.filter((e) => e.track === track),
            grid / max,
          ).length
          while (lines.length < height) lines.push([])
        }
        return { track, events, lines }
      }),
    [visible, run, grid, max, peer],
  )
  useLayoutEffect(() => {
    const el = pane.current!
    const target = follow ? viewportLeft(cursor, max, zoom, width) : offset * width
    if (Math.abs(el.scrollLeft - target) > 1) el.scrollLeft = target
  }, [offset, follow, cursor, max, zoom, width])
  const titleX = Math.min(grid - 21, Math.max(21, x))
  const pointTime = (e: { clientX: number }) =>
    Math.max(
      0,
      Math.min(
        max,
        Math.round(scale.invert(e.clientX - axisRef.current!.getBoundingClientRect().left)),
      ),
    )
  const moveHead = (e: PointerEvent) => {
    if (!width) return
    seek(pointTime(e), pane.current!.scrollLeft / width)
  }
  return (
    <div
      className="lanes"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          hover(undefined)
          preview(undefined)
        }
      }}
    >
      <div className="track-key">
        <div className="axis-name">
          <Clock3 />
          Time <span>ms</span>
        </div>
        {rows.map(({ track, events, lines }) => {
          const { Icon, title } = lanes[track]
          return (
            <div
              key={track}
              className={'track-name ' + (selected?.track === track ? 'chosen' : '')}
              style={{ ...tint(track), height: 'calc(var(--row) * ' + lines.length + ')' }}
            >
              <Icon />
              <span>{title}</span>
              <code>{events.length}</code>
            </div>
          )
        })}
      </div>
      <div
        className="trace-window"
        ref={pane}
        onScroll={(e) => {
          hover(undefined)
          preview(undefined)
          if (
            width &&
            Math.abs(
              e.currentTarget.scrollLeft -
                (follow ? viewportLeft(cursor, max, zoom, width) : offset * width),
            ) > 1
          )
            scroll(e.currentTarget.scrollLeft / width)
        }}
      >
        <div className="reel" style={{ width: zoom * 100 + '%', paddingInline: pad }}>
          <div
            className="axis"
            ref={axisRef}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              preview(undefined)
              moveHead(e)
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) moveHead(e)
              else if (e.pointerType === 'mouse') preview(pointTime(e))
            }}
            onPointerLeave={() => preview(undefined)}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                e.currentTarget.releasePointerCapture(e.pointerId)
            }}
          >
            {axis.map((t) => (
              <span key={t} style={{ left: scale(t) }}>
                {Math.abs(scale(t) - titleX) > 57 ? t : ''}
              </span>
            ))}
            <strong style={{ left: titleX }}>{cursor} ms</strong>
          </div>
          <div
            className="trace-grid"
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse')
                preview((e.target as HTMLElement).closest('.mark') ? undefined : pointTime(e))
            }}
            onPointerLeave={() => preview(undefined)}
            onClick={(e) => {
              if (!(e.target as HTMLElement).closest('.mark') && width)
                seek(pointTime(e), pane.current!.scrollLeft / width)
            }}
          >
            {axis.map((t) => (
              <i key={t} style={{ left: scale(t) }} />
            ))}
            {run.events
              .filter((e) => e.track === 'Network' && e.label === 'offline' && e.duration)
              .map((e) => (
                <div
                  key={e.seq}
                  className="outage"
                  style={{ left: scale(e.ms), width: scale(e.duration!) }}
                />
              ))}
            {run.duration < max && (
              <div className="after-trace" style={{ left: scale(run.duration) }} />
            )}
            {rows.map(({ track, lines }) => (
              <div
                key={track}
                data-track={track}
                className={'lane ' + (selected?.track === track ? 'chosen' : '')}
                style={tint(track)}
              >
                {lines.map((line, i) => (
                  <div className="rail" key={i}>
                    {!line.length && i === 0 && <span className="no-track">No events</span>}
                    {line.map((group, j) => (
                      <Mark
                        key={group.events[0].seq}
                        group={group}
                        selected={selected}
                        previous={line[j - 1]}
                        next={line[j + 1]}
                        limit={grid}
                        select={(event) => choose({ run, event })}
                        hover={hover}
                      />
                    ))}
                  </div>
                ))}
              </div>
            ))}
            <div className="needle" style={{ left: x }} />
            {guide !== undefined && guide !== cursor && !popup && (
              <div className="time-guide" style={{ left: scale(guide) }}>
                <code
                  className={
                    scale(guide) - (pane.current?.scrollLeft ?? 0) > width / 2 ? 'flip' : ''
                  }
                >
                  {guide} ms · Δ {guide > cursor ? '+' : ''}
                  {guide - cursor} ms
                </code>
              </div>
            )}
          </div>
        </div>
      </div>
      {popup && (
        <div
          role="tooltip"
          className="trace-tip"
          style={{
            ...tint(popup.event.track),
            left: Math.min(innerWidth - 296, Math.max(8, popup.x - 140)),
            top: popup.y < 140 ? popup.y + 34 : popup.y - 6,
            transform: popup.y < 140 ? '' : 'translateY(-100%)',
          }}
        >
          <div className="spread">
            <strong>{popup.event.track}</strong>
            <code>{popup.event.ms} ms</code>
          </div>
          <b>{popup.event.label}</b>
          {popup.event.ms !== cursor && (
            <small>
              Δ {popup.event.ms > cursor ? '+' : ''}
              {popup.event.ms - cursor} ms from playhead
            </small>
          )}
          {popup.event.detail && <code>{popup.event.detail}</code>}
          {popup.event.duration !== undefined && <small>Duration {popup.event.duration} ms</small>}
          {popup.count > 1 && <small>Click to cycle through {popup.count} events</small>}
        </div>
      )}
    </div>
  )
}
