import { expect, test } from 'vitest'
import { get } from 'node:http'
import { realpathSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { dashboard } from '../apps/server/index.ts'
import { file, insideProject } from '../packages/engine/paths.ts'
import { settings } from '../packages/engine/settings.ts'
import { experiment } from '../packages/engine/index.ts'
import { store } from '../packages/storage/index.ts'
import { preset } from '../packages/scenarios/index.ts'

test('dashboard and fixture assets are served over loopback HTTP/1.1', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-http-'))
  const db = store(dir)
  const server = await dashboard(db, 0, settings.parse({}))
  try {
    const { preview } = await (await fetch(server.url + '/api/info')).json()
    for (const url of [server.url + '/', preview + '/fixture.js']) {
      expect(new URL(url).hostname).toBe('127.0.0.1')
      const response = await new Promise((resolve, reject) => {
        get(url, { signal: AbortSignal.timeout(5000) }, (r) => {
          r.on('error', reject)
          r.on('end', () => resolve([r.statusCode, r.httpVersion, r.complete]))
          r.resume()
        }).on('error', reject)
      })
      expect(response).toEqual([200, '1.1', true])
    }
  } finally {
    await server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('local services reject foreign authority, origin and unauthenticated dashboard writes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'local test '))
  const db = store(dir)
  const server = await dashboard(db, 0, settings.parse({}))
  try {
    const info = await (await fetch(server.url + '/api/info')).json()
    for (const url of [server.url, info.preview]) {
      const code = await new Promise((resolve, reject) => {
        get(url, { headers: { Host: 'other.invalid' } }, (r) => {
          r.resume()
          resolve(r.statusCode)
        }).on('error', reject)
      })
      expect(code).toBe(403)
      expect((await fetch(url, { headers: { Origin: 'https://other.invalid' } })).status).toBe(403)
    }
    expect((await fetch(server.url + '/api/sample', { method: 'POST' })).status).toBe(403)
    expect(
      (
        await fetch(server.url + '/api/sample', {
          method: 'POST',
          headers: { 'x-chaos-lens': 'local', Origin: 'http://127.0.0.1:1' },
        })
      ).status,
    ).toBe(403)
    await expect(
      dashboard(db, Number(new URL(server.url).port), settings.parse({})),
    ).rejects.toMatchObject({ code: 'EADDRINUSE' })
    expect((await fetch(server.url)).status).toBe(200)
  } finally {
    await server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('only supported downloads reach the attachment header', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'download '))
  const db = store(dir)
  const server = await dashboard(db, 0, settings.parse({}))
  try {
    const run = await experiment(preset('interrupted-save'), 'corrected', { store: db })
    expect(run.state).toBe('COMPLETED')
    const base = server.url + '/api/download/' + run.id + '/'
    for (const format of ['"x', '\r\nX-Injected: 1', 'html";filename=evil.exe', 'bogus']) {
      const res = await fetch(base + encodeURIComponent(format))
      expect(res.status).toBe(400)
      expect(res.headers.has('content-disposition')).toBe(false)
      expect(res.headers.has('x-injected')).toBe(false)
    }
    for (const format of ['html', 'md', 'spec.ts']) {
      const res = await fetch(base + format)
      expect(res.status).toBe(200)
      expect(res.headers.get('content-disposition')).toBe(
        'attachment; filename="' + run.id + '.' + format + '"',
      )
      expect(await res.text()).toContain(run.id)
    }
    const json = await fetch(base + 'json')
    expect(json.status).toBe(200)
    expect(json.headers.get('content-disposition')).toBe(
      'attachment; filename="' + run.id + '.json"',
    )
    expect(JSON.stringify(await json.json())).toContain(run.id)
  } finally {
    await server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('validates canonical path containment and exercises directory links when permitted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'paths Ω '))
  const root = join(dir, 'root'),
    other = join(dir, 'other')
  try {
    mkdirSync(root)
    mkdirSync(other)
    for (const d of [root, other]) writeFileSync(join(d, 'test.spec.ts'), '')
    const base = realpathSync(root)
    expect(file(base, 'test.spec.ts', 'suite')).toBe(realpathSync(join(root, 'test.spec.ts')))
    expect(() => file(base, '../other/test.spec.ts', 'suite')).toThrow('relative')
    expect(insideProject(base, realpathSync(join(other, 'test.spec.ts')))).toBe(false)
    expect(insideProject(base, realpathSync(dir))).toBe(false)
    try {
      symlinkSync(other, join(root, 'linked'), process.platform === 'win32' ? 'junction' : 'dir')
    } catch (error) {
      if (process.platform !== 'win32' || (error as NodeJS.ErrnoException).code !== 'EPERM')
        throw error
      console.warn(
        'Windows denied junction creation. Only direct and canonical path containment verified.',
      )
      return
    }
    expect(() => file(base, 'linked/test.spec.ts', 'suite')).toThrow('outside')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
