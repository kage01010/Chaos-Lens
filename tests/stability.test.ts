import { headlessShell } from '../packages/engine/inspect.ts'
import { test, expect, vi } from 'vitest'
import { chromium } from 'playwright'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { store } from '../packages/storage/index.ts'
import { diagnose, projectManager } from '../packages/engine/projects.ts'
import { notes } from './project-helper.ts'
import { executeProject } from '../packages/engine/registered.ts'
import { builtin } from '../packages/shared/custom.ts'

function lab() {
  const root = mkdtempSync(join(tmpdir(), 'lens-data-'))
  const db = store(root)
  const raw = new DatabaseSync(db.location)
  return {
    db,
    raw,
    close() {
      raw.close()
      db.close()
      rmSync(root, { recursive: true, force: true })
    },
  }
}
test('damaged registration leaves valid rows visible and cannot be overwritten', () => {
  const { db, raw, close } = lab()
  try {
    const m = projectManager(db)
    m.add(notes())
    m.add({ ...notes(), id: 'broken' })
    raw.exec("UPDATE projects SET body='{' WHERE id='broken'")
    expect(m.list()).toMatchObject({
      projects: [{ id: 'notes' }],
      active: null,
      unreadableProjects: 1,
    })
    expect(() => m.add({ ...notes(), id: 'broken' })).toThrow()
    expect(() => db.projects.get('broken')).toThrow()
  } finally {
    close()
  }
})
test('a damaged custom profile does not hide valid profiles', () => {
  const { db, raw, close } = lab()
  try {
    const good = db.profiles.save(builtin('cpu'))
    raw.exec("INSERT INTO profiles(id,body) VALUES('broken','{')")
    expect(db.profiles.list()).toEqual([good])
    expect(db.profiles.inventory().unreadable).toBe(1)
    expect(() => db.profiles.save({ ...builtin('offline'), id: 'broken' })).toThrow()
  } finally {
    close()
  }
})
test.each(['firefox', 'webkit'] as const)(
  '%s rejects CPU before any network or browser activity',
  async (name) => {
    const { db, close } = lab()
    try {
      projectManager(db).add({ ...notes(), browser: { name, width: 900, height: 700 } })
      const [r] = await executeProject(
        db,
        { project: 'notes', mode: 'disrupted', profile: 'cpu' },
        new AbortController().signal,
      )
      expect(r.outcome).toBe('UNSUPPORTED')
      expect(r.message).toContain('requires Chromium')
      expect(r.browser).toBe('')
      expect(r.events.map((e) => e.label)).toEqual(['PREPARING', 'FAILED'])
    } finally {
      close()
    }
  },
)

test.each(['win64', 'linux64', 'linux-arm64', 'mac-arm64', 'mac-x64'])(
  'resolves shell-only install for %s',
  (platform) => {
    const base = join('custom path', 'chromium-123', 'browser cache')
    const full = join(base, 'chromium-1259', 'chrome-' + platform, 'browser')
    expect(headlessShell(full)).toBe(
      join(
        base,
        'chromium_headless_shell-1259',
        'chrome-headless-shell-' + platform,
        'chrome-headless-shell' + (platform === 'win64' ? '.exe' : ''),
      ),
    )
  },
)

test('readiness identifies a missing browser before launch', async () => {
  const exe = vi
    .spyOn(chromium, 'executablePath')
    .mockReturnValue(join(tmpdir(), 'lens-no-such-binary'))
  try {
    const result = await diagnose()
    expect(result.status).toBe('INVALID')
    expect(result.message).toContain('Chromium executable missing')
    expect(result.message).toContain('install chromium')
    expect(result.checks?.at(-1)?.code).toBe('CL-1003')
  } finally {
    exe.mockRestore()
  }
})
test('a launch error and an early tab failure produce separate safe diagnostics', async () => {
  const closed = await chromium.launch()
  await closed.close()
  const launch = vi.spyOn(chromium, 'launch')
  try {
    launch.mockRejectedValueOnce(new Error('private-launch-sentinel'))
    const failure = await diagnose()
    expect(failure.message).toContain('Chromium failed during launch')
    expect(JSON.stringify(failure)).not.toContain('private-launch-sentinel')
    launch.mockResolvedValueOnce(closed)
    const result = await diagnose()
    expect(result.status).toBe('INVALID')
    expect(result.message).toContain('Chromium failed during first tab creation')
    expect(result.checks?.at(-1)).toMatchObject({
      code: 'CL-1003',
      level: 'Error',
      field: 'browser',
    })
  } finally {
    launch.mockRestore()
  }
})

test('readiness closes a stalled first tab and reports its stage', async () => {
  const browser = await chromium.launch()
  const launch = vi.spyOn(chromium, 'launch').mockResolvedValueOnce(browser)
  const newPage = vi.spyOn(browser, 'newPage').mockImplementationOnce(() => new Promise(() => {}))
  try {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const pending = diagnose()
    await vi.waitFor(() => expect(newPage).toHaveBeenCalledOnce())
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    vi.advanceTimersByTime(10001)
    vi.useRealTimers()
    const result = await pending
    expect(result.status).toBe('INVALID')
    expect(result.message).toContain('Chromium failed during first tab creation')
    expect(browser.isConnected()).toBe(false)
  } finally {
    vi.useRealTimers()
    launch.mockRestore()
    await browser.close()
  }
}, 10000)
