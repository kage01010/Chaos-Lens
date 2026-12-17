import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  Pause,
  Play,
  ZoomIn,
  ZoomOut,
  SkipBack,
  SkipForward,
  AudioLines,
  ListFilter,
  CircleX,
  ChevronsRight,
  Search,
} from 'lucide-react'
import { tracks, seconds } from './session.ts'
import { TraceLanes, tint, lanes, type Point, type TraceRun } from './TraceLanes.tsx'

function Details({ point }: { point: Point }) {
  const { event } = point
  if (!event.detail) return null
  if (event.detail.startsWith('{')) {
    try {
      const fields = JSON.parse(event.detail)
      if (fields && typeof fields === 'object' && !Array.isArray(fields))
        return (
          <dl className="readout">
            {Object.entries(fields).map(([key, value]) => (
              <div key={key}>
                <dt>{key === 'actual' ? 'Observed' : key}</dt>
                <dd>
                  <code className={event.track === 'Failure' && key === 'actual' ? 'FAIL' : ''}>
                    {JSON.stringify(value)}
                    {value === '' && <span className="empty-value">empty string</span>}
                    {key === 'within' || key === 'duration' ? ' ms' : ''}
                  </code>
                </dd>
              </div>
            ))}
          </dl>
        )
    } catch {
      /* Older traces can have plain-text detail. */
    }
  }
  return <code className="event-detail">{event.detail}</code>
}

function Inspector({
  point,
  choose,
  paired,
}: {
  point: Point
  choose: (p: Point) => void
  paired: boolean
}) {
  const { run, event } = point
  const { Icon } = lanes[event.track]
  const prior = run.events.slice(Math.max(0, event.seq - 4), event.seq)
  return (
    <div className="inspect" style={tint(event.track)}>
      <div className="inspect-main">
        <div>
          <div className="row inspector-kicker">
            <Icon />
            {event.track}
            <code>#{event.seq + 1}</code>
            {paired && (
              <code>
                {run.mode} · {run.id.slice(0, 8)}
              </code>
            )}
          </div>
          <h3>{event.label}</h3>
        </div>
        <div className="readout-data">
          <Details point={point} />
        </div>
        <div className="inspect-time">
          <span>Start</span>
          <code>{event.ms} ms</code>
          {event.duration !== undefined && (
            <>
              <span>Duration</span>
              <code>{event.duration} ms</code>
            </>
          )}
        </div>
      </div>
      {prior.length > 0 && (
        <div className="row before">
          <span>Preceding events</span>
          {prior.map((e) => (
            <button
              key={e.seq}
              onClick={() => choose({ run, event: e })}
              style={tint(e.track)}
              title={e.ms + ' ms · ' + e.label}
            >
              <i />
              {e.label}
              <code>{event.ms === e.ms ? '0' : '−' + (event.ms - e.ms)} ms</code>
            </button>
          ))}
          <ChevronsRight />
        </div>
      )}
    </div>
  )
}

function Log({
  events,
  selected,
  choose,
  paired,
}: {
  events: Point[]
  selected?: Point
  choose: (p: Point) => void
  paired: boolean
}) {
  const [query, setQuery] = useState('')
  const rows = events.filter(({ event: e }) =>
    [e.track, e.label, e.detail, e.ms].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <details className="event-log">
      <summary>
        Recorded events &amp; logs <code>{events.length}</code>
      </summary>
      <label className="search-box">
        <Search />
        <input
          type="search"
          aria-label="Search events"
          placeholder="Find by time, track, message or value"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="logs">
        {rows.map(({ event: e, run }) => (
          <button
            key={run.id + e.seq}
            onClick={() => choose({ run, event: e })}
            aria-pressed={selected?.event === e}
            style={tint(e.track)}
          >
            <code>{e.ms} ms</code>
            <span>{e.track}</span>
            <span>
              {paired ? run.id.slice(0, 8) + ' · ' : ''}
              {e.label}
            </span>
            <code>{e.detail}</code>
          </button>
        ))}
        {!rows.length && <p className="pad">No recorded events match this search and track.</p>}
      </div>
    </details>
  )
}

