import { expect, test } from 'vitest'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { store } from '../packages/storage/index.ts'
import { preset } from '../packages/scenarios/index.ts'
import { experiment } from '../packages/engine/index.ts'

function cli(cwd: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [resolve('packages/cli/main.ts'), ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 12000,
  })
  if (run.error) throw run.error
  return run
}

test('read-only CLI operations preserve expired evidence and a saved run applies retention', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-cli-'))
  const db = store(join(dir, '.chaos-lens'))
  try {
    const source = await experiment(preset('interrupted-save'), 'corrected', { baseline: true })
    db.save({ ...source, started: '2001-01-01T00:00:00.000Z' })
    for (const args of [['--help'], ['scenarios', 'list'], ['history', '--json']]) {
      expect(cli(dir, ...args).status).toBe(0)
      expect(db.list().map((r) => r.id)).toEqual([source.id])
    }
    for (const [reason, ...args] of [
      ['unknown command', 'unknown'],
      ['Choose --baseline or --pair', 'run', 'interrupted-save', '--pair', '--baseline'],
      ['Unknown preset: unknown', 'run', 'unknown'],
    ]) {
      const misuse = cli(dir, '--json', ...args)
      expect(misuse.status).toBe(2)
      expect(JSON.parse(misuse.stdout)).toMatchObject({
        error: expect.stringMatching(/CL-|unknown command/),
        detail: expect.stringContaining(reason),
      })
      expect(db.list().map((r) => r.id)).toEqual([source.id])
    }
    const command = cli(
      dir,
      '--json',
      'run',
      'interrupted-save',
      '--mode',
      'corrected',
      '--pair',
      '--seed',
      '7',
    )
    expect(command.status, command.stderr).toBe(0)
    const [control, disrupted] = JSON.parse(command.stdout)
    const history = cli(dir, 'history', '--json')
    expect(history.status, history.stderr).toBe(0)
    expect(JSON.parse(history.stdout)).toEqual([
      expect.objectContaining({ id: disrupted.id, baseline: false, seed: 7, outcome: 'PASS' }),
      expect.objectContaining({ id: control.id, baseline: true, seed: 7, outcome: 'PASS' }),
    ])
    expect(db.list().map((r) => r.id)).toEqual([disrupted.id, control.id])
  } finally {
    db.close()
    rmSync(dir, { recursive: true })
  }
}, 45000)

test('help and catalog work without initializing a configured store', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-config-'))
  try {
    writeFileSync(join(dir, 'chaos-lens.json'), 'invalid')
    expect(cli(dir, '--help').status).toBe(0)
    expect(cli(dir, 'scenarios', 'list').status).toBe(0)
    expect(existsSync(join(dir, '.chaos-lens'))).toBe(false)
    expect(cli(dir, 'history', '--json').status).toBe(2)
  } finally {
    rmSync(dir, { recursive: true })
  }
})

test('insert and read enforce the same terminal state and assertion invariants', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-storage-'))
  const db = store(dir)
  try {
    const run = await experiment(preset('interrupted-save'), 'corrected')
    expect(run.state).toBe('COMPLETED')
    const corrupt = { ...run, checks: run.checks.map((c) => ({ ...c, pass: !c.pass })) }
    expect(() => db.save(corrupt)).toThrow()
    expect(() => db.save({ ...run, state: 'RUNNING' })).toThrow()
    expect(() =>
      db.save({ ...run, error: { kind: 'browser', message: 'contradictory' } }),
    ).toThrow()
    expect(() => db.save({ ...run, screenshot: 'invalid' })).toThrow()
    expect(() => db.save({ ...run, duration: 0 })).toThrow()
    expect(db.history()).toEqual({ runs: [], unreadable: [] })
    db.save(run)
    const raw = new DatabaseSync(db.location)
    try {
      raw.prepare('UPDATE runs SET body=? WHERE id=?').run(JSON.stringify(corrupt), run.id)
    } finally {
      raw.close()
    }
    expect(db.history()).toEqual({ runs: [], unreadable: [run.id] })
    expect(() => db.get(run.id)).toThrow('Corrupt')
  } finally {
    db.close()
    rmSync(dir, { recursive: true })
  }
})
