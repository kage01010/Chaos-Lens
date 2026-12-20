#!/usr/bin/env node
import { ciCommand, CiUsageError } from './ci.ts'
import { diagnostic, errorDetail } from '../shared/diagnostics.ts'
import release from '../../package.json' with { type: 'json' }
import { executeProject } from '../engine/registered.ts'
import { compareProjects, exitCode } from '../shared/project-comparison.ts'
import { projectCommands } from './projects.ts'
import { Command, CommanderError } from 'commander'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { styleText } from 'node:util'
import { minimizeRun } from '../engine/minimize.ts'
import { experiment } from '../engine/index.ts'
import {
  stringify,
  preset,
  presets,
  modeSchema,
  parseScenario,
  schema,
  type Scenario,
  type Mode,
} from '../scenarios/index.ts'
import { store } from '../storage/index.ts'
import { outcome, summary, compare } from '../shared/model.ts'
import { projectReport } from '../reporter/projects.ts'
import { report, regression } from '../reporter/index.ts'
import { config, saveConfig, type Settings } from '../engine/settings.ts'
import { playground } from '../../apps/playground/index.ts'

let inCi = false
const cli = new Command('chaos-lens')
  .description(
    'Compare trusted Playwright suites under browser disruptions or explore the playground.',
  )
  .addHelpText(
    'after',
    `
Check a registered project:
  npx --offline chaos-lens projects list
  npx --offline chaos-lens doctor --project notes
  npx --offline chaos-lens run --project notes --suite save --compare --profile offline

Try a local experiment:
  npx --offline chaos-lens run interrupted-save --mode buggy --pair
  npx --offline chaos-lens run interrupted-save --mode corrected
  npx --offline chaos-lens history

Run exits 0 for success, 1 for a mismatch, 2 for execution or usage errors and 130 for cancellation.
Strict CI also exits 3 for inconclusive comparisons. Other CI policies can exit 0 without a pass.
See docs/guides/cli.md for replay, reporting and automation.`,
  )
  .version(release.version)
  .exitOverride()
  .hook('preSubcommand', (_, command) => {
    inCi = command.name() === 'ci'
  })
  .option('--json', 'machine-readable output')
const json = () => !!cli.opts().json
const print = (obj: unknown) => console.log(json() ? JSON.stringify(obj) : obj)
const ctrl = new AbortController()
process.once('SIGINT', () => ctrl.abort())
process.once('SIGTERM', () => ctrl.abort())

async function serve(server: { close: () => Promise<void> }) {
  if (!ctrl.signal.aborted)
    await new Promise<void>((resolve) =>
      ctrl.signal.addEventListener('abort', () => resolve(), { once: true }),
    )
  await server.close()
}

let opened: { settings: Settings; db: ReturnType<typeof store> } | undefined
function workspace() {
  if (!opened) {
    const settings = config()
    opened = { settings, db: store(settings.directory) }
  }
  return opened
}
ciCommand(cli, ctrl.signal)
projectCommands(cli, () => workspace().db, json)
const profilesCommand = cli.command('profiles').description('Manage declarative browser profiles')
profilesCommand.command('list').action(() => {
  const { profiles, unreadable } = workspace().db.profiles.inventory()
  if (unreadable) console.error(unreadable, 'unreadable profiles excluded. Originals retained.')
  print(profiles)
})
profilesCommand
  .command('import <file>')
  .action((file) => print(workspace().db.profiles.save(JSON.parse(readFileSync(file, 'utf8')))))
profilesCommand
  .command('export <id> <file>')
  .action((id, file) =>
    save(file, JSON.stringify(workspace().db.profiles.get(id).definition, null, 2)),
  )

