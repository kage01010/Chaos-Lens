// Run from the clean install directory, with no source tree on the module path.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const pkg = resolve('node_modules/chaos-lens')
const manifest = read(resolve(pkg, 'package.json'))
const bin = resolve(pkg, manifest.bin['chaos-lens'])
assert.equal(manifest.name, 'chaos-lens')
assert.equal(manifest.license, 'Apache-2.0')
assert.equal(manifest.private, undefined)
assert.equal(manifest.scripts, undefined)
assert.equal(manifest.devDependencies, undefined)
// A previous RC archive can have the same filename and a matching, vulnerable runtime.
const pin = manifest.dependencies.fastify
assert.match(pin, /^5\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
const [, minor, patch] = pin.split('.').map(Number)
assert.ok(minor > 12 || (minor === 12 && patch >= 10), 'Expected the reviewed Fastify pin or later')
for (const service of ['server', 'playground']) {
  const fromService = createRequire(resolve(pkg, 'apps', service, 'index.js'))
  assert.equal(fromService('fastify/package.json').version, manifest.dependencies.fastify)
}
for (const file of ['desktop', 'docs/guides/desktop.md', 'node_modules/electron']) {
  assert.equal(existsSync(resolve(pkg, file)), false)
}
for (const path of Object.keys(read('package-lock.json').packages)) {
  assert.doesNotMatch(
    path,
    /node_modules\/(?:electron(?:-builder)?|@electron\/[^/]+|app-builder-lib|nsis)$/,
  )
}
const license = readFileSync(resolve(pkg, 'LICENSE'), 'utf8')
assert.match(license, /Apache License\s+Version 2\.0, January 2004/)
assert.match(license, /END OF TERMS AND CONDITIONS/)
const notices = readFileSync(resolve(pkg, 'apps/dashboard/dist/THIRD-PARTY.md'), 'utf8')
for (const name of [
  'react',
  'lucide-react',
  'd3-scale',
  'tailwindcss',
  '@fontsource-variable/inter',
  '@fontsource-variable/jetbrains-mono',
]) {
  const section = notices.split('\n## ').find((entry) => entry.startsWith(name + ' - '))
  assert.ok(section, 'Missing bundled notice for ' + name)
  assert.match(section, /Copyright/i)
  assert.match(
    section,
    name.startsWith('@fontsource-variable/')
      ? /SIL OPEN FONT LICENSE Version 1\.1/i
      : /Permission (?:is hereby granted|to use)/i,
  )
}
const readme = readFileSync(resolve(pkg, 'README.md'), 'utf8')
assert.match(readme, /npm install --save-exact chaos-lens\s/)
assert.match(
  readme,
  /!\[.*\]\(https:\/\/raw\.githubusercontent\.com\/.*field-notes-recovery\.png\)/,
)
for (const [, href] of readme.matchAll(/\]\(([^)]+)\)/g)) {
  assert.match(href, /^(https:\/\/|#)/, 'README link requires a repository checkout: ' + href)
}
const rejected = spawnSync(process.execPath, [bin, '--json', 'ci', '--private=SECRET_MARKER'], {
  encoding: 'utf8',
  timeout: 10000,
})
assert.equal(rejected.status, 2)
assert.doesNotMatch(rejected.stdout + rejected.stderr, /SECRET_MARKER/)
assert.match(JSON.parse(rejected.stdout).detail, /ci --help/)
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
