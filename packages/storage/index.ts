import { profileStore } from './profiles.ts'
import { projectTables } from './projects.ts'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { runSchema, summary, type Run, type Summary } from '../shared/model.ts'
function terminal(input: unknown) {
  const run = runSchema.parse(input)
  const last = run.events.at(-1)
  if (
    last?.track !== 'State' ||
    last.ms > run.duration ||
    (run.state === 'FAILED') !== !!run.error ||
    (run.screenshot !== undefined && !/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(run.screenshot)) ||
    run.events.some(
      (event, i) =>
        event.seq !== i ||
        event.ms + (event.duration ?? 0) > run.duration ||
        event.ms < (run.events[i - 1]?.ms ?? 0),
    ) ||
    last.label !== run.state ||
    run.checks.some((c, index) => {
      const rule = run.scenario.assertions[index]
      return (
        !rule ||
        rule.type !== c.type ||
        rule.target !== c.target ||
        rule.within !== c.within ||
        (rule.type === 'visible' ? 'true' : rule.expected) !== c.expected ||
        c.pass !== (c.expected === c.actual)
      )
    }) ||
    !['COMPLETED', 'FAILED', 'CANCELLED'].includes(run.state) ||
    (run.state === 'COMPLETED' && run.checks.length !== run.scenario.assertions.length)
  )
    throw Error('Invalid terminal result')
  return run
}

export function store(directory = '.chaos-lens') {
  mkdirSync(directory, { recursive: true })
  const location = resolve(directory, 'runs.sqlite')
  const db = new DatabaseSync(location, { timeout: 3000 })
  let projects: ReturnType<typeof projectTables>
  try {
    if (Number(db.prepare('PRAGMA user_version').get()?.user_version) > 4)
      throw Error('This database was created by a newer Chaos Lens version.')
    db.exec('PRAGMA journal_mode=WAL')
    projects = projectTables(db)
  } catch (error) {
    db.close()
    throw error
  }
  function read(row: Record<string, unknown>) {
    try {
      const body: unknown = JSON.parse(String(row.body))
      if (!body || typeof body !== 'object') throw Error()
      const run = terminal({ ...body, screenshot: row.image ?? undefined })
      if (run.id !== row.id || run.started !== row.started) throw Error()
      return run
    } catch {
      throw Error('Corrupt result ' + row.id)
    }
  }
  function get(id: string) {
    const row = db.prepare('SELECT * FROM runs WHERE id=?').get(id)
    if (!row) throw Error('Run not found: ' + id)
    return read(row)
  }
  function history() {
    const runs: Summary[] = [],
      unreadable: string[] = []
    for (const row of db
      .prepare('SELECT id,started,body FROM runs ORDER BY started DESC')
      .iterate()) {
      try {
        runs.push(summary(read(row)))
      } catch {
        unreadable.push(String(row.id))
      }
    }
    return { runs, unreadable }
  }
  return {
    history,
    projects,
    profiles: profileStore(db),
    location,
    check() {
      db.exec('BEGIN IMMEDIATE; ROLLBACK')
    },
    get,
    save(run: Run) {
      const { screenshot, ...body } = terminal(run)
      db.prepare('INSERT INTO runs VALUES (?,?,?,?)').run(
        run.id,
        run.started,
        JSON.stringify(body),
        screenshot ?? null,
      )
    },
    list() {
      return history().runs
    },
    remove(id: string) {
      return db.prepare('DELETE FROM runs WHERE id=?').run(id).changes
    },
    prune(days: number) {
      if (days > 0)
        db.prepare('DELETE FROM runs WHERE started<?').run(
          new Date(Date.now() - days * 86400000).toISOString(),
        )
    },
    close() {
      db.close()
    },
  }
}
export type Store = ReturnType<typeof store>
