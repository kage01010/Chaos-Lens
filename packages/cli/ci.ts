import { browserHelp } from '../shared/compatibility.ts'
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { start } from '../../samples/field-notes/server.mjs'
import { projectManager } from '../engine/projects.ts'
import { executeProject, outcomeMessages } from '../engine/registered.ts'
import { store } from '../storage/index.ts'
import { compareProjects } from '../shared/project-comparison.ts'
import type { ProjectRun } from '../shared/projects.ts'
import { diagnostic } from '../shared/diagnostics.ts'
import type { Command } from 'commander'

// Only literal usage guidance can be copied into public CI logs.
export class CiUsageError extends Error {}

export function ciResult(runs: ProjectRun[], policy: string) {
  const pair = runs.length === 2 ? compareProjects(runs[0], runs[1]) : undefined
  const bad = runs.find(
    (r) => !['PASSED', 'ASSERTION_FAILED', 'BASELINE_FAILED', 'INCONCLUSIVE'].includes(r.outcome),
  )
  const status =
    bad?.outcome === 'CANCELLED'
      ? 'cancelled'
      : bad || !runs.length
        ? 'infrastructure'
        : pair?.outcome === 'PASSED'
          ? 'success'
          : pair?.outcome === 'ASSERTION_FAILED'
            ? 'assertion'
            : 'inconclusive'
  const code =
    status === 'cancelled'
      ? 130
      : status === 'infrastructure'
        ? 2
        : status === 'success' || policy === 'report-only'
          ? 0
          : status === 'assertion' ||
              (policy === 'assertions' &&
                runs.some(
                  (r) => r.outcome === 'BASELINE_FAILED' || r.outcome === 'ASSERTION_FAILED',
                ))
            ? 1
            : policy === 'strict'
              ? 3
              : 0
  return {
    status,
    code,
    policy,
    explanation: bad
      ? outcomeMessages[bad.outcome]
      : (pair?.explanation ?? 'No complete comparison.'),
    runs: runs.map((r) => ({
      mode: r.mode,
      profile: r.profile,
      outcome: r.outcome,
      durationMs: r.duration,
      checks: r.checks.length,
      failed: r.checks.filter((c) => !c.pass).length,
      browser: r.browser,
      playwright: r.playwright,
    })),
  }
}

export function ciCommand(cli: Command, signal: AbortSignal) {
  cli
    .command('ci')
    // Commander normally echoes invalid arguments before the top-level catch.
    .configureOutput({ writeErr: () => {} })
    .description('Run one isolated comparison and write summary-only artifacts')
    .option('--sample', 'start the bundled Field Notes app')
    .option('--directory <path>')
    .option('--origin <origin>')
    .option('--suite <file>')
    .option('--config <file>', 'relative configuration', 'playwright.config.ts')
    .option('--trust', 'I reviewed this local suite')
    .option('--profile <id>', 'built-in condition', 'offline')
    .option('--browser <engine>', browserHelp, 'chromium')
    .option('--timeout <ms>', 'per run deadline', Number, 45000)
    .option('--output <path>', 'artifact directory', 'artifacts')
    .option('--policy <policy>', 'strict, assertions or report-only', 'strict')
    .action(async (o) => {
      if (!['strict', 'assertions', 'report-only'].includes(o.policy))
        throw new CiUsageError('Unknown CI policy.')
      const root = mkdtempSync(join(tmpdir(), 'lens-ci-'))
      let db: ReturnType<typeof store> | undefined,
        app: Awaited<ReturnType<typeof start>> | undefined
      let result, detail: string | undefined
      try {
        db = store(root)
        if (o.sample && (o.directory || o.origin || o.suite))
          throw new CiUsageError('Choose the sample or an existing suite.')
        if (!o.sample && (!o.directory || !o.origin || !o.suite))
          throw new CiUsageError('Specify --directory, --origin and --suite, or choose --sample.')
        if (!o.sample && !o.trust)
          throw new CiUsageError('Review the local code and confirm trust with --trust.')
        if (o.sample) app = await start(0)
        const ext = import.meta.url.endsWith('.ts') ? 'ts' : 'js'
        projectManager(db).add({
          id: 'ci',
          name: 'CI',
          environment: 'LOCAL',
          trusted: app ? true : o.trust,
          directory: app
            ? fileURLToPath(new URL('../../samples/field-notes/', import.meta.url))
            : resolve(o.directory),
          origin: app?.origin ?? o.origin,
          config: app ? 'playwright.config.' + ext : o.config,
          suites: [{ id: 'suite', file: app ? 'tests/save.spec.' + ext : o.suite }],
          selected: 'suite',
          details: false,
          timeout: o.timeout,
          browser: { name: o.browser, width: 1280, height: 800 },
        })
        const runs = await executeProject(
          db,
          { project: 'ci', profile: o.profile, mode: 'compare', details: false },
          signal,
        )
        result = ciResult(runs, o.policy)
      } catch (error) {
        const issue = diagnostic(error)
        if (error instanceof CiUsageError) detail = error.message
        result = {
          ...ciResult([], o.policy),
          explanation: issue.code + ' · ' + issue.title + '. ' + issue.action,
        }
      } finally {
        try {
          await app?.close()
        } finally {
          db?.close()
          rmSync(root, { recursive: true, force: true, maxRetries: 3 })
        }
      }
      const json = JSON.stringify(result)
      const markdown = [
        '## Chaos Lens · ' + result.status,
        '',
        result.explanation,
        '',
        '| Run | Result | Checks | Failed | Duration |',
        '| --- | --- | ---: | ---: | ---: |',
        ...result.runs.map(
          (r) =>
            '| ' + [r.mode, r.outcome, r.checks, r.failed, r.durationMs + ' ms'].join(' | ') + ' |',
        ),
        '',
        'Policy **' + o.policy + '** · Exit ' + result.code,
        '',
      ].join('\n')
      mkdirSync(o.output, { recursive: true })
      writeFileSync(join(o.output, 'results.json'), json + '\n')
      writeFileSync(join(o.output, 'summary.md'), markdown)
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
      console.log(detail ? JSON.stringify({ ...result, detail }) : json)
      process.exitCode = result.code
    })
}
