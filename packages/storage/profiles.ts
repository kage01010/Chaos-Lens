import type { DatabaseSync } from 'node:sqlite'
import { customSchema, type Entry } from '../shared/custom.ts'
export function profileStore(db: DatabaseSync) {
  function entry(row: Record<string, unknown>): Entry {
    const definition = customSchema.parse(JSON.parse(String(row.body)))
    if (definition.id !== row.id) throw Error('Unreadable profile record.')
    return { definition, archived: !!row.archived }
  }
  function get(id: string) {
    const row = db.prepare('SELECT * FROM profiles WHERE id=?').get(id)
    if (!row) throw Error('Profile not found. Refresh the profile list.')
    return entry(row)
  }
  function check(id: string, previous?: Entry) {
    const current = get(id)
    if (
      previous &&
      (current.archived !== previous.archived ||
        JSON.stringify(current.definition) !==
          JSON.stringify(customSchema.parse(previous.definition)))
    )
      throw Error('Profile changed. Reload before editing.')
    return current
  }
  function guarded<T>(fn: () => T) {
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
  function inventory() {
    const profiles: Entry[] = []
    let unreadable = 0
    for (const row of db.prepare('SELECT * FROM profiles ORDER BY archived,id').all()) {
      try {
        profiles.push(entry(row))
      } catch {
        unreadable++
      }
    }
    return { profiles, unreadable }
  }
  return {
    get,
    inventory,
    list: () => inventory().profiles,
    save(input: unknown, id?: string, previous?: Entry) {
      return guarded(() => {
        const result = customSchema.safeParse(input)
        if (!result.success)
          throw Error(
            'Invalid profile format, identifier or value. Check version 1 and the supported ranges.',
          )
        const definition = result.data
        if (id !== undefined) {
          if (id !== definition.id) throw Error('Profile ID cannot change.')
          check(id, previous)
          db.prepare('UPDATE profiles SET body=? WHERE id=?').run(JSON.stringify(definition), id)
        } else {
          if (
            !db
              .prepare('INSERT OR IGNORE INTO profiles(id,body) VALUES(?,?)')
              .run(definition.id, JSON.stringify(definition)).changes
          )
            throw Error('Duplicate profile ID. Choose a new ID.')
        }
        return get(definition.id)
      })
    },
    archive(id: string, flag: boolean, previous?: Entry) {
      return guarded(() => {
        check(id, previous)
        db.prepare('UPDATE profiles SET archived=? WHERE id=?').run(Number(flag), id)
        return get(id)
      })
    },
    remove(id: string, previous?: Entry) {
      return guarded(() => {
        if (!check(id, previous).archived) throw Error('Archive the profile before deleting')
        db.prepare('DELETE FROM profiles WHERE id=?').run(id)
        return { removed: id }
      })
    },
  }
}
