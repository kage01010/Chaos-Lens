import Fastify from 'fastify'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { setTimeout as wait } from 'node:timers/promises'
import { catalog, type Condition } from '../../packages/scenarios/index.ts'

export function random(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0
    return value / 4294967296
  }
}
export async function playground(port = 0, seed = 42) {
  const app = Fastify({ http2: false, bodyLimit: 1024 * 1024, forceCloseConnections: true })
  const asset = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8')
  const js = stripTypeScriptTypes(asset('fixture.ts'))
  const active = new Set<Condition>()
  const next = random(seed)
  const stop = new AbortController()
  let search = 0
  app.addHook('onRequest', async (req, reply) => {
    if (
      req.hostname !== '127.0.0.1' ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.host)
    )
      return reply.code(403).send()
  })
  app.get('/', async (_, reply) => reply.redirect('/document-editor'))
  app.get('/:fixture', async (req, reply) => {
    const { fixture } = req.params as { fixture: string }
    if (!Object.hasOwn(catalog, fixture)) return reply.code(404).send()
    return reply
      .header(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      )
      .type('text/html')
      .send(asset('index.html'))
  })
  app.get('/fixture.js', async (_, reply) => reply.type('text/javascript').send(js))
  app.post('/api/:action', async (req, reply) => {
    const { action } = req.params as { action: string }
    if (!['save', 'search', 'upload', 'next', 'process'].includes(action))
      return reply.code(404).send()
    const sequence = action === 'search' ? ++search : 0
    let delay = 30 + Math.floor(next() * 21)
    for (const fault of active) {
      if (fault.type === 'unavailable') return reply.code(503).send({})
      if (fault.type === 'session-expired' && action === 'next') return reply.code(401).send({})
      if (fault.type === 'timeout') delay += 4000
      if (fault.type === 'delay' || (fault.type === 'reorder' && sequence === 1)) delay += fault.ms
    }
    try {
      await wait(delay, null, { signal: stop.signal })
    } catch (error) {
      if (!stop.signal.aborted) throw error
      // Shutdown must not convert an interrupted delay into a successful save.
      reply.hijack()
      reply.raw.destroy()
      return
    }
    reply.header('x-mock-delay', String(delay))
    return { ok: true, result: action === 'search' ? String(req.body).toUpperCase() : '', delay }
  })
  let url: string
  try {
    url = await app.listen({ host: '127.0.0.1', port })
  } catch (error) {
    stop.abort()
    await app.close()
    throw error
  }
  return {
    url,
    active,
    close: () => {
      stop.abort()
      return app.close()
    },
  }
}
