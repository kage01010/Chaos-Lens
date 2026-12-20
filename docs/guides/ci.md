# GitHub Actions

All workflows require manual dispatch from a trusted revision. A push or pull request starts no jobs. Check included minutes and spending limits before starting a run.

- [Verify Chaos Lens](../../.github/workflows/ci.yml) checks source, Chromium, a separately installed CLI tarball and WebKit on Ubuntu, Windows and both macOS runner labels. Ubuntu skips dependency cache restoration.
- [Experimental Firefox](../../.github/workflows/firefox.yml) runs the independent probe on those same platforms. A failed probe fails that job and prevents the integrated test.
- [Windows desktop packaging](../../.github/workflows/desktop.yml) generates an unsigned installer and tests the packaged service in Node mode. Native windows and installation require separate manual checks.

The small [sample workflow](../../.github/workflows/reliability.yml) runs only the independent comparison on a single hosted Linux runner. It requests contents read access, pins actions to commits, disables persisted checkout credentials and requires no application secrets. The workflow is prepared only. Hosted execution remains unverified.

```sh
pnpm chaos-lens ci --sample --profile offline --policy strict
```

This starts a local sample on an ephemeral port and writes `artifacts/results.json` and `artifacts/summary.md`. It appends Markdown to [GITHUB_STEP_SUMMARY](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#adding-a-job-summary) when set. A temporary store is removed after the run. No workflow uploads artifacts. Do not upload the workspace, test logs, config, browser state or SQLite files.

To run a reviewed spec, start the application in a separate step, confirm readiness and replace the sample command. Stop your own server in an always-run cleanup step. Restrict workflows to trusted revisions. A spec can read the runner environment.

```sh
pnpm chaos-lens ci --directory ./samples/field-notes --origin http://127.0.0.1:4399 --config playwright.config.ts --suite tests/save.spec.ts --trust --profile viewport --timeout 45000 --output artifacts
```

Use a loopback development origin and one built-in profile. `--timeout` applies per run. The workflow job has a separate ten-minute ceiling. For raw JSON without pnpm banners use `node packages/cli/main.ts ci --sample`.

| Condition                                                        | strict | assertions | report-only |
| ---------------------------------------------------------------- | ------ | ---------- | ----------- |
| Compatible passing pair                                          | 0      | 0          | 0           |
| Passing baseline, disrupted mismatch                             | 1      | 1          | 0           |
| Inconclusive with a recorded mismatch, including failed baseline | 3      | 1          | 0           |
| Other inconclusive                                               | 3      | 0          | 0           |
| Infrastructure or usage error (including a missing browser)      | 2      | 2          | 2           |
| Cancellation                                                     | 130    | 130        | 130         |

The JSON status describes the evidence regardless of the selected exit policy. A report-only pass is not a proof of correct application behavior. Invalid command syntax and unwritable destinations may prevent artifact creation.
