#!/usr/bin/env node
import { nodeProblem } from '../shared/runtime.ts'

// This file and its single dependency must load before SQLite or the CLI.
const problem = nodeProblem(process.versions.node)
if (problem) {
  console.error(problem)
  process.exitCode = 2
} else {
  await import('./main.ts')
}
