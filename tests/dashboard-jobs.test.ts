import { expect, test, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dashboard } from '../apps/server/index.ts'
import { useLab, type Snapshot } from '../apps/dashboard/src/session.ts'
import { settings } from '../packages/engine/settings.ts'
import { preset } from '../packages/scenarios/index.ts'
import { store } from '../packages/storage/index.ts'

test('an older history response cannot restore stale progress or connection state', async () => {
  let respond!: (response: Response) => void
  const first = new Promise<Response>((resolve) => {
    respond = resolve
  })
  const data: Snapshot = { progress: '', clock: null, unreadable: [], runs: [] }
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(Response.json(data))
      .mockRejectedValueOnce(new Error('connection lost')),
  )
  try {
    const slow = useLab.getState().poll()
    await useLab.getState().poll()
    respond(Response.json({ ...data, progress: 'stale' }))
    await slow
    expect(useLab.getState().progress).toBe('')
    expect(useLab.getState().connected).toBe(true)
    await useLab.getState().poll()
    expect(useLab.getState().connected).toBe(false)
  } finally {
    vi.unstubAllGlobals()
    useLab.setState(useLab.getInitialState(), true)
  }
})

test('dashboard rejects ambiguous launches and binds cancellation to one batch', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-job-'))
  const db = store(dir)
  let server: Awaited<ReturnType<typeof dashboard>> | undefined
  try {
    server = await dashboard(db, 0, settings.parse({}))
    const { url } = server
    const post = (path: string, body: unknown) =>
      fetch(url + '/api/' + path, {
        method: 'POST',
        headers: { 'x-chaos-lens': 'local', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    const snapshot = async (): Promise<Snapshot> => (await fetch(url + '/api/runs')).json()
    const scenario = preset('interrupted-save')
    scenario.workflow[3] = { action: 'wait', duration: 9000 }
    const yaml = JSON.stringify(scenario)
    const batch = crypto.randomUUID()
    expect((await post('run', { yaml, replay: batch })).status).toBe(400)
    expect((await post('run', {})).status).toBe(400)
    expect((await post('cancel', { batch })).status).toBe(409)
    const job = post('run', { yaml, repeat: 3 })
    await expect.poll(async () => (await snapshot()).clock, { timeout: 5000 }).toBeTruthy()
    const active = (await snapshot()).clock!
    expect((await post('run', { yaml })).status).toBe(409)
    expect((await post('cancel', { batch })).status).toBe(409)
    expect((await snapshot()).clock?.batch).toBe(active.batch)
    expect((await post('cancel', { batch: active.batch })).status).toBe(200)
    const response = await job
    expect(response.status).toBe(200)
    expect(db.get((await response.json()).id).state).toBe('CANCELLED')
    expect(db.list()).toHaveLength(1)
    const next = post('run', { yaml }).catch(() => undefined)
    await expect.poll(async () => (await snapshot()).clock, { timeout: 5000 }).toBeTruthy()
    expect((await post('cancel', { batch: active.batch })).status).toBe(409)
    await Promise.all([server.close(), server.close()])
    await next
    expect(db.list().map((r) => r.state)).toEqual(['CANCELLED', 'CANCELLED'])
    await expect(snapshot()).rejects.toThrow()
  } finally {
    await server?.close()
    db.close()
    rmSync(dir, { recursive: true })
  }
})

test('a failed lookup never loses ownership of a running sample', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-sample-'))
  const db = store(dir)
  const server = await dashboard(db, 0, settings.parse({}), { samplePort: 0 })
  try {
    const open = () =>
      fetch(server.url + '/api/sample', { method: 'POST', headers: { 'x-chaos-lens': 'local' } })
    const { origin } = await (await open()).json()
    expect((await fetch(origin)).status).toBe(200)
    vi.spyOn(db.projects, 'list').mockImplementationOnce(() => {
      throw Error('damaged registration')
    })
    expect((await open()).status).toBe(400)
    await server.close()
    await expect(fetch(origin)).rejects.toThrow()
  } finally {
    await server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
