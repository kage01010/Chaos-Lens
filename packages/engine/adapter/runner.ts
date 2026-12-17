import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import type { Notice, Settings } from './events.ts'

// The wrapper is constant. Paths and user inputs remain data, never executable text.
const config = `
import {pathToFileURL} from 'node:url'
const s=JSON.parse(process.env.CHAOS_LENS_JOB)
const module=await import(pathToFileURL(s.config).href)
const source=module.default?.default??module.default
const use=source?.use??{}
if (!source||typeof source!=='object'||source.projects?.length||source.webServer||source.globalSetup||source.globalTeardown||source.grep||source.grepInvert||source.repeatEach>1||use.channel||use.connectOptions||use.launchOptions||use.proxy||use.video==='on'||(use.browserName&&use.browserName!==s.engine)||use.contextOptions||use.offline){
 throw new Error('Unsupported Playwright configuration')
}
export default {
 testDir:s.root,testMatch:'**/selected.spec.mjs',forbidOnly:true,
 outputDir:s.output,reporter:[[s.reports]],workers:1,retries:0,fullyParallel:false,
 timeout:Math.min(source.timeout||s.timeout,s.timeout),expect:source.expect,
 use:{...use,baseURL:s.origin,browserName:s.engine,headless:true,connectOptions:{wsEndpoint:s.endpoint},
 viewport:{width:s.width,height:s.height},serviceWorkers:'block',screenshot:'off',trace:'off',video:'off'}
}
`
const wrapper = `
import {pathToFileURL} from 'node:url'
const s=JSON.parse(process.env.CHAOS_LENS_JOB)
const {test}=(await import(pathToFileURL(s.entry).href)).default
const {instrument}=await import(pathToFileURL(s.hooks).href)
let dispose
test.beforeEach(async({page})=>{dispose=await instrument(page)})
test.afterEach(async()=>{const fn=dispose;dispose=undefined;await fn?.()})
await import(pathToFileURL(s.spec).href)
`

export async function runSuite(
  options: Omit<Settings, 'root' | 'output' | 'reports' | 'hooks'>,
  cli: string,
  cwd: string,
  signal: AbortSignal,
  onNotice: (event: Notice) => void,
) {
  const root = mkdtempSync(join(tmpdir(), 'chaos-suite-'))
  try {
    const log = join(root, 'events.jsonl')
    const settings: Settings = {
      ...options,
      root,
      reports: fileURLToPath(new URL('reporter.ts', import.meta.url)),
      hooks: fileURLToPath(new URL('hooks.ts', import.meta.url)),
      output: join(root, 'artifacts'),
    }
    const path = join(root, 'playwright.config.mjs')
    writeFileSync(path, config)
    writeFileSync(join(root, 'selected.spec.mjs'), wrapper)
    writeFileSync(log, '')
    mkdirSync(settings.output)
    let consumed = 0
    function read() {
      const lines = readFileSync(log, 'utf8').split('\n')
      for (; consumed < lines.length - 1; consumed++) {
        const event: Notice = JSON.parse(lines[consumed])
        onNotice(event)
      }
    }
    signal.throwIfAborted()
    const child = spawn(process.execPath, [cli, 'test', '--config', path], {
      cwd,
      env: {
        ...process.env,
        CHAOS_LENS_LOG: log,
        CHAOS_LENS_JOB: JSON.stringify(settings),
        PLAYWRIGHT_HTML_OPEN: 'never',
      },
      windowsHide: true,
      detached: process.platform !== 'win32',
      stdio: 'ignore',
    })
    const end = once(child, 'close')
    const cancel = () => {
      if (!child.pid || child.exitCode !== null) return
      if (process.platform === 'win32') {
        const taskkill = resolve(process.env.SystemRoot ?? 'C:\\Windows', 'System32/taskkill.exe')
        const stop = spawnSync(taskkill, ['/PID', String(child.pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
          timeout: 3000,
        })
        if (stop.status !== 0) child.kill()
      } else {
        try {
          process.kill(-child.pid, 'SIGKILL')
        } catch {
          child.kill()
        }
      }
    }
    let failure: unknown
    const poll = setInterval(() => {
      try {
        read()
      } catch (error) {
        failure = error
        cancel()
      }
    }, 100)
    signal.addEventListener('abort', cancel, { once: true })
    try {
      const [code] = await end
      if (failure) throw failure
      read()
      return code
    } finally {
      clearInterval(poll)
      signal.removeEventListener('abort', cancel)
    }
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}
