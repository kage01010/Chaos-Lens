import { builtin } from '../packages/shared/custom.ts'
import { projectManager } from '../packages/engine/projects.ts'
import { store } from '../packages/storage/index.ts'
import { notes } from './project-helper.ts'
import { test, expect } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { diagnostic, errorDetail } from '../packages/shared/diagnostics.ts'

function cli(cwd: string, ...args: string[]) {
  const result = spawnSync(process.execPath, [resolve('packages/cli/main.ts'), ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 15000,
    env: { ...process.env, GITHUB_STEP_SUMMARY: undefined },
  })
  if (result.error) throw result.error
  return result
}
function scratch() {
  return mkdtempSync(join(tmpdir(), 'lens CLI Ω '))
}
test.each([
  ['Profile changed. Review the current settings.', 1014],
  ['Profile type changed. Review the profile.', 1014],
  ['Project settings changed. Refresh and review before running.', 1014],
  ['Registration changed. Review it again.', 1014],
  ['Playwright version mismatch. Use @playwright/test 1.66.0', 1002],
  ['Chromium browser missing', 1003],
  ['Unknown preset: x', 1014],
  ['Project not found', 1013],
  ['Profile not found. Refresh the profile list.', 1013],
] as const)('diagnoses %s', (message, code) => {
  const issue = diagnostic(Error(message))
  expect(issue.code).toBe('CL-' + code)
  expect(issue.action).not.toMatch(/backup/i)
})
test.each([
  [['run', 'does-not-exist'], 'Unknown preset: does-not-exist'],
  [['run'], 'Choose a preset, YAML path or --all'],
  [['run', 'interrupted-save', '--repeat', '500'], 'Repeat must be 1–100'],
  [['run', '--project', 'nothere', '--suite', 'x'], 'Project not found'],
  [['ci', '--sample', '--policy', 'banana'], 'Unknown CI policy'],
  [['run', 'interrupted-save', '--timeout', '1'], 'timeout:'],
] as const)('prints actionable text and structured failures for %j', (args, reason) => {
  const cwd = scratch()
  try {
    const plain = cli(cwd, ...args)
    expect(plain.status).toBe(2)
    expect(plain.stderr).toMatch(/CL-\d{4}/)
    expect(plain.stderr).toContain(reason)
    const json = cli(cwd, '--json', ...args)
    expect(json.status).toBe(2)
    expect(JSON.parse(json.stdout)).toMatchObject({
      detail: expect.stringContaining(reason),
      issue: { code: expect.stringMatching(/^CL-/) },
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
test('CI identifies missing trust only on the terminal and keeps summaries sanitized', () => {
  const cwd = scratch()
  try {
    const missing = cli(cwd, 'ci')
    expect(missing.status).toBe(2)
    expect(JSON.parse(missing.stdout)).toMatchObject({
      status: 'infrastructure',
      detail: 'Specify --directory, --origin and --suite, or choose --sample.',
    })
    for (const args of [[], ['--json']]) {
      const r = cli(
        cwd,
        ...args,
        'ci',
        '--directory',
        resolve('samples/field-notes'),
        '--origin',
        'http://127.0.0.1:9',
        '--suite',
        'tests/save.spec.ts',
      )
      expect(r.status).toBe(2)
      expect(JSON.parse(r.stdout)).toMatchObject({
        explanation: expect.stringContaining('CL-1014'),
        detail: expect.stringContaining('--trust'),
      })
      for (const f of ['results.json', 'summary.md'])
        expect(readFileSync(join(cwd, 'artifacts', f), 'utf8')).not.toMatch(
          /--trust|save\.spec|127\.0\.0|field-notes|"detail"/,
        )
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test.each([
  ['--json', 'ci', '--private=SENSITIVE_TOKEN'],
  ['ci', '--private=SENSITIVE_TOKEN'],
  ['ci', '--sample', 'SENSITIVE_TOKEN', '--json'],
])('CI rejects malformed arguments without echoing them (case %#)', (...args) => {
  const cwd = scratch()
  try {
    const result = cli(cwd, ...args)
    expect(result.status).toBe(2)
    expect(result.stderr + result.stdout).not.toContain('SENSITIVE_TOKEN')
    const detail = args.includes('--json') ? JSON.parse(result.stdout).detail : result.stderr
    expect(detail).toContain('ci --help')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('CI omits project validation details from stdout and all three summaries', () => {
  const cwd = scratch()
  try {
    const summary = join(cwd, 'job.md')
    const result = spawnSync(
      process.execPath,
      [
        resolve('packages/cli/main.ts'),
        'ci',
        '--directory',
        'PRIVATE_DIRECTORY',
        '--suite',
        'PRIVATE_FILE.spec.ts',
        '--origin',
        'http://localhost:8090',
        '--trust',
      ],
      {
        cwd,
        encoding: 'utf8',
        timeout: 15000,
        env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
      },
    )
    expect(result.status).toBe(2)
    const json = JSON.parse(result.stdout)
    expect(json).toMatchObject({
      status: 'infrastructure',
      code: 2,
      explanation: expect.stringMatching(/^CL-/),
    })
    expect(json).not.toHaveProperty('detail')
    expect(json).toEqual(JSON.parse(readFileSync(join(cwd, 'artifacts/results.json'), 'utf8')))
    const markdown = readFileSync(summary, 'utf8')
    expect(markdown).toEqual(readFileSync(join(cwd, 'artifacts/summary.md'), 'utf8'))
    expect(result.stdout + result.stderr + markdown).not.toMatch(/PRIVATE_|localhost|8090/)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('diagnostic detail is one bounded line without a filesystem path or parser excerpt', () => {
  expect(errorDetail(Error('reason\nprivate'))).toBe('reason')
  expect(errorDetail(Error('x'.repeat(400)))).toHaveLength(240)
  expect(errorDetail(new SyntaxError('private input'))).not.toContain('private')
  expect(
    errorDetail(Object.assign(Error("ENOENT: missing, open 'private'"), { path: 'private' })),
  ).toBe('ENOENT: missing')
})
test('registration, doctor and readiness disclose installed and accepted runner versions without importing code', async () => {
  const dir = scratch()
  const pkg = join(dir, 'node_modules', '@playwright', 'test')
  const db = store(join(dir, '.chaos-lens'))
  try {
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({ version: '1.66.1' }))
    for (const f of ['index.js', 'cli.js'])
      writeFileSync(join(pkg, f), 'throw Error("never import")')
    for (const f of ['playwright.config.ts', 'save.spec.ts', 'package.json'])
      writeFileSync(join(dir, f), '{}')
    const input = { ...notes(), directory: dir, suites: [{ id: 'save', file: 'save.spec.ts' }] }
    const preview = await projectManager(db).preview(input)
    const add = cli(
      dir,
      'projects',
      'add',
      'notes',
      '--directory',
      dir,
      '--origin',
      input.origin,
      '--suite',
      'save=save.spec.ts',
      '--trust',
    )
    expect(add.status).toBe(0)
    const doctor = cli(dir, 'doctor', '--project', 'notes', '--json')
    expect(doctor.status).toBe(2)
    expect(preview.status).toBe('INVALID')
    expect(JSON.parse(doctor.stdout).checks).toContainEqual(
      expect.objectContaining({ field: 'node', level: 'Ready' }),
    )
    for (const message of [
      add.stderr,
      JSON.parse(doctor.stdout).message,
      preview.checks?.find((x) => x.code === 'CL-1002')?.action,
    ]) {
      expect
        .soft(message)
        .toMatch(/1\.66\.1.*1\.64\.1, 1\.65\.2, 1\.66\.0.*npm i -D @playwright\/test@1\.66\.0/)
    }
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('names the format and range at the failing profile fields', () => {
  const dir = scratch(),
    db = store(dir)
  try {
    const latency = builtin('latency')
    expect(() => db.profiles.save({ ...latency, format: undefined, version: 1 })).toThrow(
      /format.*1.*version/,
    )
    expect(() => db.profiles.save({ ...latency, value: 5001 })).toThrow(/value.*1–5000/)
    expect(() => db.profiles.save({ ...builtin('viewport'), height: undefined })).toThrow(
      /height.*320–1600/,
    )
    writeFileSync(join(dir, 'bad.json'), JSON.stringify({ ...latency, value: 0 }))
    expect(cli(dir, 'profiles', 'import', 'bad.json').stderr).toMatch(/value.*1–5000/)
    expect(db.profiles.list()).toHaveLength(0)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
