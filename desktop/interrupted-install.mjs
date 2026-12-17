import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
// Smoke fixture only. No browser download or change to the user's cache.
// Simulate the Node close event for a signal-terminated installer.
import cp from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { EventEmitter } from 'node:events'
import { pathToFileURL } from 'node:url'
const original = cp.spawn
cp.spawn = (file, args, options) => {
  if (!args?.includes('install')) return original(file, args, options)
  const proc = new EventEmitter()
  const scratch = options.env?.TMPDIR
  if (scratch) {
    writeFileSync(join(scratch, 'partial.zip'), 'partial')
    writeFileSync('installer-path', scratch)
  }
  setImmediate(() => {
    if (process.argv[3] === 'spawn-error') proc.emit('error', new Error('EACCES'))
    else if (process.argv[3] === 'empty-install') proc.emit('close', 0, null)
    else if (process.argv[3] === 'download-error') proc.emit('close', 1, null)
    else proc.emit('close', null, 'SIGTERM')
  })
  return proc
}
syncBuiltinESMExports()
await import(pathToFileURL(process.argv[2]))
