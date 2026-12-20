// Run from the clean install directory, with no source tree on the module path.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const pkg = resolve('node_modules/chaos-lens')
const manifest = read(resolve(pkg, 'package.json'))
const bin = resolve(pkg, manifest.bin['chaos-lens'])
const result = read('artifacts/results.json')
assert.equal(result.status, 'success')
assert.equal(result.policy, 'strict')
assert.deepEqual(
  result.runs.map((r) => [r.mode, r.profile, r.outcome, r.checks, r.failed]),
  [
    ['baseline', null, 'PASSED', 5, 0],
    ['disrupted', 'offline', 'PASSED', 7, 0],
  ],
)
for (const arg of ['--help', '--version', 'doctor', 'run']) {
  const old = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "Object.defineProperty(process.versions,'node',{value:'20.19.0'}); await import(" +
        JSON.stringify(pathToFileURL(bin).href) +
        ')',
      '--',
      bin,
      arg,
    ],
    { encoding: 'utf8', timeout: 10000 },
  )
  assert.equal(old.status, 2)
  assert.equal(old.stdout, '')
  assert.equal(old.stderr.trim(), 'Chaos Lens needs Node >=24.14.0 (found v20.19.0).')
}
const child = spawn(process.execPath, [bin, 'dashboard', '--json', '--port', '0'], {
  stdio: ['ignore', 'pipe', 'inherit'],
  windowsHide: true,
})
const closed = once(child, 'close')
const timer = setTimeout(() => child.kill(), 20000)
try {
  const lines = createInterface({ input: child.stdout })
  const first = await Promise.race([
    once(lines, 'line'),
    closed.then(() => {
      throw Error('Dashboard closed before readiness')
    }),
  ])
  const { url } = JSON.parse(first[0])
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/)
  const get = async (address) => {
    const response = await fetch(address, { redirect: 'error', signal: AbortSignal.timeout(5000) })
    assert.equal(response.status, 200)
    return response.text()
  }
  const index = await get(url)
  assert.match(index, /id="root"/)
  const assets = [...index.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)]
  assert.ok(assets.length >= 2)
  for (const [, asset] of assets) assert.ok((await get(url + asset)).length)
  const info = JSON.parse(await get(url + '/api/info'))
  assert.equal(info.presets.length, 10)
  assert.match(info.preview, /^http:\/\/127\.0\.0\.1:\d+$/)
  assert.ok((await get(info.preview + '/fixture.js')).length)
  console.log(
    'Installed dashboard HTTP 200, assets, fixture, version guard and 5/7 checks verified',
  )
} finally {
  clearTimeout(timer)
  child.kill()
  await closed
}
