// Run after building the unpacked Windows application with the pinned desktop tools.
import { fork } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'

const source = dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const builder = createRequire(require.resolve('app-builder-lib'))
const universal = createRequire(builder.resolve('@electron/universal'))
const semver = builder('semver')
const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))

test('desktop build resolves the reviewed semver and matcher versions at each consumer', () => {
  assert(semver.gte(builder('semver/package.json').version, '7.8.6'))
  for (const consumer of [builder, universal])
    assert(semver.gte(consumer('minimatch/package.json').version, '11.0.13'))
  assert(semver.valid(manifest.version))
  assert.equal(semver.coerce('v' + manifest.version).version, manifest.version.split('-')[0])
})
test('builder retains nested production files and excludes test files', () => {
  const { FileMatcher } = builder('app-builder-lib/out/fileMatcher')
  const filter = new FileMatcher(source, source, (x) => x, [
    'main.cjs',
    'preload.cjs',
    'assets',
    '!assets/**/*.test.js',
  ]).createFilter()
  const file = { isDirectory: () => false }
  for (const name of ['main.cjs', 'preload.cjs', 'assets/nested/entry.js', 'assets/.hidden'])
    assert.equal(filter(join(source, name), file), true, name)
  for (const name of ['ready.cjs', 'main.cjs.bak', 'assets/nested/tool.test.js', 'other.js'])
    assert.equal(filter(join(source, name), file), false, name)
  const { minimatch } = universal('minimatch')
  assert(minimatch('Contents/MacOS/helper.node', '*.node', { matchBase: true }))
  assert(!minimatch('Contents/MacOS/helper.js', '*.node', { matchBase: true }))
})
test('the unpacked application contains exactly the approved shell assets', () => {
  const asar = builder('@electron/asar')
  const archive = join(source, 'dist/build/win-unpacked/resources/app.asar')
  const files = ['icon.png', 'loading.html', 'main.cjs', 'preload.cjs']
  assert.deepEqual(
    asar
      .listPackage(archive)
      .map((name) => name.replace(/^[/\\]/, ''))
      .sort(),
    [...files, 'package.json'].sort(),
  )
  const pkg = JSON.parse(asar.extractFile(archive, 'package.json').toString('utf8'))
  assert.equal(pkg.main, 'main.cjs')
  assert.equal(pkg.version, manifest.version)
  for (const file of files)
    assert(asar.extractFile(archive, file).equals(readFileSync(join(source, file))), file)
})

test('both legacy consumers use the reviewed glob and preserve Windows path matching', async (t) => {
  const asar = createRequire(builder.resolve('@electron/asar'))
  const rimraf = createRequire(require.resolve('rimraf'))
  const tmp = mkdtempSync(join(tmpdir(), 'Lens archive Ω '))
  t.after(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }))
  for (const consumer of [asar, rimraf]) {
    const adapter = createRequire(consumer.resolve('glob'))
    assert.equal(consumer('glob/package.json').name, '@chaos-lens/callback-glob')
    assert.equal(adapter('modern-glob/package.json').version, '14.0.9')
  }

  const root = join(tmp, 'source')
  const file = join(root, 'nested', 'one.js')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, 'const x = 1')
  writeFileSync(join(root, '.hidden'), 'keep')
  const pattern = join(root, 'nested', '*.js')
  const match = rimraf('glob')
  assert.equal(match.hasMagic(file), false)
  assert.equal(match.hasMagic(pattern), true)
  assert.deepEqual(match.sync(pattern), [file])
  assert.deepEqual(await promisify(match)(pattern, { nosort: true, silent: true }), [file])

  const pack = builder('@electron/asar')
  const archive = join(tmp, 'test.asar')
  await pack.createPackage(root, archive)
  assert.equal(pack.extractFile(archive, 'nested/one.js').toString(), 'const x = 1')
  assert.equal(pack.extractFile(archive, '.hidden').toString(), 'keep')
  await promisify(require('rimraf'))(file)
  assert.equal(readFileSync(join(root, '.hidden'), 'utf8'), 'keep')
  assert.throws(() => readFileSync(file), { code: 'ENOENT' })
})

test('desktop tools resolve patched tar and preserve archive and header extraction', async (t) => {
  const rebuild = createRequire(builder.resolve('@electron/rebuild'))
  const gyp = createRequire(rebuild.resolve('node-gyp'))
  for (const consumer of [builder, gyp]) {
    assert.equal(consumer('tar/package.json').version, '8.1.10')
  }
  const root = mkdtempSync(join(tmpdir(), 'Lens tar Ω '))
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }))
  const input = join(root, 'input')
  const file = join(root, 'headers.tar.gz')
  mkdirSync(input)
  writeFileSync(join(input, 'node.h'), 'header')
  writeFileSync(join(input, 'other.txt'), 'other')
  await builder('tar').create({ file, gzip: true, cwd: input, portable: true, prefix: 'node' }, [
    '.',
  ])
  const tools = join(root, 'tools')
  mkdirSync(tools)
  await builder('tar').extract({ file, cwd: tools, strip: 1 })
  assert.equal(readFileSync(join(tools, 'other.txt'), 'utf8'), 'other')

  // Exercise the actual rebuild worker, including node-gyp's streaming tar reader.
  const headers = 'node-v24.24.0-headers.tar.gz'
  const files = new Map([
    [headers, readFileSync(file)],
    ['win-x64/node.lib', Buffer.from('fixture')],
  ])
  const sums = Array.from(
    files,
    ([name, data]) => createHash('sha256').update(data).digest('hex') + '  ' + name,
  ).join('\n')
  files.set('SHASUMS256.txt', Buffer.from(sums))
  const server = createServer((req, res) => {
    const data = files.get(req.url.replace(/^\/v24\.24\.0\//, ''))
    res.writeHead(data ? 200 : 404).end(data)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const worker = fork(
    join(dirname(builder.resolve('@electron/rebuild')), 'module-type/node-gyp/worker.js'),
    {
      timeout: 30000,
      execArgv: [],
    },
  )
  const exit = once(worker, 'exit')
  worker.send({
    devDir: join(root, 'dev'),
    extraNodeGypArgs: [],
    nodeGypArgs: [
      'node',
      'node-gyp',
      'install',
      '--target=24.24.0',
      '--arch=x64',
      '--dist-url=http://127.0.0.1:' + server.address().port,
    ],
  })
  assert.deepEqual(await exit, [0, null])
  const out = join(root, 'dev', '24.24.0')
  assert.equal(readFileSync(join(out, 'node.h'), 'utf8'), 'header')
  assert.throws(() => readFileSync(join(out, 'other.txt')), { code: 'ENOENT' })
})
