import { join } from 'node:path'

export function rewriteAssets(source, code) {
  const required = (before, after) => {
    if (code.split(before).length !== 2)
      throw Error('Expected one asset reference in ' + source + ': ' + before)
    code = code.replace(before, after)
  }
  if (source === join('apps', 'playground', 'index.ts'))
    required("stripTypeScriptTypes(asset('fixture.ts'))", "asset('fixture.js')")
  if (source === join('packages', 'engine', 'adapter', 'runner.ts'))
    for (const module of ['hooks', 'reporter'])
      required("new URL('" + module + ".ts',", "new URL('" + module + ".js',")
  return code
}
