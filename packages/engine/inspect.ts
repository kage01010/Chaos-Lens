import { existsSync, readFileSync, opendirSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { type Browser, chromium, firefox, webkit } from 'playwright'
import type { Inspection } from '../shared/diagnostics.ts'
import { z } from 'zod'
import { directory, file, insideProject } from './paths.ts'

// Playwright 1.66 installs headless shell separately from the full browser.
export function headlessShell(executable: string) {
  const match =
    /^(.*[\\/])chromium-(\d+)[\\/]chrome-(win64|linux64|linux-arm64|mac-arm64|mac-x64)[\\/]/.exec(
      executable,
    )
  if (!match) return undefined
  const [, base, revision, platform] = match
  return join(
    base,
    'chromium_headless_shell-' + revision,
    'chrome-headless-shell-' + platform,
    'chrome-headless-shell' + (platform === 'win64' ? '.exe' : ''),
  )
}

export function installed(b: typeof chromium) {
  const executable = b.executablePath()
  const shell = b.name() === 'chromium' ? headlessShell(executable) : undefined
  return existsSync(shell ?? executable)
}
// Launch timeouts do not cover a stalled first tab. The caller owns the browser
// and closes it in finally, including on a timeout or a desktop shutdown.
export async function openProbePage(browser: Browser, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const cleanup = new AbortController()
  const limit = new Promise<never>((_, reject) => {
    const timer = setTimeout(() => reject(Error('First tab timed out')), 10000)
    cleanup.signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
    signal?.addEventListener('abort', () => reject(Error('Browser probe cancelled')), {
      once: true,
      signal: cleanup.signal,
    })
  })
  try {
    return await Promise.race([browser.newPage(), limit])
  } finally {
    cleanup.abort()
  }
}
export function installedRunner(root: string): string | null {
  try {
    const path = createRequire(join(root, 'package.json')).resolve('@playwright/test/package.json')
    return z.string().parse(JSON.parse(readFileSync(path, 'utf8')).version)
  } catch {
    return null
  }
}
export function inspectProject(value: unknown): Inspection {
  const root = directory(z.string().trim().min(1).max(1024).parse(value))
  const pkg = file(root, 'package.json', 'package')
  let data: { name?: string; packageManager?: string }
  try {
    data = z
      .object({ name: z.string().optional(), packageManager: z.string().optional() })
      .parse(JSON.parse(readFileSync(pkg, 'utf8')))
  } catch {
    throw Error('Check the project package file. Expected valid JSON metadata.')
  }
  const rootFiles = new Set<string>()
  const version = installedRunner(root)
  const specs: string[] = [],
    configs: string[] = []
  let remaining = 1500
  function scan(base: string, depth: number) {
    const folder = realpathSync(join(root, base))
    if (base ? !insideProject(root, folder) : folder !== root)
      throw Error('Directory changed during inspection.')
    const handle = opendirSync(folder)
    try {
      while (remaining > 0) {
        const ent = handle.readSync()
        if (!ent) break
        remaining--
        if (ent.name.startsWith('.') || ent.isSymbolicLink()) continue
        const rel = base + ent.name
        if (
          ent.isDirectory() &&
          depth < 4 &&
          !['node_modules', 'dist', 'build', 'coverage', 'test-results', 'vendor'].includes(
            ent.name,
          )
        )
          scan(rel + '/', depth + 1)
        if (!ent.isFile()) continue
        if (!base) rootFiles.add(ent.name)
        if (/^playwright[\w.-]*\.config\.[cm]?[tj]s$/.test(ent.name)) configs.push(rel)
        if (/\.(test|spec)\.[cm]?[jt]s$/.test(ent.name) && specs.length < 100) specs.push(rel)
      }
    } finally {
      handle.closeSync()
    }
  }
  scan('', 0)
  const manager =
    data.packageManager?.split('@')[0] ??
    ['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock', 'bun.lock']
      .map((f, i) => (rootFiles.has(f) ? ['pnpm', 'npm', 'yarn', 'bun'][i] : null))
      .find(Boolean) ??
    'Undetected'
  configs.sort()
  specs.sort()
  const browsers = [chromium, firefox, webkit].filter(installed).map((b) => b.name())
  return { name: data.name ?? '', manager, version, configs, specs, browsers }
}
