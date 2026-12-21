import { rootStatus } from './probe.ts'
import { nodeProblem } from '../shared/runtime.ts'
import { inspectProject, installed, openProbePage } from './inspect.ts'
import { diagnostic, note, type Diagnostic } from '../shared/diagnostics.ts'
import { accessSync, constants } from 'node:fs'
import { dirname } from 'node:path'
import { readFileSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { isAbsolute, resolve } from 'node:path'
import { browserNames } from '../shared/compatibility.ts'
import { chromium, firefox, webkit } from 'playwright'
import type { Store } from '../storage/index.ts'
import { projectInput, projectSchema, type Project, type Availability } from '../shared/projects.ts'
import { compatibleVersion, verifiedVersions, RunnerMismatch } from '../shared/compatibility.ts'

import { directory, file } from './paths.ts'
export function loopback(origin: string) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname)
}
function approved(origin: string, env: Project['environment'], authorized: boolean) {
  let url: URL
  try {
    url = new URL(origin)
  } catch {
    throw Error('Enter an HTTP or HTTPS origin with a hostname.')
  }
  if (
    !/^https?:\/\/[^/@?#\\\s]+\/?$/i.test(origin) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw Error('Use only the origin without paths, credentials, queries or fragments.')
  if (env === 'LOCAL' && !loopback(origin))
    throw Error('Local development requires localhost, 127.0.0.1 or [::1].')
  if (env === 'STAGING') {
    if (!authorized)
      throw Error('Confirm authorization for this staging origin and synthetic test data.')
    if (url.protocol !== 'https:' && !loopback(origin))
      throw Error('Staging requires HTTPS except for loopback rehearsals.')
  }
  return url.origin
}
function validateFiles(p: Project) {
  if (!p.trusted || !isAbsolute(p.directory) || directory(p.directory) !== p.directory)
    throw Error('Confirm a trusted, accessible project directory.')
  if (approved(p.origin, p.environment, p.authorized) !== p.origin)
    throw Error('Re-register the approved application origin.')
  if (
    !p.suites.some((s) => s.id === p.selected) ||
    new Set(p.suites.map((s) => s.id)).size !== p.suites.length
  )
    throw Error('Choose a registered suite and give each suite a unique ID.')
  file(p.directory, 'package.json', 'package')
  const config = file(p.directory, p.config, 'Playwright configuration')
  for (const s of p.suites) file(p.directory, s.file, 'test suite')
  return config
}
export function resolveSuite(p: Project, id: string) {
  if (p.archived) throw Error('Restore this archived project first.')
  const config = validateFiles(p)
  const suite = p.suites.find((s) => s.id === id)
  if (!suite) throw Error('Select a registered suite for this project.')
  const spec = file(p.directory, suite.file, 'test suite')
  const require = createRequire(resolve(p.directory, 'package.json'))
  const expected = verifiedVersions.join(', ')
  let cli: string, entry: string, version: string, local: boolean
  try {
    const pkg = JSON.parse(readFileSync(require.resolve('@playwright/test/package.json'), 'utf8'))
    version = pkg.version
    local = compatibleVersion(version).local
    entry = require.resolve('@playwright/test')
    cli = require.resolve('@playwright/test/cli')
  } catch (e) {
    if (e instanceof RunnerMismatch) throw e
    throw Error('Install @playwright/test ' + expected + ' in the trusted project first.')
  }
  if (!local && p.browser.name !== 'chromium')
    throw Error('Use @playwright/test 1.66.0 with Firefox or WebKit.')
  const fingerprint = createHash('sha256')
    .update(readFileSync(config))
    .update('\0')
    .update(readFileSync(spec))
    .digest('hex')
  return { config, spec, cli, entry, version, fingerprint }
}
export function probeRoot(origin: string, signal?: AbortSignal) {
  return probe(origin, false, signal)
}

export function probeRun(project: Project, authorized: boolean, signal: AbortSignal) {
  const staging = project.environment === 'STAGING'
  if (!project.trusted || (staging && !(project.authorized && authorized)))
    throw Error('Confirm trust and authorization before contacting the project.')
  return probe(project.origin, staging, signal)
}

async function probe(origin: string, staging: boolean, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(3500)
  try {
    const url = new URL(approved(origin, staging ? 'STAGING' : 'LOCAL', staging))
    const status = await rootStatus(
      url,
      staging,
      signal ? AbortSignal.any([signal, timeout]) : timeout,
    )
    return {
      ok: status >= 200 && status < 300,
      message: 'Root probe returned HTTP ' + status + '. Serve a 2xx document without redirects.',
    }
  } catch {
    return {
      ok: false,
      message: timeout.aborted
        ? 'Root probe exceeded 3.5 seconds. Wait for the server to start and retry.'
        : 'The root probe failed. Check the approved origin and running server.',
    }
  }
}
export async function reachable(origin: string, signal?: AbortSignal) {
  return (await probeRoot(origin, signal)).ok
}
export async function diagnose(p?: Project, db?: Store): Promise<Availability> {
  const checks: Diagnostic[] = []
  const problem = nodeProblem(process.versions.node)
  checks.push(
    note(
      1015,
      problem ? 'Error' : 'Ready',
      'node',
      'Node ' + process.version,
      problem ?? 'Runtime meets the package minimum.',
      'Use Node 24.14.0 or newer on the 24.x line.',
    ),
  )
  if (problem) return { status: 'INVALID', message: problem, checks }
  let deferred = false
  try {
    if (p) {
      const found = inspectProject(p.directory)
      checks.push(
        note(
          1001,
          'Ready',
          'directory',
          'Package readable',
          found.manager + ' · ' + (found.name || 'Unnamed package'),
          'Review the config, dependencies and fixtures.',
        ),
      )
      if (!['npm', 'pnpm', 'yarn'].includes(found.manager))
        checks.push(
          note(
            1014,
            'Warning',
            'manager',
            'Package manager unverified',
            'Only standard Node module resolution is supported.',
            'Install dependencies using the reviewed lockfile.',
          ),
        )
      const entry = resolveSuite(p, p.selected)
      deferred = !compatibleVersion(entry.version).local
      if (deferred)
        checks.push(
          note(
            1003,
            'Warning',
            'browser',
            'Project browser check deferred',
            'The matching browser is checked at execution after trust.',
            'Install Chromium with the project runner and confirm by baseline.',
          ),
        )
      checks.push(
        note(
          1002,
          'Ready',
          'version',
          'Playwright Test ' + entry.version,
          'The installed runner matches the adapter policy.',
          'Keep the matching browser installed.',
        ),
      )
      checks.push(
        note(
          1004,
          'Information',
          'config',
          'Configuration and spec readable',
          'No developer code has been imported.',
          'Run a baseline to check runtime compatibility.',
        ),
      )
    }
    if (db) {
      accessSync(dirname(db.location), constants.R_OK | constants.W_OK)
      db.check()
      checks.push(
        note(
          1006,
          'Ready',
          'storage',
          'Local storage writable',
          'A transaction opened and rolled back.',
          'Keep a private backup.',
        ),
      )
    }
    const engine = p?.browser.name ?? 'chromium'
    if (!deferred) {
      const type = { chromium, firefox, webkit }[engine]
      const name = browserNames[engine]
      const invalid = (title: string, explanation: string, action: string): Availability => {
        checks.push(note(1003, 'Error', 'browser', title, explanation, action))
        return { status: 'INVALID', message: title + '. ' + action, checks }
      }
      if (!installed(type))
        return invalid(
          name + ' executable missing',
          'The matching browser was not found in the configured cache.',
          'Run npx --offline playwright install ' +
            engine +
            (engine === 'chromium' ? ' --only-shell' : '') +
            ' in the reviewed workspace.',
        )
      let stage = 'launch'
      try {
        const b = await type.launch({ timeout: 6000 })
        try {
          stage = 'first tab creation'
          const tab = await openProbePage(b)
          stage = 'shutdown'
          await tab.close()
        } finally {
          await b.close()
        }
      } catch {
        return invalid(
          name + ' failed during ' + stage,
          'The matching executable was found. No project test was run.',
          'Check OS dependencies and run node scripts/browser-probe.mjs ' +
            engine +
            ' from Chaos Lens.',
        )
      }
      checks.push(
        note(
          1003,
          'Ready',
          'browser',
          browserNames[engine] + ' available',
          'Browser opened and closed.',
          'Use a supported profile.',
        ),
      )
    }
    if (!p) return { status: 'READY', message: 'Chromium is available.', checks }
    if (p.environment === 'STAGING') {
      checks.push(
        note(
          1005,
          'Information',
          'origin',
          'Staging probe deferred',
          'No network probe was sent.',
          'Confirm authorization at review.',
        ),
      )
      return {
        status: 'UNCHECKED',
        message: 'Configuration checked. Staging is contacted only on an authorized run.',
        checks,
      }
    }
    const probe = await probeRoot(p.origin)
    if (probe.ok) {
      checks.push(
        note(
          1005,
          'Ready',
          'origin',
          'Root responded',
          'The local server returned a successful status.',
          'Verify the app with a baseline.',
        ),
      )
      if (deferred)
        return {
          status: 'UNCHECKED',
          message: 'Origin responded. Verify the matching project browser with a baseline.',
          checks,
        }
      return { status: 'READY', message: 'The local origin responded.', checks }
    }
    checks.push({ ...diagnostic('origin'), explanation: probe.message })
    return {
      status: 'UNAVAILABLE',
      message: probe.message,
      checks,
    }
  } catch (error) {
    const issue = diagnostic(error)
    if (error instanceof RunnerMismatch) issue.action = error.message
    checks.push(issue)
    return { status: 'INVALID', message: issue.title + '. ' + issue.action, checks }
  }
}
export function projectManager(db: Store) {
  const repo = db.projects
  function parse(input: unknown, previous?: Project) {
    const result = projectInput.safeParse(input)
    if (!result.success) {
      const issue = result.error.issues[0]
      throw Error(
        'Invalid project field ' +
          (issue.path.join('.') || 'configuration') +
          '. ' +
          (issue.path[0] === 'trusted'
            ? 'Review the local code and confirm trust.'
            : issue.message),
      )
    }
    const s = result.data
    if (previous && s.id !== previous.id) throw Error('A registered project ID cannot change.')
    const now = new Date().toISOString()
    const p = projectSchema.parse({
      ...s,
      directory: directory(s.directory),
      origin: approved(s.origin, s.environment, s.authorized),
      created: previous?.created ?? now,
      modified: now,
      lastRun: previous?.lastRun ?? null,
      revision: randomUUID(),
      archived: previous?.archived ?? false,
    })
    validateFiles(p)
    return p
  }
  return {
    list: () => ({ ...repo.inventory(), ...repo.history() }),
    get: repo.get,
    async preview(input: unknown) {
      try {
        const project = parse(input)
        if (repo.list().some((x) => x.id === project.id))
          throw Error('Duplicate project ID. Choose a different ID.')
        return await diagnose(project, db)
      } catch (error) {
        const issue = diagnostic(error)
        return { status: 'INVALID', message: issue.title + '. ' + issue.action, checks: [issue] }
      }
    },
    add(input: unknown) {
      const p = parse(input)
      repo.add(p)
      return p
    },
    edit(id: string, input: unknown, revision?: string) {
      const prev = repo.get(id)
      const p = parse(input, prev)
      repo.edit(p, revision ?? prev.revision)
      return p
    },
    archive(id: string, archived = true, revision?: string) {
      const p = repo.get(id)
      const next = { ...p, modified: new Date().toISOString(), archived, revision: randomUUID() }
      repo.edit(next, revision ?? p.revision)
      return next
    },
    select(id: string) {
      repo.select(id)
      return repo.get(id)
    },
    remove(id: string, revision?: string) {
      repo.remove(id, revision)
      return { removed: id }
    },
    validate(id: string) {
      return diagnose(repo.get(id), db)
    },
  }
}
