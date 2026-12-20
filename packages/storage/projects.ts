import type { DatabaseSync } from 'node:sqlite'
import {
  compact,
  observedRecovery,
  summarySchema,
  projectSchema,
  recordSchema,
  type Project,
  type ProjectRun,
  type ProjectSummary,
} from '../shared/projects.ts'

export function projectTables(db: DatabaseSync) {
  function transaction<T>(fn: () => T) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  transaction(() => {
    const version = Number(db.prepare('PRAGMA user_version').get()?.user_version)
    if (version > 4) throw Error('This database was created by a newer Chaos Lens version.')
    db.exec(
      'CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, started TEXT, body TEXT, image TEXT); CREATE INDEX IF NOT EXISTS recent ON runs(started)',
    )
    if (version < 2)
      db.exec(`
 CREATE TABLE projects(id TEXT PRIMARY KEY,body TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 0);
 CREATE UNIQUE INDEX active_project ON projects(active) WHERE active=1;
 CREATE TABLE project_runs(id TEXT PRIMARY KEY,project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,started TEXT NOT NULL,body TEXT NOT NULL);
 CREATE INDEX by_project ON project_runs(project,started);
 PRAGMA user_version=2;`)
    if (version < 3)
      db.exec(
        'CREATE TABLE profiles(id TEXT PRIMARY KEY,body TEXT NOT NULL,archived INTEGER NOT NULL DEFAULT 0);PRAGMA user_version=3;',
      )
    if (version < 4) {
      db.exec(
        'ALTER TABLE project_runs ADD COLUMN summary TEXT; CREATE INDEX recent_projects ON project_runs(started DESC);CREATE TRIGGER refresh_summary AFTER UPDATE OF body ON project_runs BEGIN UPDATE project_runs SET summary=NULL WHERE id=NEW.id; END;',
      )
      const update = db.prepare('UPDATE project_runs SET summary=? WHERE id=?')
      for (const row of db.prepare('SELECT * FROM project_runs').iterate()) {
        let r: ProjectRun
        try {
          r = read(row)
        } catch {
          continue
        } // Preserve damaged rows for history diagnostics.
        update.run(JSON.stringify(compact(r)), r.id)
      }
      db.exec('PRAGMA user_version=4')
    }
    // Check the complete shape before committing any version change.
    for (const columns of [
      'id,started,body,image FROM runs',
      'id,body,active FROM projects',
      'id,project,started,body,summary FROM project_runs',
      'id,body,archived FROM profiles',
    ])
      db.prepare('SELECT ' + columns + ' LIMIT 0')
  })
  function inventory() {
    const projects: Project[] = []
    let unreadableProjects = 0,
      active: string | null = null
    for (const row of db
      .prepare('SELECT id,body,active FROM projects ORDER BY active DESC,id')
      .all()) {
      try {
        const p = decode(String(row.id), row.body)
        projects.push(p)
        if (row.active && !p.archived) active = p.id
      } catch {
        unreadableProjects++
      }
    }
    return { projects, active, unreadableProjects }
  }
  function get(id: string) {
    const row = db.prepare('SELECT body FROM projects WHERE id=?').get(id)
    if (!row) throw Error('Project not found')
    return decode(id, row.body)
  }
  function decode(id: string, body: unknown) {
    const value = projectSchema.parse(JSON.parse(String(body)))
    if (value.id !== id) throw Error('Invalid project record')
    return value
  }
  function activate(id: string) {
    if (get(id).archived) throw Error('This project is archived')
    db.exec('UPDATE projects SET active=0 WHERE active=1')
    db.prepare('UPDATE projects SET active=1 WHERE id=?').run(id)
  }
  function prune(p: Project) {
    if (p.retentionDays)
      db.prepare('DELETE FROM project_runs WHERE project=? AND started<?').run(
        p.id,
        new Date(Date.now() - p.retentionDays * 86400000).toISOString(),
      )
  }
  function update(p: Project) {
    db.prepare('UPDATE projects SET body=? WHERE id=?').run(
      JSON.stringify(projectSchema.parse(p)),
      p.id,
    )
  }
  function coherent(r: ProjectSummary) {
    const completed = ['PASSED', 'BASELINE_FAILED', 'ASSERTION_FAILED', 'INCONCLUSIVE'].includes(
      r.outcome,
    )
    return (
      r.state === (completed ? 'COMPLETED' : r.outcome === 'CANCELLED' ? 'CANCELLED' : 'FAILED') &&
      (r.mode === 'baseline') === (r.profile === null) &&
      (!r.custom || r.profile === r.custom.type) &&
      (r.outcome !== 'BASELINE_FAILED' || r.mode === 'baseline') &&
      (r.outcome !== 'ASSERTION_FAILED' || r.mode === 'disrupted') &&
      (!completed ||
        r.outcome === 'INCONCLUSIVE' ||
        (r.tests > 0 && r.ready && (!r.profile || r.restored)))
    )
  }
  // Match each successful test to its own application and control evidence.
  // Assertion timestamps mark the start, so an overlapping expectation is valid.
  function witnessed(r: ProjectRun, assertions: ProjectRun['events']) {
    const state = r.events.filter((e) => e.track === 'State')
    const results = state.filter((e) => /^Test \d+ · /.test(e.label))
    const suites = state.filter((e) => /^Suite (passed|failed|timedout|interrupted)$/.test(e.label))
    if (
      suites.length !== 1 ||
      suites[0].label !== 'Suite passed' ||
      results.length !== r.tests ||
      results.some((e, i) => e.label !== 'Test ' + (i + 1) + ' · passed')
    )
      return false
    const loads = state.filter((e) => e.label === 'Application loaded')
    const starts = state.filter((e) => e.label.endsWith(' active'))
    if (
      loads.length !== r.tests ||
      state.filter((e) => e.label === 'Browser context ready').length !== r.tests ||
      (r.profile &&
        (starts.length !== r.tests ||
          state.filter((e) => e.label === 'Condition restored').length !== r.tests))
    )
      return false
    const seen = new Set<number>()
    for (const e of assertions) {
      const i = Number(/^T(\d+) · /.exec(e.label)?.[1]) - 1
      if (!loads[i]) return false
      if (e.ms + (e.duration ?? 0) >= Math.max(loads[i].ms, r.profile ? starts[i].ms : 0))
        seen.add(i)
    }
    return seen.size === r.tests
  }
  function read(row: Record<string, unknown>) {
    try {
      const r = recordSchema.parse(JSON.parse(String(row.body)))
      const checks = new Map(r.checks.map((c) => [c.key, c]))
      const assertions = r.events.filter((e) => e.track === 'Assertion')
      if (
        !coherent(r) ||
        (r.recoveryMs !== undefined && r.recoveryMs !== observedRecovery(r)) ||
        checks.size !== r.checks.length ||
        assertions.length !== r.checks.length ||
        assertions.some((e) => {
          const key = e.label.replace(/ · [a-zA-Z]+$/, '')
          const check = checks.get(key)
          checks.delete(key)
          return !check || e.ms !== check.ms || e.detail !== (check.pass ? 'Passed' : 'Failed')
        }) ||
        r.events.at(-1)?.track !== 'State' ||
        r.events.at(-1)?.detail !== r.outcome ||
        (r.outcome === 'PASSED' && (!witnessed(r, assertions) || r.checks.some((c) => !c.pass))) ||
        (['BASELINE_FAILED', 'ASSERTION_FAILED'].includes(r.outcome) &&
          !r.checks.some((c) => !c.pass)) ||
        r.id !== row.id ||
        r.project !== row.project ||
        r.started !== row.started ||
        r.events.some(
          (e, i) =>
            e.seq !== i ||
            e.ms < (r.events[i - 1]?.ms ?? 0) ||
            e.ms + (e.duration ?? 0) > r.duration,
        ) ||
        r.events.at(-1)?.label !== r.state
      )
        throw Error()
      return r
    } catch {
      throw Error('Unreadable project run ' + row.id)
    }
  }
  function run(id: string) {
    const row = db.prepare('SELECT * FROM project_runs WHERE id=?').get(id)
    if (!row) throw Error('Project run not found')
    return read(row)
  }
  function history(id?: string) {
    const runs: ProjectSummary[] = [],
      unreadable: string[] = []
    // A matching summary alone cannot prove that the underlying observations exist.
    const columns = 'SELECT id,project,started,body,summary FROM project_runs'
    const rows = id
      ? db.prepare(columns + ' WHERE project=? ORDER BY started DESC').iterate(id)
      : db.prepare(columns + ' ORDER BY started DESC').iterate()
    for (const row of rows) {
      try {
        const r = compact(read(row))
        if (
          row.summary != null &&
          JSON.stringify(r) !== JSON.stringify(summarySchema.parse(JSON.parse(String(row.summary))))
        )
          throw Error('Invalid history identity')
        runs.push(r)
      } catch {
        unreadable.push(String(row.id))
      }
    }
    return { runs, unreadable }
  }
  return {
    get,
    run,
    history,
    hasRun: (id: string) => !!db.prepare('SELECT 1 FROM project_runs WHERE id=?').get(id),
    inventory,
    list: () => inventory().projects,
    add: (p: Project) =>
      transaction(() => {
        if (db.prepare('SELECT 1 FROM projects WHERE id=?').get(p.id))
          throw Error('That project ID is already registered')
        db.prepare('INSERT INTO projects(id,body) VALUES (?,?)').run(
          p.id,
          JSON.stringify(projectSchema.parse(p)),
        )
        activate(p.id)
      }),
    edit: (p: Project, revision: string) =>
      transaction(() => {
        const prev = get(p.id)
        if (prev.revision !== revision) throw Error('Project changed. Refresh before editing.')
        update({ ...p, lastRun: prev.lastRun })
        if (p.archived) db.prepare('UPDATE projects SET active=0 WHERE id=?').run(p.id)
        if (!prev.retentionDays || p.retentionDays < prev.retentionDays) prune(p)
      }),
    select: (id: string) => transaction(() => activate(id)),
    remove: (id: string, revision?: string) =>
      transaction(() => {
        const current = get(id)
        if (revision && (!current.archived || current.revision !== revision))
          throw Error('Project changed. Refresh before removing.')
        db.prepare('DELETE FROM project_runs WHERE project=?').run(id)
        db.prepare('DELETE FROM projects WHERE id=?').run(id)
      }),
    deleteRun: (id: string) => db.prepare('DELETE FROM project_runs WHERE id=?').run(id).changes,
    save: (r: ProjectRun) =>
      transaction(() => {
        const p = get(r.project)
        if (p.created > r.started || p.revision !== r.revision)
          throw Error('Registration changed while the suite ran')
        const body = JSON.stringify(recordSchema.parse(r))
        const verified = read({ id: r.id, project: r.project, started: r.started, body })
        db.prepare(
          'INSERT INTO project_runs(id,project,started,body,summary) VALUES (?,?,?,?,?)',
        ).run(r.id, r.project, r.started, body, JSON.stringify(compact(verified)))
        if (!p.lastRun || p.lastRun < r.started) update({ ...p, lastRun: r.started })
        prune(p)
      }),
  }
}
