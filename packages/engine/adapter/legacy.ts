import { fork } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
export async function launchMatched(entry: string, timeout: number, signal: AbortSignal) {
  const child = fork(
    fileURLToPath(new URL('./legacy.mjs', import.meta.url)),
    [entry, String(timeout)],
    { execArgv: [], silent: true, windowsHide: true },
  )
  child.stdout?.resume()
  child.stderr?.resume()
  const ended = once(child, 'close')
  const close = async () => {
    if (child.connected)
      child.send('close', (err) => {
        if (err && child.connected) child.kill()
      })
    const timer = setTimeout(() => child.kill(), 5000)
    try {
      const [status] = await ended
      if (status !== 0) throw Error('Matching browser process did not close cleanly.')
    } finally {
      clearTimeout(timer)
    }
  }
  try {
    const [endpoint] = await Promise.race([
      once(child, 'message', { signal }),
      ended.then(() => {
        throw Error('Matching browser unavailable')
      }),
    ])
    if (typeof endpoint !== 'string' || !endpoint.startsWith('ws://127.0.0.1:'))
      throw Error('Unexpected browser endpoint')
    return {
      wsEndpoint: () => endpoint,
      close,
      kill: async () => {
        child.kill()
        await ended
      },
    }
  } catch (e) {
    await close()
    throw e
  }
}
