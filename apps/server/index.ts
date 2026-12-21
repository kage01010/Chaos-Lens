import { customSchema, InvalidProfile } from '../../packages/shared/custom.ts'
import { realpathSync } from 'node:fs'
import { parse, resolve, sep } from 'node:path'
import { projectInput } from '../../packages/shared/projects.ts'
import { directory } from '../../packages/engine/paths.ts'
import { diagnostic } from '../../packages/shared/diagnostics.ts'
import { inspectProject } from '../../packages/engine/inspect.ts'
import { start as startSample } from '../../samples/field-notes/server.mjs'
import { randomUUID } from 'node:crypto'
import Fastify, { type FastifyReply } from 'fastify'
import assets from '@fastify/static'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { z } from 'zod'
import { playground } from '../playground/index.ts'
import { projectManager } from '../../packages/engine/projects.ts'
import { executeProject } from '../../packages/engine/registered.ts'
import { experiment } from '../../packages/engine/index.ts'
import { config, saveConfig, settings } from '../../packages/engine/settings.ts'
import {
  parseScenario,
  preset,
  presets,
  stringify,
  modeSchema,
} from '../../packages/scenarios/index.ts'
import { projectReport } from '../../packages/reporter/projects.ts'
import { report, regression } from '../../packages/reporter/index.ts'
import type { Store } from '../../packages/storage/index.ts'

// Keep reflected project fields as JSON data even if a client embeds the response.
function sendJson(reply: FastifyReply, data: object) {
  const json = JSON.stringify(data)
    .replace(/&/g, '\\u0026')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
  return reply.type('application/json; charset=utf-8').send(json)
}

const request = z
  .strictObject({
    repeat: z.int().min(1).max(10).default(1),
    yaml: z.string().optional(),
    replay: z.uuid().optional(),
    mode: modeSchema.optional(),
    baseline: z.boolean().optional(),
  })
  .refine(
    (o) => (o.yaml !== undefined) !== (o.replay !== undefined),
    'Specify exactly one of yaml or replay',
  )
