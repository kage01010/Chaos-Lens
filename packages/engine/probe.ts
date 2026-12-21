import { lookup } from 'node:dns/promises'
import { get as httpGet } from 'node:http'
import { get as httpsGet } from 'node:https'
import { BlockList, isIP } from 'node:net'
import { abortable } from '../shared/abort.ts'

// Remote staging probes must not connect to local, private, link-local,
// transition or reserved networks. Loopback rehearsal is handled separately.
const excluded = new BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  excluded.addSubnet(address, prefix)
const globalV6 = new BlockList()
globalV6.addSubnet('2000::', 3, 'ipv6')
excluded.addSubnet('2001::', 23, 'ipv6')
excluded.addSubnet('2001:db8::', 32, 'ipv6')
excluded.addSubnet('2002::', 16, 'ipv6')
excluded.addSubnet('3fff::', 20, 'ipv6')

export function stagingAddress(address: string) {
  if (isIP(address) === 4) return !excluded.check(address)
  return isIP(address) === 6 && globalV6.check(address, 'ipv6') && !excluded.check(address, 'ipv6')
}

async function destination(host: string, staging: boolean, signal: AbortSignal) {
  if (host === '127.0.0.1') return ['127.0.0.1']
  if (host === '[::1]') return ['::1']
  if (host === 'localhost') return ['127.0.0.1', '::1']
  if (!staging) throw Error('Local probe requires loopback')
  const name = host.replace(/^\[|\]$/g, '')
  const records = await abortable(signal, () => lookup(name, { all: true, order: 'ipv4first' }))
  if (!records.length || !records.every((r) => stagingAddress(r.address)))
    throw Error('Staging probe requires public addresses')
  return [records[0].address]
}

export async function rootStatus(url: URL, staging: boolean, signal: AbortSignal) {
  signal.throwIfAborted()
  const addresses = await destination(url.hostname, staging && url.protocol === 'https:', signal)
  // Connect to the checked literal address without another DNS lookup.
  // Preserve Host and TLS identity, never follow redirects or read a body.
  for (const address of addresses) {
    signal.throwIfAborted()
    try {
      return await new Promise<number>((resolve, reject) => {
        const secure = url.protocol === 'https:'
        const request = (secure ? httpsGet : httpGet)(
          {
            hostname: address,
            port: url.port || (secure ? 443 : 80),
            path: '/',
            headers: { host: url.host },
            agent: false,
            signal,
            servername:
              secure && !isIP(url.hostname) && !url.hostname.startsWith('[')
                ? url.hostname
                : undefined,
          },
          (response) => {
            resolve(response.statusCode ?? 0)
            response.destroy()
          },
        )
        request.once('error', reject)
        request.once('upgrade', (_, socket) => {
          socket.destroy()
          resolve(101)
        })
      })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ECONNREFUSED') throw error
    }
  }
  throw Error('Root unavailable')
}
