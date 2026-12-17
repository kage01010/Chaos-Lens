import type { Page, Response } from 'playwright'
import type { Condition } from '../scenarios/index.ts'

export async function verifyFixture(page: Page, response: Response | null) {
  if (!response?.ok())
    throw Error('Fixture navigation failed, HTTP ' + (response?.status() ?? 'unknown'))
  if (
    !(await page.evaluate(
      () => document.documentElement.dataset.fixture === location.pathname.slice(1),
    ))
  )
    throw Error('Fixture script did not finish initialization')
}

export class Unsupported extends Error {}

const network = new Set(['offline', 'latency', 'download', 'upload'])
export function networkState(active: readonly Condition[]) {
  let offline = false,
    latency = 0,
    downloadThroughput = -1,
    uploadThroughput = -1
  const constrain = (current: number, next: number) =>
    current < 0 ? next : Math.min(current, next)
  for (const c of active) {
    if (c.type === 'offline') offline = true
    if (c.type === 'latency') latency = Math.max(latency, c.ms)
    if (c.type === 'download') downloadThroughput = constrain(downloadThroughput, c.bytesPerSecond)
    if (c.type === 'upload') uploadThroughput = constrain(uploadThroughput, c.bytesPerSecond)
  }
  return { offline, latency, downloadThroughput, uploadThroughput }
}

// Run only the probes requested by this experiment. A missing command is a
// capability problem. Transport and target failures remain browser errors.
export async function controls(page: Page, conditions: Condition[]) {
  const requested = new Set(conditions.map((c) => c.type))
  const viewport = page.viewportSize()
  const usesNetwork = conditions.some((c) => network.has(c.type))
  const cdp =
    usesNetwork || requested.has('cpu') || requested.has('background')
      ? await page.context().newCDPSession(page)
      : undefined

  async function protocol(feature: string, send: () => Promise<unknown>) {
    try {
      await send()
    } catch (error) {
      if (
        !page.isClosed() &&
        /wasn't found|method not found|not supported|unsupported|unknown method|not implemented/i.test(
          String(error),
        )
      )
        throw new Unsupported('Chromium lacks ' + feature + ' support. ' + String(error))
      throw error
    }
  }
  async function link(active: Condition[]) {
    if (!cdp) throw new Unsupported('Network simulation requires a CDP session')
    const state = networkState(active)
    const enabled = active.some((c) => network.has(c.type))
    // Change transport first. An online listener can start a retry as soon as
    // overrideNetworkState dispatches the renderer's online event.
    await protocol('network rules', async () => {
      const result = await cdp.send('Network.emulateNetworkConditionsByRule', {
        matchedNetworkConditions: enabled ? [{ urlPattern: '', ...state }] : [],
      })
      if (enabled && result.ruleIds?.length !== 1)
        throw new Unsupported('Chromium did not install the network rule')
    })
    await protocol('navigator network state', () => cdp.send('Network.overrideNetworkState', state))
  }
  async function apply(type: Condition['type'], active: Condition[]) {
    if (network.has(type)) return link(active)
    if (type === 'cpu' && cdp) {
      const rate = Math.max(1, ...active.map((x) => (x.type === 'cpu' ? x.rate : 1)))
      await protocol('CPU throttling', () => cdp.send('Emulation.setCPUThrottlingRate', { rate }))
    }
    if (type === 'background' && cdp) {
      const state = active.some((x) => x.type === 'background') ? 'frozen' : 'active'
      await protocol('page lifecycle', () => cdp.send('Page.setWebLifecycleState', { state }))
    }
    if (type === 'viewport') {
      const size = active.filter((c) => c.type === 'viewport').at(-1) ?? viewport
      if (!size) throw new Unsupported('A fixed viewport is required')
      await page.setViewportSize({ width: size.width, height: size.height })
    }
    if (type === 'navigate')
      await verifyFixture(page, await page.goto(page.url().split('&nav')[0] + '&nav=1'))
    if (type === 'reload') await verifyFixture(page, await page.reload())
  }
  if (usesNetwork) await link([])
  for (const type of ['cpu', 'background', 'viewport'] as const)
    if (requested.has(type)) await apply(type, [])
  return apply
}
