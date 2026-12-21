import { realpathSync, statSync } from 'node:fs'
import { isAbsolute, parse, relative, resolve, sep } from 'node:path'
export function directory(path: string) {
  if (/^[/\\]{2}/.test(path)) throw Error('Use a local project directory.')
  try {
    if (!path.trim() || path.includes('\0')) throw Error()
    const real = realpathSync(path)
    if (!isAbsolute(real) || /^[/\\]{2}/.test(real) || real === parse(real).root) throw Error()
    if (statSync(real).isDirectory()) return real
  } catch {
    /* Give one actionable diagnostic without reflecting a path. */
  }
  throw Error('Choose an existing local project directory.')
}
export function insideProject(root: string, resolved: string) {
  const rel = relative(root, resolved)
  return rel !== '' && rel !== '..' && !isAbsolute(rel) && !rel.startsWith('..' + sep)
}
export function file(root: string, child: string, kind: string) {
  if (isAbsolute(child) || child.includes(':') || child.split(/[\\/]/).includes('..'))
    throw Error('Use a relative ' + kind + ' file inside the project.')
  try {
    const real = realpathSync(resolve(root, child))
    if (insideProject(root, real) && statSync(real).isFile()) return real
  } catch {
    /* Missing or unreadable */
  }
  throw Error('The selected ' + kind + ' file is unavailable or outside the project.')
}