async function execute(s: Scenario, mode: Mode, baseline: boolean, viewport?: Settings) {
  const { settings, db } = workspace()
  if (!json())
    console.error(
      '\n' +
        styleText('magentaBright', 'CHAOS LENS') +
        '   ' +
        s.name +
        '  /  ' +
        mode +
        '  /  ' +
        (baseline ? 'baseline' : 'disrupted') +
        '  /  seed ' +
        s.seed +
        '  /  deadline ' +
        s.timeout +
        ' ms',
    )
  const result = await experiment(s, mode, {
    baseline,
    store: db,
    signal: ctrl.signal,
    settings: viewport ?? settings,
    notify: (e) => {
      if (!json() && e.track === 'State' && ['PREPARING', 'RUNNING'].includes(e.label))
        console.error('  ' + e.label.toLowerCase() + '…')
    },
  })
  db.prune(settings.retentionDays)
  if (!json()) {
    for (const a of result.checks)
      console.log(
        styleText(a.pass ? 'green' : 'red', a.pass ? '  ✓ ' : '  ✗ ') +
          a.target +
          '   expected ' +
          JSON.stringify(a.expected) +
          '   observed ' +
          JSON.stringify(a.actual),
      )
    console.log('  ' + outcome(result) + '   ' + result.duration + ' ms   ' + result.id)
    if (result.error) console.error(result.error.message)
  }
  process.exitCode = Math.max(
    Number(process.exitCode ?? 0),
    result.state === 'CANCELLED' ? 130 : result.error ? 2 : outcome(result) === 'FAIL' ? 1 : 0,
  )
  return result
}
cli
  .command('init')
  .description('Create chaos-lens.json')
  .action(() => {
    print(saveConfig({}, true))
  })
cli
  .command('scenarios')
  .description('Explore the bundled scenarios')
  .command('list')
  .description('List preset IDs, fixtures and expected behavior')
  .action(() => {
    const rows = presets.map((id) => ({
      id,
      fixture: preset(id).fixture,
      description: preset(id).description,
    }))
    if (json()) print(rows)
    else console.table(rows)
  })
cli
  .command('run [scenario]')
  .description('Run a playground preset, YAML file or a registered project')
  .option('--project <id>', 'registered project ID')
  .option('--suite <id>', 'registered spec alias')
  .option('--custom <id>', 'stored profile ID')
  .option('--profile <id>', 'latency, offline, download, upload, cpu or viewport')
  .option('--compare', 'run baseline then disrupted on the selected project')
  .option('--disrupted', 'run only the selected profile')
  .option('--authorized', 'confirm staging authorization and synthetic data for this run')
  .option('--summary-only', 'omit project request events')
  .option('--all', 'all presets')
  .option('--mode <mode>', 'buggy or corrected')
  .option('--seed <integer>', 'override seed', Number)
  .option('--timeout <ms>', 'experiment deadline', Number)
  .option('--repeat <n>', 'repeat 1–100 times', Number, 1)
  .option('--baseline', 'disable conditions for this run')
  .option('--pair', 'run baseline then disrupted, using the same implementation')
  .action(async (id, o) => {
    if (o.project) {
      if (
        id ||
        (o.custom && o.profile) ||
        o.all ||
        o.mode ||
        o.seed !== undefined ||
        o.repeat !== 1 ||
        o.pair ||
        [o.baseline, o.compare, o.disrupted].filter(Boolean).length > 1
      )
        throw Error('Choose one project execution mode without playground options.')
      const mode = o.baseline ? 'baseline' : o.disrupted ? 'disrupted' : 'compare'
      const runs = await executeProject(
        workspace().db,
        {
          project: o.project,
          suite: o.suite,
          mode,
          profile: o.profile,
          custom: o.custom,
          timeout: o.timeout,
          authorized: o.authorized,
          details: o.summaryOnly ? false : undefined,
        },
        ctrl.signal,
        (p) => {
          if (!json()) console.error('  ' + p.mode + '  ·  ' + p.label)
        },
      )
      const comparison = runs.length === 2 ? compareProjects(runs[0], runs[1]) : undefined
      process.exitCode = exitCode(runs)
      if (json()) print({ runs, comparison })
      else {
        for (const r of runs) {
          console.log(
            [r.environment, r.name, r.suite, r.mode, r.profile, r.outcome, r.duration + ' ms', r.id]
              .filter(Boolean)
              .join('  ·  '),
          )
          if (r.outcome !== 'PASSED') console.error(r.message)
        }
        if (comparison) console.log(comparison.outcome + '  ·  ' + comparison.explanation)
      }
      return
    }
    if (
      o.custom ||
      o.compare ||
      o.disrupted ||
      o.suite ||
      o.profile ||
      o.authorized ||
      o.summaryOnly
    )
      throw Error('Use --project with registered suite options.')
    if (!!id === !!o.all) throw Error('Choose a preset, YAML path or --all')
    if (!Number.isInteger(o.repeat) || o.repeat < 1 || o.repeat > 100)
      throw Error('Repeat must be 1–100')
    if (o.pair && o.baseline) throw Error('Choose --baseline or --pair')
    const { settings } = workspace()
    const results: ReturnType<typeof summary>[] = []
    for (const key of o.all ? presets : [id]) {
      const source = /[.]ya?ml$/i.test(key)
        ? parseScenario(readFileSync(key, 'utf8'), settings.timeout)
        : preset(key, settings.timeout)
      const s = schema.parse({
        ...source,
        seed: o.seed ?? source.seed,
        timeout: o.timeout ?? source.timeout,
      })
      for (let n = 0; n < o.repeat && !ctrl.signal.aborted; n++)
        for (const baseline of o.pair ? [true, false] : [!!o.baseline]) {
          if (ctrl.signal.aborted) break
          results.push(
            summary(await execute(s, modeSchema.parse(o.mode ?? settings.mode), baseline)),
          )
        }
    }
    if (json()) print(results)
    else if (results.length > 1)
      console.log(
        ['PASS', 'FAIL', 'ERROR', 'CANCELLED']
          .map((v) => v + ' ' + results.filter((r) => outcome(r) === v).length)
          .join('   '),
      )
  })
