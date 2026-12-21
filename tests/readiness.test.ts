import { test, expect, vi } from 'vitest'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { stagingAddress, rootStatus } from '../packages/engine/probe.ts'
import { reachable, probeRoot } from '../packages/engine/projects.ts'

const lookup = vi.hoisted(() => vi.fn())
vi.mock('node:dns/promises', () => ({ lookup }))

test('a staging hostname must resolve exclusively to public addresses', async () => {
  const url = new URL('https://staging.invalid')
  const signal = AbortSignal.timeout(1000)
  await expect(rootStatus(url, false, signal)).rejects.toThrow('loopback')
  expect(lookup).not.toHaveBeenCalled()
  lookup.mockResolvedValueOnce([{ address: '1.1.1.1' }, { address: '::1' }])
  await expect(rootStatus(url, true, signal)).rejects.toThrow('public addresses')
  expect(lookup).toHaveBeenCalledTimes(1)
})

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
test('local probes reject non-loopback origins and never accept paths or credentials', async () => {
  const server = createServer((_, res) => {
    requests++
    res.end()
  })
  let requests = 0
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('missing port')
    const origin = 'http://localhost:' + address.port
    for (const url of [
      origin + '/other',
      origin + '?q=1',
      origin + '#fragment',
      origin.replace('localhost', 'user@localhost'),
    ])
      expect(await reachable(url)).toBe(false)
    expect(requests).toBe(0)
    expect(await reachable(origin)).toBe(true)
    expect(requests).toBe(1)
  } finally {
    server.close()
    server.closeAllConnections()
  }
})

test('remote staging addresses exclude special-use IPv4 and IPv6 ranges', () => {
  for (const ip of [
    '127.0.0.1',
    '10.0.0.1',
    '169.254.1.1',
    '192.168.1.1',
    '100.64.0.1',
    '172.16.0.1',
    '::1',
    '::ffff:127.0.0.1',
    'fd00::1',
    'fe80::1',
    '2001:db8::1',
    '2002::1',
  ])
    expect(stagingAddress(ip)).toBe(false)
  expect(stagingAddress('1.1.1.1')).toBe(true)
  expect(stagingAddress('2606:4700:4700::1111')).toBe(true)
})

test('a non-HTTP root is rejected before probing', async () => {
  expect(await reachable('data:text/plain,ok')).toBe(false)
  expect(await reachable('file:///')).toBe(false)
})
