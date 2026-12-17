import { test, expect } from 'vitest'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { start } from '../samples/field-notes/server.mjs'
test('CLI help distinguishes strict CI from ordinary run exit codes', async () => {
  const { stdout } = await promisify(execFile)(process.execPath, [
    resolve('packages/cli/main.ts'),
    '--help',
  ])
  expect(stdout).toContain('3 for inconclusive')
})

test('project CLI persists registrations and exports a comparison using real UUIDs', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'lens-cli2-'))
  const app = await start(0)
  const run = async (...args: string[]) =>
    JSON.parse(
      (
        await promisify(execFile)(
          process.execPath,
          [resolve('packages/cli/main.ts'), ...args, '--json'],
          { cwd, timeout: 45000 },
        )
      ).stdout,
    )
  try {
    await run(
      'projects',
      'add',
      'notes',
      '--directory',
      resolve('samples/field-notes'),
      '--origin',
      app.origin,
      '--suite',
      'save=tests/save.spec.ts',
      '--trust',
    )
    expect((await run('projects', 'list')).active).toBe('notes')
    expect((await run('suites', 'list', '--project', 'notes'))[0].id).toBe('save')
    expect((await run('doctor', '--project', 'notes')).status).toBe('READY')
    const { runs, comparison } = await run(
      'run',
      '--project',
      'notes',
      '--suite',
      'save',
      '--compare',
      '--profile',
      'viewport',
    )
    expect(comparison.outcome).toBe('PASSED')
    expect((await run('history', '--project', 'notes')).map((r: { id: string }) => r.id)).toEqual([
      runs[1].id,
      runs[0].id,
    ])
    expect((await run('compare', runs[0].id, runs[1].id)).durationDelta).toBe(
      runs[1].duration - runs[0].duration,
    )
    const { path } = await run('report', runs[0].id, '--with', runs[1].id, '--format', 'json')
    const report = readFileSync(resolve(cwd, path), 'utf8')
    expect(JSON.parse(report).comparison).toEqual(comparison)
    expect(report).not.toContain(app.origin)
    expect(report).not.toContain('field-notes')
  } finally {
    await app.close()
    rmSync(cwd, { recursive: true, force: true })
  }
}, 85000)