cli
  .command('history')
  .description('List stored runs, newest first')
  .option('--project <id>', 'show a registered project instead of playground records')
  .action((o) => {
    if (o.project) {
      const repo = workspace().db.projects
      repo.get(o.project)
      const { runs, unreadable } = repo.history(o.project)
      if (unreadable.length) console.error('Skipped corrupt results · ' + unreadable.join(', '))
      if (json()) print(runs)
      else
        console.table(
          runs.map(({ id, suite, mode, profile, outcome, duration }) => ({
            id,
            suite,
            mode,
            profile,
            outcome,
            duration,
          })),
        )
      return
    }
    const { runs, unreadable } = workspace().db.history()
    if (unreadable.length) console.error('Skipped corrupt results · ' + unreadable.join(', '))
    const rows = runs.map((r) => ({
      id: r.id,
      name: r.scenario.name,
      mode: r.mode,
      baseline: r.baseline,
      seed: r.scenario.seed,
      outcome: outcome(r),
      ms: r.duration,
    }))
    if (json()) print(rows)
    else console.table(rows)
  })
cli
  .command('replay <id>')
  .description('Repeat a stored run with its original conditions and viewport')
  .option('--mode <mode>', 'override the recorded implementation with buggy or corrected')
  .action(async (id, o) => {
    const { settings, db } = workspace()
    const r = db.get(id)
    const result = await execute(r.scenario, modeSchema.parse(o.mode ?? r.mode), r.baseline, {
      ...settings,
      width: r.environment.width,
      height: r.environment.height,
    })
    if (json()) print(summary(result))
  })
cli
  .command('compare <first> <second>')
  .description('Compare assertions, recovery and duration of two run IDs')
  .action((a, b) => {
    const { db } = workspace()
    const result = db.projects.hasRun(a)
      ? compareProjects(db.projects.run(a), db.projects.run(b))
      : compare(db.get(a), db.get(b))
    if (json()) print(result)
    else console.dir(result, { depth: null })
  })
function save(path: string, content: string) {
  writeFileSync(path, content, { flag: 'wx' })
  print({ path })
}
cli
  .command('report <id>')
  .description('Write an offline report to the configured storage directory')
  .option('--format <format>', 'html, md, json', 'html')
  .option('--with <id>', 'include a compatible baseline or disrupted project run')
  .action((id, o) => {
    const { settings, db } = workspace()
    if (db.projects.hasRun(id)) {
      const r = db.projects.run(id)
      save(
        join(settings.directory, r.id + (o.with ? '-comparison' : '') + '.' + o.format),
        projectReport(db, id, o.format, o.with),
      )
      return
    }
    if (o.with) throw Error('--with requires a project run')
    const r = db.get(id)
    save(join(settings.directory, r.id + '.' + o.format), report(r, o.format, db.list()))
  })
