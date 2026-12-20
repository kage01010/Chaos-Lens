import { test, expect } from 'vitest'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { reachable, probeRoot } from '../packages/engine/projects.ts'

test.each([200, 301, 302, 401, 404, 503, 'slow'] as const)(
  'checks only the root with %s',
  async (status) => {
    let requests = 0
    const server = createServer((req, res) => {
      requests++
      if (status === 'slow') {
        const timer = setTimeout(() => res.end('late'), 4500)
        res.on('close', () => clearTimeout(timer))
        return
      }
      res.writeHead(req.url === '/' ? status : 200, { location: '/next' })
      res.end()
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      const address = server.address()
      if (!address || typeof address === 'string') throw Error('missing port')
      const origin = 'http://127.0.0.1:' + address.port
      expect(await reachable(origin)).toBe(status === 200)
      expect(requests).toBe(1)
      if (typeof status === 'number' && status !== 200) {
        expect((await probeRoot(origin)).message).toContain('HTTP ' + status)
        expect(requests).toBe(2)
      }
    } finally {
      server.close()
      server.closeAllConnections()
      await once(server, 'close')
    }
  },
)
test('a non-HTTP root is rejected before probing', async () => {
  expect(await reachable('data:text/plain,ok')).toBe(false)
  expect(await reachable('file:///')).toBe(false)
})
