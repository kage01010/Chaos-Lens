import { ZodError } from 'zod'

// For local terminal output only. Artifacts must use the fixed diagnostic fields.
export function errorDetail(value: unknown) {
  const issue = value instanceof ZodError ? value.issues[0] : undefined
  let message = issue
    ? (issue.path.join('.') || 'input') + ': ' + issue.message
    : value instanceof Error
      ? value.message
      : String(value)
  if (value instanceof SyntaxError) message = 'Invalid syntax. Check the input file.'
  if (value instanceof Error && 'path' in value) message = message.split(',')[0]
  return message
    .trim()
    .split(/[\r\n]/, 1)[0]
    .replace(/\p{Cc}/gu, ' ')
    .slice(0, 240)
}
export type Level = 'Ready' | 'Information' | 'Warning' | 'Error' | 'Unsupported'
export interface Diagnostic {
  code: string
  level: Level
  title: string
  field: string
  explanation: string
  action: string
  docs: string
}
export interface Inspection {
  name: string
  manager: string
  version: string | null
  configs: string[]
  specs: string[]
  browsers: string[]
}
export function note(
  n: number,
  level: Level,
  field: string,
  title: string,
  explanation: string,
  action: string,
): Diagnostic {
  return {
    code: 'CL-' + n,
    level,
    field,
    title,
    explanation,
    action,
    docs: 'docs/guides/diagnostics.md#cl-' + n,
  }
}
const cases: Array<[RegExp, number, string, string, string, string]> = [
  [
    /Duplicate (project|profile) ID|already registered/i,
    1014,
    'id',
    'ID already used',
    'An entry with this ID exists.',
    'Choose a unique ID or edit the existing entry.',
  ],
  [
    /^(?:profile(?: type)?|project(?: settings| registration)?|registration) changed\b|^Unknown preset:|^Choose a preset|^Repeat must|^Unknown CI policy/i,
    1014,
    'configuration',
    'Review configuration',
    'The selection is invalid or has changed.',
    'Check command options and review the current settings.',
  ],
  [
    /EADDRINUSE|address already in use/i,
    1010,
    'port',
    'Port in use',
    'Another process is listening on that port.',
    'Use dashboard --port 0 for an available port.',
  ],
  [
    /SQLITE|database|disk|ENOSPC|read.only|storage|locked/i,
    1006,
    'storage',
    'Store unavailable',
    'Access, a lock, disk capacity or the database format prevented this operation.',
    'Stop writers, back up the complete store and check permissions, space and version before retrying.',
  ],
  [
    /suite|spec|configuration file|config file|package file/i,
    1004,
    'config',
    'Check the selected files',
    'A required file is unavailable or outside the selected package.',
    'Inspect the project and select its relative config and spec paths.',
  ],
  [
    /playwright\/test|dependency|version mismatch/i,
    1002,
    'version',
    'Runner dependency mismatch',
    'The selected package needs a compatible Playwright Test installation.',
    'Install the project lockfile, check the compatibility matrix and rerun doctor.',
  ],
  [
    /browser|chromium|firefox|webkit/i,
    1003,
    'browser',
    'Browser initialization failed',
    'The browser may be missing or unable to open a tab.',
    'Install the matching browser from your trusted project and run doctor.',
  ],
  [
    /origin|server unavailable/i,
    1005,
    'origin',
    'Application unavailable',
    'The origin is invalid or the root did not respond.',
    'Check the approved host, scheme and port. Start the server and serve a successful root document.',
  ],
  [
    /directory|ENOENT|EACCES|EPERM/i,
    1001,
    'directory',
    'Directory unavailable',
    'The project directory is missing or inaccessible.',
    'Select a readable local package directory.',
  ],
  [
    /cancel|abort/i,
    1007,
    'execution',
    'Execution cancelled',
    'Only partial evidence may be available.',
    'Check history and application state before choosing to run again.',
  ],
  [
    /timeout|deadline/i,
    1008,
    'timeout',
    'Check the time budget',
    'The configured budget was invalid or elapsed.',
    'Use 3000–300000 ms for project runs and inspect the last observed event.',
  ],
  [
    /not found|unreadable|corrupt/i,
    1013,
    'id',
    'Record unavailable',
    'The selected item was removed or could not be read.',
    'Check the ID and refresh the list in the selected store.',
  ],
  [
    /unsupported|condition|profile/i,
    1009,
    'profile',
    'Unsupported configuration',
    'This condition or its values are incompatible with the selected browser.',
    'Choose a supported profile and check its ranges.',
  ],
  [
    /report|export|EEXIST/i,
    1011,
    'report',
    'Report could not be saved',
    'The destination may already exist or be unwritable.',
    'Choose a different filename and check write access.',
  ],
  [
    /desktop/i,
    1012,
    'desktop',
    'Desktop startup interrupted',
    'A local resource could not be opened.',
    'Close other instances, check your user data directory and restart.',
  ],
  [
    /project|id|register|trust|authorization|field|invalid|settings/i,
    1014,
    'project',
    'Review configuration',
    'The registration or inputs were rejected.',
    'Check the ID, required fields and authorization. Refresh stale settings.',
  ],
]
export function diagnostic(value: unknown) {
  const message = errorDetail(value)
  const row = cases.find(([re]) => re.test(message))
  if (!row)
    return note(
      1099,
      'Error',
      'operation',
      'Operation interrupted',
      'The requested operation could not be completed.',
      'Check the local service, review history and retry only after confirming the current state.',
    )
  return note(row[1], row[1] === 1009 ? 'Unsupported' : 'Error', row[2], row[3], row[4], row[5])
}