cli
  .command('export <id>')
  .description('Write a Playwright test for a completed run under regressions/')
  .option('--format <format>', 'playwright', 'playwright')
  .action((id, o) => {
    if (o.format !== 'playwright') throw Error('Only playwright is supported')
    const r = workspace().db.get(id)
    const code = regression(r)
    mkdirSync('regressions', { recursive: true })
    save(join('regressions', r.id + '.spec.ts'), code)
  })
cli
  .command('minimize <id>')
  .description('Reduce a reproducible local failure')
  .option('--budget <trials>', 'candidate limit (1–24)', Number, 24)
  .action(async (id, opts) => {
    const { settings, db } = workspace()
    const source = db.get(id)
    const path = join(settings.directory, source.id + '.min.yaml')
    const traces = join(settings.directory, source.id + '.min-traces')
    if (existsSync(path) || existsSync(traces))
      throw Error('Reduction output exists. Replay the source or move the existing output first.')
    const result = await minimizeRun(
      source,
      async (s, mode, baseline) => {
        ctrl.signal.throwIfAborted()
        const run = await experiment(s, mode, {
          baseline,
          signal: ctrl.signal,
          settings: { ...source.environment, screenshots: false },
        })
        ctrl.signal.throwIfAborted()
        if (run.error && run.error.kind !== 'configuration') throw Error(run.error.message)
        return run
      },
      {
        budget: opts.budget,
        retain: (record) => {
          if (record.trial === 0) mkdirSync(traces)
          const tracePath = join(traces, String(record.trial).padStart(2, '0') + '.json')
          writeFileSync(
            tracePath,
            JSON.stringify({ sourceId: source.id, ...record }, null, 2) + '\n',
            { flag: 'wx' },
          )
          if (!json())
            console.error('  ' + record.trial + ' / ' + opts.budget + '   ' + record.change)
        },
      },
    )
    writeFileSync(path, stringify(result.scenario), { flag: 'wx' })
    print({
      path,
      traces,
      trials: result.trials,
      removed: result.removed,
      shortened: result.shortened,
    })
  })
cli
  .command('delete <id>')
  .description('Remove one stored run and screenshot, keeping exported files')
  .action((id) =>
    print({
      removed: workspace().db.projects.hasRun(id)
        ? workspace().db.projects.deleteRun(id)
        : workspace().db.remove(id),
    }),
  )
cli
  .command('playground')
  .description('Serve the interactive fixtures on 127.0.0.1')
  .option('--port <port>', 'loopback port', Number, 4174)
  .action(async (o) => {
    const server = await playground(o.port)
    print({ url: server.url })
    await serve(server)
  })
cli
  .command('dashboard')
  .description('Serve the built dashboard, API and playground on loopback')
  .option('--port <port>', 'loopback port', Number, 4173)
  .action(async (o) => {
    const { dashboard } = await import('../../apps/server/index.ts')
    const { db, settings } = workspace()
    if (!json())
      console.error(
        'First run? Check prerequisites with chaos-lens doctor. Install the test browser with npx playwright@1.66.0 install chromium --only-shell.',
      )
    const server = await dashboard(db, o.port, settings)
    if (json()) print({ url: server.url })
    else console.log('Chaos Lens  ' + server.url + '   Ctrl+C to stop')
    await serve(server)
  })
try {
  await cli.parseAsync(process.argv.length === 2 ? [...process.argv, 'dashboard'] : process.argv)
} catch (e) {
  if (!(e instanceof CommanderError && e.exitCode === 0)) {
    const issue = diagnostic(e)
    const detail = !inCi
      ? errorDetail(e)
      : e instanceof CiUsageError
        ? e.message
        : e instanceof CommanderError
          ? 'Invalid CI arguments. Run chaos-lens ci --help.'
          : 'Check the temporary directory and summary output permissions.'
    const message =
      !inCi && e instanceof CommanderError
        ? e.message
        : issue.code + ' · ' + issue.title + '. ' + issue.action
    if (json() || process.argv.includes('--json'))
      console.log(JSON.stringify({ error: message, issue, detail }))
    else if (inCi || !(e instanceof CommanderError))
      console.error('Chaos Lens · ' + message + ' ' + detail)
    process.exitCode = ctrl.signal.aborted ? 130 : 2
  }
} finally {
  opened?.db.close()
}
