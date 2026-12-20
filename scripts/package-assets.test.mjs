import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { join } from 'node:path'
import { rewriteAssets } from './package-assets.mjs'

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
