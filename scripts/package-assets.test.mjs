import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { readFileSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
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

test('the installed verifier rejects a stale archive even if both services agree with it', (t) => {
  const tmp = mkdtempDisposableSync(join(tmpdir(), 'lens-stale-'))
  t.after(() => tmp.remove())
  const modules = join(tmp.path, 'node_modules')
  const pkg = join(modules, 'chaos-lens')
  const fastify = join(modules, 'fastify')
  mkdirSync(pkg, { recursive: true })
  mkdirSync(fastify)
  writeFileSync(
    join(pkg, 'package.json'),
    JSON.stringify({
      name: 'chaos-lens',
      license: 'Apache-2.0',
      bin: { 'chaos-lens': 'never-run.js' },
      dependencies: { fastify: '5.12.9' },
    }),
  )
  writeFileSync(join(fastify, 'package.json'), JSON.stringify({ version: '5.12.9' }))
  const verifier = fileURLToPath(new URL('./verify-installed.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [verifier], { cwd: tmp.path, encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Expected the reviewed Fastify pin/)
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

test('npm verification and desktop packaging use isolated jobs without shared dependency caches', () => {
  const load = createRequire(new URL('../packages/scenarios/package.json', import.meta.url))
  const { parse } = load('yaml')
  for (const name of ['ci', 'desktop']) {
    const url = new URL('../.github/workflows/' + name + '.yml', import.meta.url)
    const workflow = parse(readFileSync(url, 'utf8'))
    if (name === 'ci')
      assert.deepEqual(workflow.on, {
        workflow_dispatch: null,
        pull_request: { branches: ['main'] },
      })
    else assert.equal(workflow.on, 'workflow_dispatch')
    assert.deepEqual(workflow.permissions, { contents: 'read' })
    for (const job of Object.values(workflow.jobs)) {
      assert.equal(job.permissions, undefined)
      assert.ok(job.steps)
      for (const step of job.steps) {
        if (step.uses?.startsWith('pnpm/action-setup@')) assert.equal(step.with.cache, false)
        if (step.uses?.startsWith('actions/setup-node@')) {
          assert.equal(step.with['package-manager-cache'], false)
          assert.equal(step.with.cache, undefined)
        }
        assert.doesNotMatch(
          step.uses ?? '',
          /^actions\/(?:cache|upload-artifact|download-artifact)(?:@|\/)/,
        )
        assert.doesNotMatch(step.run ?? '', /\b(?:npm|pnpm) publish\b|\bgh release create\b/)
        if (name === 'ci')
          assert.doesNotMatch(
            step.run ?? '',
            /desktop:|--prefix[= ]desktop|desktop\/(?:build|node_modules|runtime)/,
          )
      }
    }
  }
})
