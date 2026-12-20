import { buildCondition, preview } from '../../shared/custom.ts'
import type { Page } from 'playwright'
import { controls, Unsupported } from '../../browser/controls.ts'
import { profiles } from '../../shared/profiles.ts'
import { emit, settings as s } from './events.ts'

export async function instrument(page: Page) {
  try {
    return await attach(page)
  } catch (error) {
    if (error instanceof Unsupported)
      emit({ track: 'State', label: 'Control unavailable', issue: 'UNSUPPORTED' })
    throw error
  }
}

async function attach(page: Page) {
  const profile = s.profile
  const value = profile ? buildCondition(profile, s.custom) : null
  const info = profile ? profiles[profile] : null
  const context = page.context()
  let started: number | undefined,
    ready = false,
    count = 0
  let timer: NodeJS.Timeout | undefined
  let pending = Promise.resolve()
  const cdp = s.engine === 'chromium' ? await context.newCDPSession(page) : undefined
  await cdp?.send('Network.enable')
  await cdp?.send('Network.setBlockedURLs', {
    urlPatterns: [{ urlPattern: s.origin + '/*', block: false }],
    urls: ['http://*', 'https://*', 'ws://*', 'wss://*'],
  })
  const outside = () =>
    emit({ track: 'State', label: 'Outside approved origin', issue: 'UNSUPPORTED' })
  if (!cdp)
    await context.route('**/*', async (route) => {
      if (new URL(route.request().url()).origin !== s.origin) {
        outside()
        await route.abort()
        return
      }
      await route.continue()
    })
  context.on('page', (other) => {
    if (other !== page) {
      outside()
      void other.close().catch(() => {})
    }
  })
  await context.routeWebSocket(/.*/, (ws) => {
    outside()
    void ws.close()
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== s.origin) outside()
  })
  page.on('pageerror', () =>
    emit({ track: 'Console', label: 'Uncaught page error', kind: 'error' }),
  )
  page.on('crash', () => emit({ track: 'State', label: 'Page crashed', issue: 'BROWSER_ERROR' }))
  page.on('response', (res) => {
    if (res.request().isNavigationRequest() && res.frame() === page.mainFrame()) {
      emit({
        track: 'State',
        kind: 'navigation',
        status: res.status(),
        label: 'Document HTTP ' + res.status(),
        issue: res.status() >= 400 ? 'ENVIRONMENT_UNAVAILABLE' : undefined,
      })
    }
  })
  const requests = new Map<import('playwright').Request, number>()
  page.on('request', (req) => {
    if (s.details && ++count <= 300) requests.set(req, Date.now())
  })
  const note = (req: import('playwright').Request, detail: string) => {
    const at = requests.get(req)
    if (at === undefined) return
    requests.delete(req)
    const method = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(
      req.method(),
    )
      ? req.method()
      : 'Request'
    emit({
      track: 'API',
      label: method + ' ' + req.resourceType(),
      detail,
      at,
      duration: Math.max(0, Date.now() - at),
    })
  }
  const codes = new WeakMap<import('playwright').Request, number>()
  page.on('response', (res) => {
    // A 204 is complete at the headers. Test teardown can precede requestfinished.
    if (res.status() === 204) note(res.request(), 'HTTP 204')
    else codes.set(res.request(), res.status())
  })
  page.on('requestfinished', (r) => note(r, codes.has(r) ? 'HTTP ' + codes.get(r) : 'Completed'))
  page.on('requestfailed', (r) => note(r, 'Failed'))
  const apply =
    !cdp && value?.type === 'offline'
      ? async (_type: string, conditions: unknown[]) => context.setOffline(conditions.length > 0)
      : await controls(page, value ? [value] : [])
  async function restore() {
    if (!value || !info || started === undefined) return
    await apply(value.type, [])
    const end = Date.now()
    emit({
      track: info.track,
      label: value.type,
      detail: s.custom ? preview(s.custom) : info.detail,
      at: started,
      duration: Math.max(0, end - started),
    })
    emit({ track: 'State', label: 'Condition restored', kind: 'restored' })
    started = undefined
  }
  function fault(error: unknown) {
    emit({
      track: 'State',
      label: 'Control unavailable',
      issue: error instanceof Unsupported ? 'UNSUPPORTED' : 'BROWSER_ERROR',
    })
  }
  async function activate() {
    if (!value || !info) return
    await apply(value.type, [value])
    started = Date.now()
    emit({ track: 'State', label: (s.custom?.name ?? info.name) + ' active', kind: 'started' })
    if (value.type === 'offline') {
      timer = setTimeout(() => {
        pending = pending.then(restore).catch(fault)
      }, value.duration)
    }
  }
  if (profile && profile !== 'offline') await activate()
  page.on('load', () => {
    if (ready || new URL(page.url()).origin !== s.origin) return
    ready = true
    emit({ track: 'State', kind: 'ready', label: 'Application loaded' })
    if (profile === 'offline') pending = pending.then(activate).catch(fault)
  })
  if (profile === 'offline') {
    await page.exposeFunction('__chaosLensOnline', () =>
      emit({ track: 'Recovery', label: 'Online', kind: 'online' }),
    )
    await page.addInitScript(() =>
      window.addEventListener(
        'online',
        () => void (window as unknown as { __chaosLensOnline: () => void }).__chaosLensOnline(),
      ),
    )
  }
  emit({
    track: 'State',
    label: 'Browser context ready',
    kind: 'begin',
    browser: context.browser()?.version(),
  })
  return async () => {
    clearTimeout(timer)
    await pending
    clearTimeout(timer)
    try {
      await restore()
      for (const req of requests.keys()) note(req, 'Incomplete at test end')
      if (!ready)
        emit({ track: 'State', label: 'No load at approved origin', issue: 'INCONCLUSIVE' })
    } finally {
      await cdp?.detach().catch(() => {})
    }
  }
}
