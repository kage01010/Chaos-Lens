import { readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { schema } from './index.ts'

const json = JSON.stringify(z.toJSONSchema(schema, { io: 'input' }), null, 2) + '\n'
if (process.argv.includes('--check')) {
  if (readFileSync('schema.json', 'utf8') !== json) {
    console.error('schema.json is stale. Run pnpm schema and review the diff.')
    process.exitCode = 1
  }
} else {
  writeFileSync('schema.json', json)
}
