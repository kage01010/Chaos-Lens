import { createRequire } from 'node:module'
import { rewriteAssets } from './package-assets.mjs'
import fs from 'node:fs'
import { join, dirname } from 'node:path'
import ts from 'typescript'
const target = 'dist/package'
const manifest = (dir) => JSON.parse(fs.readFileSync(join(dir, 'package.json'), 'utf8'))
const {
  name,
  version,
  description,
  keywords,
  repository,
  homepage,
  bugs,
  license,
  engines,
  devDependencies,
} = manifest('.')
const dependencies = { '@playwright/test': devDependencies['@playwright/test'] }
function copy(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const source = join(dir, f.name)
    if (f.isDirectory()) {
      if (!['node_modules', 'dist', 'test-results', 'playwright-report'].includes(f.name))
        copy(source)
    } else if (f.isFile() && /\.(ts|mjs|html|yaml)$/.test(source)) {
      let text = fs.readFileSync(source, 'utf8')
      if (source.endsWith('.ts')) {
        text = ts.transpileModule(text, {
          compilerOptions: {
            target: ts.ScriptTarget.ES2023,
            module: ts.ModuleKind.ESNext,
            verbatimModuleSyntax: true,
            rewriteRelativeImportExtensions: true,
          },
        }).outputText
        text = rewriteAssets(source, text)
      }
      const dest = join(target, source.replace(/\.ts$/, '.js'))
      fs.mkdirSync(dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
    }
  }
}
fs.rmSync(target, { recursive: true, force: true })
for (const dir of [
  ...fs.readdirSync('packages').map((p) => join('packages', p)),
  'apps/server',
  'apps/playground',
]) {
  Object.assign(dependencies, manifest(dir).dependencies)
  copy(dir)
}
copy('examples')
copy('samples/field-notes')
const guides = fs
  .readdirSync('docs/guides')
  .filter((f) => f.endsWith('.md') && f !== 'desktop.md')
  .map((f) => join('docs/guides', f))
for (const f of [
  'samples/field-notes/package.json',
  'apps/dashboard/dist',
  ...guides,
  'README.md',
  'SECURITY.md',
  'CHANGELOG.md',
  'scripts/browser-probe.mjs',
  'samples/field-notes/README.md',
  'LICENSE',
])
  fs.cpSync(f, join(target, f), { recursive: true })
// The npm build ships runnable JS and text guides. Keep media and developer-only
// references in the source archive without leaving broken links in the package.
for (const file of [
  'README.md',
  'CHANGELOG.md',
  'SECURITY.md',
  'samples/field-notes/README.md',
  ...guides,
]) {
  const dest = join(target, file)
  const content = fs
    .readFileSync(dest, 'utf8')
    .replace(/(!?)\[([^\]\n]+)\]\(([^)\s]+)\)/g, (match, image, label, href) => {
      if (/^(?:[a-z]+:|#)/i.test(href)) return match
      const [relative] = href.split('#')
      const original = join(dirname(file), relative)
      if (!fs.existsSync(original))
        throw Error('Missing documentation target in ' + file + ': ' + href)
      if (file === 'README.md' && (image || relative.endsWith('.webm'))) return ''
      if (fs.existsSync(join(target, original))) return match
      if (relative.endsWith('.ts') && fs.existsSync(join(target, original.replace(/\.ts$/, '.js'))))
        return match.replace(href, href.replace(/\.ts$/, '.js'))
      return (
        (image ? 'Image in source archive · ' : '') + label + (image ? '' : ' (source archive)')
      )
    })
  fs.writeFileSync(dest, content.replace(/^\*\*\*\* · /gm, '').replace(/\n{3,}/g, '\n\n'))
}
const dashboard = createRequire(new URL('../apps/dashboard/package.json', import.meta.url))
for (const font of ['inter', 'jetbrains-mono'])
  fs.appendFileSync(
    join(target, 'apps/dashboard/dist/THIRD-PARTY.md'),
    '\n## ' +
      font +
      '\n\n' +
      fs.readFileSync(
        join(
          dirname(dashboard.resolve('@fontsource-variable/' + font + '/package.json')),
          'LICENSE',
        ),
        'utf8',
      ),
  )
const bin = { 'chaos-lens': 'packages/cli/launch.js' }
fs.chmodSync(join(target, bin[name]), 0o755)
fs.writeFileSync(
  join(target, 'package.json'),
  JSON.stringify(
    {
      name,
      version,
      description,
      keywords,
      repository,
      homepage,
      bugs,
      license,
      engines,
      type: 'module',
      bin,
      dependencies,
    },
    null,
    2,
  ) + '\n',
)
