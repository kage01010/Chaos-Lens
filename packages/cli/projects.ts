import { browserHelp, runnerWarning } from '../shared/compatibility.ts'
import { inspectProject, installedRunner } from '../engine/inspect.ts'
import type { Command } from 'commander'
import type { Store } from '../storage/index.ts'
import { diagnose, projectManager } from '../engine/projects.ts'
import { resolve } from 'node:path'

export function projectCommands(cli: Command, db: () => Store, json: () => boolean) {
  const manager = () => projectManager(db())
  const display = (value: unknown) =>
    json() ? console.log(JSON.stringify(value)) : console.dir(value, { depth: null })
  const group = cli
    .command('projects')
    .description('Register trusted local Playwright projects and manage their history')
  group
    .command('inspect <directory>')
    .description('Read package metadata without executing project code')
    .action((dir) => {
      display(inspectProject(dir))
    })
  group
    .command('list')
    .description('List registrations and the active project')
    .action(() => {
      const { projects, active, unreadableProjects } = manager().list()
      if (unreadableProjects)
        console.error(unreadableProjects, 'unreadable registrations excluded. Originals retained.')
      if (json()) display({ projects, active })
      else
        console.table(
          projects.map((p) => ({
            id: p.id,
            environment: p.environment,
            name: p.name,
            suite: p.selected,
            active: p.id === active,
            archived: p.archived,
            last: p.lastRun,
          })),
        )
    })
  for (const action of ['add', 'edit']) {
    group
      .command(action + ' <id>')
      .description(
        action === 'add'
          ? 'Register reviewed code. No project files are changed.'
          : 'Replace a registration with the supplied settings',
      )
      .requiredOption('--directory <path>', 'trusted application directory')
      .requiredOption('--origin <origin>', 'approved HTTP(S) origin')
      .option('--name <name>')
      .option('--description <text>')
      .option('--environment <environment>', 'LOCAL or STAGING', 'LOCAL')
      .option('--config <file>', 'relative Playwright config', 'playwright.config.ts')
      .requiredOption('--suite <id=file...>', 'one or more suite aliases and relative files')
      .option('--browser <name>', browserHelp, 'chromium')
      .option('--commit <sha>', 'public commit ID')
      .option('--release <name>', 'public release label')
      .option('--version-label <label>')
      .option('--timeout <ms>', 'experiment budget', Number)
      .option('--retention <days>', 'zero disables automatic pruning', Number)
      .option('--no-details', 'omit per-request metadata')
      .option('--trust', 'I reviewed and trust this test code')
      .option('--authorized', 'I have staging authorization and use synthetic data')
      .action((id: string, o) => {
        if (!o.trust) throw Error('Review the local code and confirm trust with --trust.')
        const suites = (o.suite as string[]).map((value) => {
          const i = value.indexOf('=')
          if (i < 1) throw Error('Use --suite editor=tests/editor.spec.ts')
          return { id: value.slice(0, i), file: value.slice(i + 1) }
        })
        const input = {
          id,
          browser: { name: o.browser, width: 1280, height: 800 },
          name: o.name ?? id,
          description: o.description,
          directory: resolve(o.directory),
          environment: o.environment,
          origin: o.origin,
          config: o.config,
          suites,
          selected: suites[0].id,
          version: o.versionLabel,
          commit: o.commit,
          release: o.release,
          timeout: o.timeout,
          retentionDays: o.retention,
          details: o.details,
          trusted: o.trust,
          authorized: o.authorized,
        }
        const project = action === 'add' ? manager().add(input) : manager().edit(id, input)
        const warning = runnerWarning(installedRunner(project.directory))
        if (warning) console.error('CL-1002 · ' + warning)
        display(project)
      })
  }
  for (const name of ['show', 'select', 'archive', 'restore', 'validate'] as const)
    group
      .command(name + ' <id>')
      .description(name + ' a registered project')
      .action(async (id: string) => {
        const m = manager()
        const r =
          name === 'show'
            ? m.get(id)
            : name === 'validate'
              ? await m.validate(id)
              : name === 'select'
                ? m.select(id)
                : m.archive(id, name === 'archive')
        if ('status' in r && ['INVALID', 'UNAVAILABLE'].includes(r.status)) process.exitCode = 2
        display(r)
      })
  group
    .command('remove <id>')
    .description('Permanently delete registration and project history')
    .requiredOption('--confirm', 'delete this project and all stored runs')
    .action((id: string) => display(manager().remove(id)))
  cli
    .command('doctor')
    .description(
      'Check Node, Chromium and optionally a registered project without staging requests',
    )
    .option('--project <id>')
    .action(async (o) => {
      const result = await diagnose(o.project ? manager().get(o.project) : undefined, db())
      if (['INVALID', 'UNAVAILABLE'].includes(result.status)) process.exitCode = 2
      display({ node: process.version, ...result })
    })
  cli
    .command('suites')
    .description('Registered spec files')
    .command('list')
    .requiredOption('--project <id>')
    .description('List approved reliability suites')
    .action((o) => display(manager().get(o.project).suites))
}
