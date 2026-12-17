import { test, expect } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { store } from '../packages/storage/index.ts'
import { builtin } from '../packages/shared/custom.ts'
import { settings } from '../packages/engine/settings.ts'

function isolated(run: (dir: string, path: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'lens-upgrade-'))
  try {
    run(dir, join(dir, 'runs.sqlite'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
test('refuses damaged and future databases without initializing over them', () => {
  isolated((dir, path) => {
    writeFileSync(path, 'an unreadable sqlite file')
    expect(() => store(dir)).toThrow()
    expect(readFileSync(path, 'utf8')).toBe('an unreadable sqlite file')
  })
  isolated((dir, path) => {
    const sql = new DatabaseSync(path)
    sql.exec('PRAGMA user_version=99')
    sql.close()
    const bytes = readFileSync(path)
    expect(() => store(dir)).toThrow('newer')
    expect(readFileSync(path)).toEqual(bytes)
  })
})
test('rolls back partial schema upgrades and leaves original evidence available', () => {
  isolated((dir, path) => {
    const sql = new DatabaseSync(path)
    sql.exec("CREATE TABLE profiles(id TEXT);INSERT INTO profiles VALUES ('keep')")
    expect(() => store(dir)).toThrow()
    expect(sql.prepare('PRAGMA user_version').get()?.user_version).toBe(0)
    expect(sql.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all()).toEqual([
      { name: 'profiles' },
    ])
    expect(sql.prepare('SELECT * FROM profiles').get()?.id).toBe('keep')
    sql.close()
  })
})
test('writer contention and interrupted changes do not reset earlier profile data', () => {
  isolated((dir, path) => {
    const db = store(dir)
    const custom = builtin('cpu')
    db.profiles.save(custom)
    db.close()
    const sql = new DatabaseSync(path)
    sql.exec('BEGIN IMMEDIATE;DELETE FROM profiles')
    try {
      expect(() => store(dir)).toThrow(/locked|busy/i)
    } finally {
      sql.close()
    }
    const reopened = store(dir)
    try {
      expect(reopened.profiles.get(custom.id).definition).toEqual(custom)
    } finally {
      reopened.close()
    }
  })
})
test('old settings default to graphite and theme values are bounded', () => {
  expect(settings.parse({}).appearance).toBe('graphite')
  for (const appearance of ['contrast', 'system', 'graphite', 'light'])
    expect(settings.parse({ appearance }).appearance).toBe(appearance)
  expect(settings.safeParse({ appearance: 'unknown' }).success).toBe(false)
})
