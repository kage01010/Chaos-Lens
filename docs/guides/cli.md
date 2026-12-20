# Command-line guide

Run commands in your npm project after [installation](../../README.md#get-started). The CLI starts a private fixture service for a playground experiment. Start your own application separately for project runs. Start the browser dashboard separately with `npx --offline chaos-lens dashboard --port 0`. Append `--help` to a command for its options.

## Registered suites

[Register a project](projects.md) before using these commands. With Field Notes running and registered as `notes`, the normal sequence is

```sh
npx --offline chaos-lens projects list
npx --offline chaos-lens doctor --project notes
npx --offline chaos-lens suites list --project notes
npx --offline chaos-lens run --project notes --suite save --baseline
npx --offline chaos-lens run --project notes --suite save --compare --profile offline --json
npx --offline chaos-lens history --project notes
```

The JSON execution response has `runs` and, for a completed pair, `comparison`. Inspect both outcomes. Project execution exits 0 for passes, 1 for a recorded baseline or disrupted assertion failure, 2 for usage, execution, incompatible or incomplete evidence and 130 for cancellation. An assertion failure in a baseline makes the comparison inconclusive. `compare` is an inspection command. Its exit code describes the command. Use the reported outcome to interpret a pair. [Reports and measured limits](project-results.md) · [Staging consent](staging.md)

## Playground commands

### Start with a control

```sh
npx --offline chaos-lens scenarios list
npx --offline chaos-lens run interrupted-save --mode buggy --pair --seed 42
npx --offline chaos-lens history
```

Run the lines separately. The pair intentionally exits with 1. It first runs with conditions disabled, then enables the recorded conditions. In history, look for `baseline=false`, mode `buggy` and outcome `FAIL`. History lists newest first. Use the full UUID. A run ID only resolves in the store that contains it.

| Goal                                                | Invocation after `npx --offline chaos-lens`                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Create optional local settings once                 | `init`                                                                               |
| Serve the dashboard or standalone preview           | `dashboard --port 4190` or `playground --port 4174`                                  |
| Override the experiment deadline in milliseconds    | `run interrupted-upload --timeout 20000 --mode corrected`                            |
| Disable conditions                                  | `run budget-device --baseline --mode buggy`                                          |
| Repeat a YAML scenario                              | `run node_modules/chaos-lens/examples/retry-window.yaml --mode corrected --repeat 3` |
| Check all presets in sequence                       | `run --all --mode corrected`                                                         |
| Repeat the original configuration                   | `replay RUN_ID`                                                                      |
| Keep conditions and viewport, change implementation | `replay RUN_ID --mode corrected`                                                     |
| Compare duration, recovery and checks               | `compare FIRST_ID SECOND_ID`                                                         |
| Save a report                                       | `report RUN_ID --format html` (also `md` or `json`)                                  |
| Export a completed run                              | `export RUN_ID --format playwright`                                                  |
| Try a smaller reproduction                          | `minimize RUN_ID --budget 10`                                                        |
| Remove a stored run and screenshot                  | `delete RUN_ID`                                                                      |

Replace the uppercase IDs with recorded UUIDs. Compare reports the second duration minus the first. A replay keeps the original baseline flag. To restore a disruption after running a baseline, use `run` with the same preset. `--pair` and `--baseline` are mutually exclusive. A repeat count of 1–100 applies to each selected preset and repeats both halves of a pair.

## Capture the ID without copying it

For generated tests, install `npm install -D --save-exact @playwright/test@1.66.0` in the same npm project first. Use a project without unrelated Playwright configuration. These examples deliberately run a single failing experiment. They stop on an unexpected exit code, replay its corrected counterpart, compare both runs, save HTML, export the failing workflow and run the generated test. Use a shell with `CHAOS_MODE` unset.

### PowerShell

```powershell
$rows = npx --offline chaos-lens run interrupted-save --mode buggy --json
if ($LASTEXITCODE -ne 1) { throw "Expected an assertion mismatch" }
$failed = @($rows | ConvertFrom-Json)[0]
$fixed = npx --offline chaos-lens replay $failed.id --mode corrected --json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw "Corrected replay failed" }
npx --offline chaos-lens compare $failed.id $fixed.id
npx --offline chaos-lens report $failed.id --format html
npx --offline chaos-lens export $failed.id --format playwright
npx --offline playwright test "$($failed.id).spec.ts"
```

### Bash

```bash
set -e
status=0
rows=$(npx --offline chaos-lens run interrupted-save --mode buggy --json) || status=$?
if [ "$status" -ne 1 ]; then echo "Expected an assertion mismatch" >&2; exit 1; fi
failed=$(printf '%s' "$rows" | node -p "JSON.parse(require('node:fs').readFileSync(0, 'utf8'))[0].id")
fixed=$(npx --offline chaos-lens replay "$failed" --mode corrected --json)
passed=$(printf '%s' "$fixed" | node -p "JSON.parse(require('node:fs').readFileSync(0, 'utf8')).id")
npx --offline chaos-lens compare "$failed" "$passed"
npx --offline chaos-lens report "$failed" --format html
npx --offline chaos-lens export "$failed" --format playwright
npx --offline playwright test "$failed.spec.ts"
```

Reports are created in the configured storage directory. Exports go to `regressions/`. Both commands refuse to overwrite a file. Replay to get a new ID or move the old file. For a downloaded test, keep the `.spec.ts` extension and place it directly inside `regressions/`. Review field values before sharing.

## Test the export

Playwright defaults to corrected mode. Substitute your downloaded filename in these examples or use a source checkout to run the included [Interrupted Save spec](../../regressions/interrupted-save.spec.ts). The buggy run should exit with 1 for **text-preserved · editor**. A launch error or timeout is a different failure.

```bash
CHAOS_MODE=buggy npx --offline playwright test interrupted-save.spec.ts
npx --offline playwright test interrupted-save.spec.ts
```

```powershell
$env:CHAOS_MODE = 'buggy'
try { npx --offline playwright test interrupted-save.spec.ts }
finally { Remove-Item Env:CHAOS_MODE }
npx --offline playwright test interrupted-save.spec.ts
```

## Automate with JSON

`npx --offline chaos-lens run interrupted-save --mode corrected --json` writes an array of summaries to stdout. `replay --json` returns one summary. `history --json` returns compact rows with outcome, baseline and seed. A completed run can still have a failed check. Inspect `checks[].pass` and the process exit code. Use `report` with `--format json` to write the entire trace and optional screenshot. Warnings go to stderr.

| Code | Meaning                                                  |
| ---- | -------------------------------------------------------- |
| 0    | All requested runs passed or a utility command completed |
| 1    | A completed run had at least one assertion mismatch      |
| 2    | Usage, configuration, storage or execution error         |
| 130  | An active experiment was cancelled                       |

The table applies to ordinary runs. [CI policies](ci.md) have separate exit semantics. Strict CI returns 3 for inconclusive comparisons. In a batch the highest applicable exit code wins. Press Ctrl+C to cancel. See [setup](setup.md#reducing-a-failure) for reduction evidence and [troubleshooting](troubleshooting.md) for runtime errors.

## Packaged CLI and automation

After [local installation](setup.md), the CLI starts the dashboard when run without arguments. The compiled sample uses `playwright.config.js` and `tests/save.spec.js`. The source checkout uses TypeScript.

```sh
npx --offline chaos-lens --version
npx --offline chaos-lens projects inspect node_modules/chaos-lens/samples/field-notes
npx --offline chaos-lens profiles list
npx --offline chaos-lens ci --sample --policy strict
```

[Custom profile import and export](profiles.md) · [Automation policies and exit codes](ci.md) · [Report options](reports.md). Source exports run under the checkout's regressions directory. A packaged export expects local installations of chaos-lens and @playwright/test 1.66.0 at the consuming project root. Use the matching browser and place the spec under regressions.
