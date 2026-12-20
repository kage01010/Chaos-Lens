// Run after building the unpacked Windows application with the pinned desktop tools.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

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
