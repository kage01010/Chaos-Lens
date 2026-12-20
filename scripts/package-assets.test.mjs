import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { join } from 'node:path'
import server from '../apps/server/package.json' with { type: 'json' }
import playground from '../apps/playground/package.json' with { type: 'json' }
import { rewriteAssets } from './package-assets.mjs'

test('both npm services pin the same patched Fastify 5 release', () => {
  const version = server.dependencies.fastify
  assert.equal(playground.dependencies.fastify, version)
  assert.match(version, /^5\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  const [, minor, patch] = version.split('.').map(Number)
  assert.ok(
    minor > 12 || (minor === 12 && patch >= 10),
    'GHSA-7qrp-hgc9-5878 requires Fastify 5.12.10 or later',
  )
})

test('a semantic fixture change or missing adapter asset stops packaging', () => {
  const source = join('apps', 'playground', 'index.ts')
  assert.throws(
    () => rewriteAssets(source, "stripTypeScriptTypes(asset('fixture.ts'), { mode: 'strip' })"),
    /Expected one asset/,
  )
  assert.throws(
    () =>
      rewriteAssets(
        join('packages', 'engine', 'adapter', 'runner.ts'),
        "new URL('hooks.ts', import.meta.url)",
      ),
    /reporter/,
  )
  assert.equal(
    rewriteAssets(source, "stripTypeScriptTypes(asset('fixture.ts'))"),
    "asset('fixture.js')",
  )
})
