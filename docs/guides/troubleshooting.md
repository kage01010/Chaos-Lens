# Troubleshooting

## Registered applications

Start with `npx --offline chaos-lens doctor --project notes` using your ID. If it reports `READY`, run a baseline. The diagnostic cannot test code it avoids loading. Inspect private runner errors by running the spec directly in the trusted project.

| Symptom                                 | First check                                                                                                                                                                             |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Invalid directory or unavailable suite  | Use the actual local package root. Confirm the package, relative config and every selected spec still exist inside it. Replace stale paths through Configure.                           |
| Missing or incompatible Playwright      | Install the reviewed project's locked dependencies. Check the [tested version matrix](compatibility.md). Install the matching engine in the same environment as the CLI.                |
| Local app unavailable                   | Start its server, match the exact loopback hostname and port and serve a 2xx root within 3.5 seconds. Check for a redirect or an IPv4 versus IPv6 binding mismatch.                     |
| Staging unchecked                       | Expected during diagnosis. Verify approval and synthetic data before an authorized run.                                                                                                 |
| Configuration error after doctor passes | Run the native file. Check its imports and use a single [supported configuration](projects.md). Start the server separately.                                                            |
| Unsupported                             | Check for cross-origin requests, popup windows, WebSockets or missing browser capabilities. Use a same-origin preview without live reload.                                              |
| Browser or timeout error                | Inspect the last event and native runner. A navigation error, action timeout, invalid selector or cleanup error needs its own diagnosis. The suite budget includes browser preparation. |
| Missing checks                          | Use the built-in page, navigate to the approved origin and await Playwright expectations. Skips and expected failures cannot establish a pass.                                          |
| Old comparison missing                  | Check revision, test fingerprint, platform, timeout and browser version. Select results within one revision or run a new pair.                                                          |
| Project API missing after upgrade       | Stop the older dashboard, build the new assets, restart the current CLI and reload the page.                                                                                            |

## Establish a known working path

Run these individually at the workspace root. The first three commands need no browser launch. The final command exercises Chromium, the fixture, assertions and local storage.

```sh
node --version
npm --version
npx --offline chaos-lens scenarios list
npx --offline chaos-lens run interrupted-save --mode corrected
```

Use Node 24.x at least 24.14 and npm. Source builds need pnpm 10.34.10. Expect ten presets and a corrected run with two passing checks. Record the UUID. If the command succeeds but the UI fails, start with the dashboard section.

## Installation and startup

| Symptom                                                              | What to do                                                                                                                                                                                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm` is unavailable                                                | Install the pinned version with `npm install --global pnpm@10.34.10` and reopen the terminal. If PowerShell blocks the script launcher, use `pnpm.cmd` for these commands.                                    |
| Unknown `.ts` extension, unsupported syntax or missing `node:sqlite` | Check the executable in this terminal with `node -p "process.execPath"`. Select the supported Node 24 runtime.                                                                                                |
| Missing workspace packages or frozen lockfile mismatch               | Run `pnpm install --frozen-lockfile` next to `pnpm-workspace.yaml`. Check that the source and lockfile came from the same revision. A new machine needs access to the packages, or a populated pnpm store.    |
| Chromium executable missing after installation                       | Run `npx --offline playwright install chromium --only-shell` in the same environment. Check whether `PLAYWRIGHT_BROWSERS_PATH` or the user account changed. The project launches Playwright's matching shell. |
| Linux reports missing browser libraries                              | Use `npx --offline playwright install --with-deps chromium --only-shell` on a machine where installing system dependencies is allowed.                                                                        |
| Windows file path or access errors                                   | Extract to a short, writable local directory and start there. Close other processes holding files before replacing a checkout.                                                                                |
| Node experimental API warning or Lucide client directive warning     | The fixture uses Node's TypeScript stripper and the dashboard is a client-only bundle. These warnings appeared on the verified build. Check the exit code and any separate errors.                            |

## Dashboard and playground

- **Missing assets or stale UI.** Reinstall the verified archive in a clean directory. For source builds run `pnpm build`, restart `pnpm start` and reload the printed URL. Browser integration tests also use the built files.
- **Address already in use.** Choose `npx --offline chaos-lens dashboard --port 4190`. The standalone playground uses a different port. A dashboard already has its own preview service.
- **403 or a disconnected dashboard.** Open the printed `http://127.0.0.1` address directly. The server checks host and origin. After a restart reload the whole page so it gets the new preview address.
- **My manual edit disappeared.** The preview is independent of the runner. Change the YAML in **Scenarios** to change the recorded input. Each run opens a clean context.
- **Runs are missing.** Check **Settings → Local storage** and compare it with the current directory for the CLI. Check retention and any active history filters. An ID from a screenshot or another checkout will not resolve in a new database.

## Interpret unexpected results

| Observation                                         | Next check                                                                                                                                                                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FAIL` or exit 1                                    | Read the failing assertion. The buggy Interrupted Save demonstration expects an empty editor and a passing Saved check. An unrelated mismatch needs investigation.                                                                                |
| `ERROR` or exit 2                                   | Read the recorded error or CLI message. Check the browser install, condition support, YAML and deadline. A failure to observe a field within its window is an execution error.                                                                    |
| `CANCELLED` or exit 130                             | Rerun after cancellation. A partial trace cannot establish that the checks passed.                                                                                                                                                                |
| Workflow ended before a scheduled condition         | The `at` clock starts after open and capability checks. Add a wait step or schedule the start earlier. A `within` window cannot trigger a condition missed during the workflow.                                                                   |
| Inconsistent results on a busy host                 | Run the same seed with `--pair`, then `--repeat 3`. Inspect actual request spans and the final observation. Use `within` for an eventual match or a final snapshot for stale updates. Raising the run timeout alone does not extend a fixed wait. |
| Recovery shows Unobserved                           | Check for the first Online event, a matching post-reconnect HTTP success and the corresponding completion state. A Saved label alone does not qualify.                                                                                            |
| Generated test fails to load or passes unexpectedly | Keep the spec directly in `regressions/` and run from the workspace root. Check `CHAOS_MODE` and whether the source was a baseline. Exports default to corrected mode.                                                                            |
| JSON parser fails                                   | Use `npx --offline chaos-lens ... --json` and read only stdout. Keep stderr separate. `run` returns an array and `replay` returns one object.                                                                                                     |

## Local evidence

**Back up first.** Stop all writers before copying the store. Preserve `runs.sqlite` with any `-wal` and `-shm` sidecars. A corrupt row is listed separately in history. Inspect the reported ID before deciding whether to discard that run. Avoid deleting the entire store to fix one result.

If an output already exists, move the previous report, spec or reduction files, or replay to obtain a new ID. Export commands refuse to overwrite files. Retention can reduce future history size. Exported files and free SQLite pages may still occupy disk space.

When reporting a defect, include the command, OS, Node and pnpm versions, browser version, fixture, mode, seed and a minimal synthetic reproduction. Remove local paths and sensitive values. See [Contributing](../../CONTRIBUTING.md) and [security reporting](../../SECURITY.md).

## 0.3.0 checks

Use the [code reference](diagnostics.md) for configuration, port conflicts, conflicting preferences and storage issues. After restarting the dashboard, choose Get started → Try Independent Sample to restart Field Notes. Matching registrations are reused. Keep port 4399 free. For installation and recovery see the [setup guide](setup.md) and [database guide](migration.md).
