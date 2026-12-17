import { realpathSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
export function directory(path: string) {
  if (/^[/\\]{2}/.test(path)) throw Error('Use a local project directory.')
  try {
    const real = realpathSync(path)
    if (statSync(real).isDirectory()) return real
  } catch {
    /* Give one actionable diagnostic without reflecting a path. */
  }
  throw Error('Choose an existing local project directory.')
}
export function file(root: string, child: string, kind: string) {
  if (isAbsolute(child) || child.includes(':') || child.split(/[\\/]/).includes('..'))
    throw Error('Use a relative ' + kind + ' file inside the project.')
  try {
    const real = realpathSync(resolve(root, child))
    const rel = relative(root, real)
    if (!isAbsolute(rel) && !rel.startsWith('..' + sep) && statSync(real).isFile()) return real
  } catch {
    /* Missing or unreadable */
  }
  throw Error('The selected ' + kind + ' file is unavailable or outside the project.')
}