function Scrubber({
  events,
  cursor,
  max,
  seek,
}: {
  events: Point[]
  cursor: number
  max: number
  seek: (ms: number) => void
}) {
  const bins = useMemo(() => {
    const values = Array.from({ length: 160 }, () => ({ count: 0, failure: false }))
    for (const { event } of events) {
      const bin = values[Math.min(159, Math.floor((event.ms / max) * 160))]
      bin.count++
      if (event.track === 'Failure') bin.failure = true
    }
    return values
  }, [events, max])
  return (
    <div className="scrubber">
      <div className="density" aria-hidden="true">
        {bins.map(({ count, failure }, i) => (
          <i
            key={i}
            className={failure ? 'issue' : i / 160 <= cursor / max ? 'played' : ''}
            style={{ height: count ? Math.min(22, 4 + Math.sqrt(count) * 5) : 2 }}
          />
        ))}
      </div>
      <input
        aria-label="Playback position"
        aria-valuetext={cursor + ' milliseconds'}
        type="range"
        min={0}
        max={max}
        value={cursor}
        onChange={(e) => seek(+e.target.value)}
      />
    </div>
  )
}

export function Timeline({ runs }: { runs: TraceRun[] }) {
  const max = Math.max(1, ...runs.map((r) => r.duration))
  const paired = runs.length > 1
  const [filter, setFilter] = useState('')
  const visible = useMemo(
    () =>
      tracks.filter(
        (t) =>
          filter === 'all' ||
          (filter ? t === filter : runs.some((r) => r.events.some((e) => e.track === t))),
      ),
    [filter, runs],
  )
  const events = useMemo(
    () =>
      runs
        .flatMap((run) => run.events.map((event) => ({ run, event })))
        .filter((p) => visible.includes(p.event.track))
        .sort((a, b) => a.event.ms - b.event.ms),
    [runs, visible],
  )
  const failures = events.filter((p) => p.event.track === 'Failure')
  const [selected, select] = useState<Point>(
    () =>
      failures[0] ?? events.find((p) => p.event.track === 'Assertion') ?? events[events.length - 1],
  )
  const [cursor, seek] = useState(selected.event.ms)
  const [playing, play] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState<number>()
  const restart = useRef(true)
  const panel = useRef<HTMLElement>(null)
  const index = events.findIndex((p) => p.event === selected.event)
  const active = index < 0 ? undefined : selected
  const choose = (point: Point) => {
    if (!visible.includes(point.event.track)) setFilter('')
    restart.current = false
    play(false)
    setOffset(undefined)
    select(point)
    seek(point.event.ms)
  }
  const jump = (ms: number, left?: number) => {
    restart.current = false
    play(false)
    setOffset(left)
    seek(ms)
    const nearest = events.findLast((p) => p.event.ms <= ms) ?? events[0]
    if (nearest) select(nearest)
  }
  const step = (delta: number) => {
    const point = events[index + delta]
    if (point) choose(point)
  }
  const changeFilter = (value: string) => {
    setFilter(value)
    play(false)
    if (value && value !== 'all' && value !== selected.event.track) {
      const matching = runs.flatMap((run) =>
        run.events.filter((e) => e.track === value).map((event) => ({ run, event })),
      )
      const nearest = matching.sort(
        (a, b) => Math.abs(a.event.ms - cursor) - Math.abs(b.event.ms - cursor),
      )[0]
      if (nearest) {
        select(nearest)
        seek(nearest.event.ms)
        setOffset(undefined)
      }
    }
  }
  const toggle = () => {
    if (!playing) {
      if (restart.current || cursor >= max) jump(0)
      setOffset(undefined)
    }
    play(!playing)
  }
  useEffect(() => {
    if (!playing) return
    const start = performance.now() - cursor
    const timer = setInterval(() => {
      const ms = Math.min(max, Math.round(performance.now() - start))
      seek(ms)
      const point = events.findLast((p) => p.event.ms <= ms) ?? events[0]
      if (point) select(point)
      if (ms >= max) play(false)
    }, 32)
    return () => clearInterval(timer)
  }, [playing, max, events])
  const zoomBy = (factor: number) => {
    setZoom(Math.min(8, Math.max(1, zoom * factor)))
    setOffset(undefined)
  }
  function shortcut(e: KeyboardEvent) {
    const el = e.target as HTMLElement
    if (e.altKey || e.ctrlKey || e.metaKey || el.closest('input, select, summary')) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      step(e.key === 'ArrowRight' ? 1 : -1)
      if (el.closest('.mark'))
        requestAnimationFrame(() =>
          panel.current
            ?.querySelector<HTMLElement>('.mark.selected')
            ?.focus({ preventScroll: true }),
        )
    }
    if (e.key === ' ' && !el.closest('button')) {
      e.preventDefault()
      toggle()
    }
    if (e.key === '+' || e.key === '=') zoomBy(2)
    if (e.key === '-') zoomBy(0.5)
  }
  return (
    <section
      ref={panel}
      className={'panel timeline' + (paired ? ' paired' : '')}
      aria-label="Chaos timeline"
      tabIndex={0}
      aria-keyshortcuts="ArrowLeft ArrowRight Space = -"
      onKeyDown={shortcut}
    >
      <span className="sr-only" role="status">
        {active &&
          !playing &&
          [
            active.event.track,
            active.event.label,
            active.event.ms + ' milliseconds',
            active.event.detail,
          ]
            .filter(Boolean)
            .join(', ')}
      </span>
      <div className="panel-title timeline-toolbar">
        <h2>
          <AudioLines />
          Chaos timeline{' '}
          <code>
            {events.length} event{events.length === 1 ? '' : 's'}
          </code>
        </h2>
        <div className="row trace-tools">
          {!!failures.length && (
            <button
              title="Jump to next failure"
              className="jump-failure"
              onClick={() => choose(failures.find((p) => events.indexOf(p) > index) ?? failures[0])}
            >
              <CircleX />
              {failures.length} {failures.length === 1 ? 'failure' : 'failures'}
            </button>
          )}
          <label className="track-filter">
            <ListFilter />
            <select
              aria-label="Filter tracks"
              value={filter}
              onChange={(e) => changeFilter(e.target.value)}
            >
              <option value="">Active tracks</option>
              <option value="all">All tracks</option>
              {tracks.map((t) => (
                <option value={t} key={t}>
                  {lanes[t].title}
                </option>
              ))}
            </select>
          </label>
          <div className="segmented">
            <button title="Zoom out" disabled={zoom === 1} onClick={() => zoomBy(0.5)}>
              <ZoomOut />
            </button>
            <button
              title="Fit full trace"
              aria-label="Fit full trace"
              onClick={() => zoomBy(1 / zoom)}
            >
              {zoom}×
            </button>
            <button title="Zoom in" disabled={zoom === 8} onClick={() => zoomBy(2)}>
              <ZoomIn />
            </button>
          </div>
        </div>
      </div>
      <div className={paired ? 'compare-traces' : ''}>
        {runs.map((run, i) => (
          <div className="trace-body" key={run.id}>
            {paired && (
              <div className="trace-name">
                <strong>{i ? 'B' : 'A'}</strong>
                {run.scenario.name} · {run.mode}
                <code>{seconds(run.duration)}</code>
              </div>
            )}
            <TraceLanes
              run={run}
              peer={runs[1 - i]}
              seek={jump}
              visible={visible}
              cursor={cursor}
              max={max}
              zoom={zoom}
              selected={active?.run.id === run.id ? active.event : undefined}
              choose={choose}
              offset={offset ?? 0}
              scroll={setOffset}
              follow={offset === undefined}
            />
          </div>
        ))}
      </div>
      <div className="transport">
        <div className="row">
          <button title="Previous event" disabled={index <= 0} onClick={() => step(-1)}>
            <SkipBack />
          </button>
          <button className="play" title={playing ? 'Pause' : 'Play'} onClick={toggle}>
            {playing ? <Pause /> : <Play />}
          </button>
          <button
            title="Next event"
            disabled={index < 0 || index >= events.length - 1}
            onClick={() => step(1)}
          >
            <SkipForward />
          </button>
        </div>
        <code>
          {(cursor / 1000).toFixed(3)}s <span>/ {(max / 1000).toFixed(3)}s</span>
        </code>
        <Scrubber events={events} cursor={cursor} max={max} seek={jump} />
        <small>
          <kbd>←</kbd>
          <kbd>→</kbd> Step
        </small>
      </div>
      {active ? (
        <Inspector point={active} choose={choose} paired={paired} />
      ) : (
        <div className="empty compact">
          <h3>No events on this track</h3>
          <button onClick={() => changeFilter('')}>Show active tracks</button>
        </div>
      )}
      <Log events={events} selected={active} choose={choose} paired={paired} />
    </section>
  )
}