export async function dashboard(
  db: Store,
  port = 4173,
  initialSettings = config(),
  options: { preferences?: string; samplePort?: number } = {},
) {
  const root = fileURLToPath(new URL('../dashboard/dist', import.meta.url))
  if (!existsSync(root)) throw Error('Build the dashboard first with pnpm build')
  const api = Fastify({ http2: false, bodyLimit: 128 * 1024, forceCloseConnections: true })
  let prefs = initialSettings
  let clock: { batch: string; start: number; timeout: number } | undefined
  let closing: Promise<void> | undefined
  let current: AbortController | undefined, active: Promise<unknown> | undefined
  let progress = ''
  let sample: ReturnType<typeof startSample> | undefined
  // One local dashboard, one budget. Client-controlled headers cannot reset it.
  let tokens = 8
  let lastRefill = performance.now()
  async function limitSetup(_: unknown, reply: FastifyReply) {
    const now = performance.now()
    tokens = Math.min(8, tokens + (now - lastRefill) / 1000)
    lastRefill = now
    if (tokens < 1)
      return reply
        .header('Retry-After', '1')
        .code(429)
        .send({ message: 'Please retry setup in a second.' })
    tokens--
  }
  const workspace = realpathSync(process.cwd())
  const sampleRoot = fileURLToPath(new URL('../../samples/field-notes/', import.meta.url))
  const canonical = realpathSync(sampleRoot)
  // Browser requests may select projects in the launch directory. Elsewhere,
  // allow only the bundled sample or exact roots registered locally by CLI.
  function selectDirectory(input: string) {
    if (/^[/\\]{2}/.test(input)) throw Error('Use a local project directory.')
    const path = resolve(input)
    if (path === resolve(sampleRoot)) return canonical
    if (
      workspace !== parse(workspace).root &&
      (path === workspace || path.startsWith(workspace + sep))
    ) {
      const real = realpathSync(path)
      if (real === workspace) return workspace
      if (real.startsWith(workspace + sep)) return directory(real)
    }
    const saved = db.projects
      .list()
      .find((project) => project.directory === path && !project.archived)
    if (saved && directory(saved.directory) === saved.directory) return saved.directory
    throw Error('Choose a project directory under the dashboard workspace or register it by CLI.')
  }
  function dashboardProject(input: unknown) {
    const { directory: requested, ...fields } = projectInput.parse(input)
    return { ...fields, directory: selectDirectory(requested) }
  }
  const preview = await playground()
  try {
    api.addHook('onRequest', async (req, reply) => {
      const origin = 'http://' + req.host
      if (
        req.hostname !== '127.0.0.1' ||
        (req.headers.origin && req.headers.origin !== origin) ||
        (req.method !== 'GET' && req.headers['x-chaos-lens'] !== 'local')
      )
        return reply.code(403).send({ message: 'Local dashboard only' })
      reply
        .header(
          'Content-Security-Policy',
          "default-src 'self'; frame-src " +
            preview.url +
            "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
        )
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
    })
    api.setErrorHandler((error, req, reply) => {
      if (error instanceof Error && /^(Project|Profile) changed/.test(error.message))
        return reply
          .code(409)
          .send({ message: 'The saved item changed. Reload and review the latest version.' })
      const issue = diagnostic(error)
      const operation = req.routeOptions.url?.replace('/api/', '').split('/')[0] ?? 'operation'
      const hint =
        error instanceof InvalidProfile || (error instanceof Error && operation === 'validate')
          ? error.message.slice(0, 200)
          : issue.action
      return reply.code(400).send({
        message:
          issue.code +
          ' · ' +
          operation +
          ' · ' +
          issue.title +
          '. ' +
          hint +
          ' Review existing history before retrying.',
        issue,
      })
    })
    const manager = projectManager(db)
    const idOf = (req: { params: unknown }) => z.object({ id: z.string() }).parse(req.params).id
    api.get('/theme.js', (_, reply) =>
      reply
        .type('text/javascript')
        .send(
          'document.documentElement.dataset.theme=' +
            JSON.stringify(prefs.appearance) +
            ";const scheme=matchMedia('(prefers-color-scheme:light)');function sync(){document.documentElement.toggleAttribute('data-light',scheme.matches)}sync();scheme.addEventListener('change',sync)",
        ),
    )
    api.post('/api/inspect', { onRequest: limitSetup }, (req) =>
      inspectProject(selectDirectory(z.string().trim().min(1).max(1024).parse(req.body))),
    )
    api.post('/api/readiness', { onRequest: limitSetup }, (req) =>
      manager.preview(dashboardProject(req.body)),
    )
    api.post('/api/sample', { onRequest: limitSetup }, async () => {
      // Never lose the handle to a listening server if registration lookup fails.
      const projects = db.projects.list()
      sample ??= startSample(options.samplePort ?? 4399).catch((error) => {
        sample = undefined
        throw error
      })
      const app = await sample
      return {
        origin: app.origin,
        directory: sampleRoot,
        existing: projects.find(
          (p) => p.directory === canonical && p.origin === app.origin && p.environment === 'LOCAL',
        )?.id,
        extension: import.meta.url.endsWith('.ts') ? 'ts' : 'js',
      }
    })
    api.get('/api/profiles', (req) =>
      (req.query as { inventory?: string }).inventory === '1'
        ? db.profiles.inventory()
        : db.profiles.list(),
    )
    api.post('/api/profiles', (req) => db.profiles.save(req.body))
    const prior = z.strictObject({ definition: customSchema, archived: z.boolean() })
    api.put('/api/profiles/:id', (req) => {
      const { input, previous } = z
        .strictObject({ input: z.unknown(), previous: prior })
        .parse(req.body)
      return db.profiles.save(input, idOf(req), previous)
    })
    api.post('/api/profiles/:id/archive', (req) => {
      const { archived, previous } = z
        .strictObject({ archived: z.boolean(), previous: prior })
        .parse(req.body)
      return db.profiles.archive(idOf(req), archived, previous)
    })
    api.delete('/api/profiles/:id', (req) => db.profiles.remove(idOf(req), prior.parse(req.body)))
    const revisionOf = (req: { body: unknown }) =>
      z.strictObject({ revision: z.uuid() }).parse(req.body).revision
    api.get('/api/projects', () => manager.list())
    api.post('/api/projects', { onRequest: limitSetup }, (req, reply) =>
      sendJson(reply, manager.add(dashboardProject(req.body))),
    )
    api.put('/api/projects/:id', { onRequest: limitSetup }, (req, reply) => {
      if (current)
        return reply.code(409).send({ message: 'Wait for the active run before editing.' })
      const data = z.strictObject({ input: z.unknown(), revision: z.uuid() }).parse(req.body)
      return sendJson(reply, manager.edit(idOf(req), dashboardProject(data.input), data.revision))
    })
    api.post('/api/projects/:id/:action', async (req, reply) => {
      const id = idOf(req)
      const { action } = z
        .object({ action: z.enum(['archive', 'restore', 'select', 'validate']) })
        .parse(req.params)
      if (action === 'validate') {
        await limitSetup(req, reply)
        if (reply.sent) return reply
        return manager.validate(id)
      }
      if (action === 'select') return manager.select(id)
      if (current)
        return reply.code(409).send({ message: 'Wait for the active run before archiving.' })
      return manager.archive(id, action === 'archive', revisionOf(req))
    })
    api.delete('/api/projects/:id', (req, reply) => {
      if (current)
        return reply
          .code(409)
          .send({ message: 'Wait for the active run before removing a project.' })
      return manager.remove(idOf(req), revisionOf(req))
    })
    api.get('/api/project-runs/:id', (req) => db.projects.run(idOf(req)))
    api.delete('/api/project-runs/:id', (req) => ({ removed: db.projects.deleteRun(idOf(req)) }))
    api.post('/api/project-runs', async (req, reply) => {
      if (closing || current) return reply.code(409).send({ message: 'Dashboard busy or closing.' })
      const batch = randomUUID()
      current = new AbortController()
      try {
        const job = executeProject(
          db,
          req.body,
          current.signal,
          ({ mode, label, start, timeout }) => {
            clock = { batch, start, timeout }
            progress = mode + ' · ' + label
          },
          batch,
        )
        active = job
        const results = await job
        return { ids: results.map((r) => r.id) }
      } finally {
        current = undefined
        clock = undefined
        progress = ''
        active = undefined
      }
    })
    api.get('/api/project-reports/:id/:format', (req, reply) => {
      const { id, format } = z
        .object({ id: z.uuid(), format: z.enum(['md', 'html', 'json']) })
        .parse(req.params)
      const { peer } = z.object({ peer: z.uuid().optional() }).parse(req.query)
      const report = projectReport(db, id, format, peer)
      return reply
        .header(
          'Content-Disposition',
          'attachment; filename="' + id + (peer ? '-comparison' : '') + '.' + format + '"',
        )
        .type('application/octet-stream')
        .send(report)
    })
    api.get('/api/info', () => ({
      location: db.location,
      settings: prefs,
      preview: preview.url,
      presets: presets.map((id) => {
        const scenario = preset(id, prefs.timeout)
        return { id, scenario, yaml: stringify(scenario) }
      }),
    }))
    api.get('/api/runs', () => ({
      ...db.history(),
      progress,
      clock: clock
        ? {
            batch: clock.batch,
            elapsed: Math.round(performance.now() - clock.start),
            timeout: clock.timeout,
          }
        : null,
    }))
    api.get('/api/runs/:id', (r) => db.get((r.params as { id: string }).id))
    api.delete('/api/runs/:id', (r) => ({ removed: db.remove((r.params as { id: string }).id) }))
    api.post('/api/validate', (r) =>
      parseScenario(z.string().parse((r.body as { yaml: string }).yaml), prefs.timeout),
    )
    api.post('/api/settings', (r, reply) => {
      const guarded = z.object({ previous: settings, value: settings }).strict().safeParse(r.body)
      if (guarded.success && JSON.stringify(guarded.data.previous) !== JSON.stringify(prefs))
        return reply.code(409).send({
          message: 'Settings changed in another window. Reload to review the latest values.',
        })
      const value = guarded.success ? guarded.data.value : settings.parse(r.body)
      if (value.directory !== prefs.directory)
        throw Error('Change the directory in chaos-lens.json and restart')
      const changed = value.retentionDays !== prefs.retentionDays
      prefs = saveConfig(value, false, options.preferences)
      if (changed) db.prune(prefs.retentionDays)
      return sendJson(reply, prefs)
    })
    api.post('/api/run', async (req, reply) => {
      if (closing) return reply.code(503).send({ message: 'Dashboard shutting down' })
      if (current) return reply.code(409).send({ message: 'An experiment is already running' })
      const o = request.parse(req.body)
      const source = o.replay ? db.get(o.replay) : undefined
      const scenario = source?.scenario ?? parseScenario(o.yaml ?? '', prefs.timeout)
      const batchSettings = prefs
      const batch = randomUUID()
      current = new AbortController()
      try {
        let id = ''
        for (let n = 1; n <= o.repeat && !current.signal.aborted; n++) {
          clock = { batch, start: performance.now(), timeout: scenario.timeout }
          const task = experiment(scenario, o.mode ?? source?.mode ?? batchSettings.mode, {
            store: db,
            baseline: o.baseline ?? source?.baseline,
            signal: current.signal,
            settings: source
              ? {
                  ...batchSettings,
                  width: source.environment.width,
                  height: source.environment.height,
                }
              : batchSettings,
            notify: (e) => {
              progress = n + '/' + o.repeat + ' · ' + scenario.name + ' · ' + e.label
            },
          })
          active = task
          const run = await task
          db.prune(prefs.retentionDays)
          id = run.id
          if (run.state !== 'COMPLETED') break
        }
        return { id }
      } finally {
        current = undefined
        clock = undefined
        progress = ''
        active = undefined
      }
    })
    api.post('/api/cancel', (req, reply) => {
      const { batch } = z.strictObject({ batch: z.uuid() }).parse(req.body)
      if (!current || clock?.batch !== batch)
        return reply.code(409).send({ message: 'This experiment is no longer running' })
      current.abort()
      return { ok: true }
    })
    api.get('/api/download/:id/:format', (req, reply) => {
      const { id, format } = z
        .object({ id: z.uuid(), format: z.enum(['spec.ts', 'md', 'html', 'json']) })
        .parse(req.params)
      const run = db.get(id)
      const body = format === 'spec.ts' ? regression(run) : report(run, format, db.list())
      return reply
        .header('Content-Disposition', 'attachment; filename="' + run.id + '.' + format + '"')
        .type('application/octet-stream')
        .send(body)
    })
    await api.register(assets, { root })
    const url = await api.listen({ host: '127.0.0.1', port })
    return {
      url,
      close: () =>
        (closing ??= (async () => {
          current?.abort()
          await active?.catch(() => {})
          await Promise.all([preview.close(), api.close(), sample?.then((s) => s.close())])
        })()),
    }
  } catch (e) {
    await preview.close()
    await api.close()
    throw e
  }
}
