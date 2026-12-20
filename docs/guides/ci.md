# CI integration

Use an isolated, trusted job with Node 24.x and the reviewed npm project lockfile. Generate that lockfile during [setup](setup.md). If the lock references a tarball, provide the exact same file. Check its integrity against the reviewed archive before running the job. Several candidate builds share a version and filename. Provision browser dependencies on the runner. No desktop setup is needed.

```sh
npm ci
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens ci --sample --profile offline --policy strict
```

This starts a local sample on an ephemeral port and writes `artifacts/results.json` and `artifacts/summary.md`. It appends Markdown to [GITHUB_STEP_SUMMARY](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#adding-a-job-summary) when set. A temporary store is removed after the run. The sample workflow leaves the summaries on the runner. Do not upload the workspace, test logs, config, browser state or SQLite files.

To run a reviewed spec, start the application in a separate step, confirm readiness and replace the sample command. Stop your own server in an always-run cleanup step. Restrict workflows to trusted revisions. A spec can read the runner environment.

```sh
npx --offline chaos-lens ci --directory ./my-editor --origin http://127.0.0.1:4399 --config playwright.config.ts --suite tests/save.spec.ts --trust --profile viewport --timeout 45000 --output artifacts
```

Use a loopback development origin and one built-in profile. `--timeout` applies per run. Set a separate job deadline. The CLI writes JSON to stdout and can include a fixed usage hint. It excludes raw exception text from CI results. Shell tracing and suite code can expose inputs independently. Keep secrets out of arguments and review [CI privacy](../../SECURITY.md#ci-logs-and-artifacts).

| Condition                                                        | strict | assertions | report-only |
| ---------------------------------------------------------------- | ------ | ---------- | ----------- |
| Compatible passing pair                                          | 0      | 0          | 0           |
| Passing baseline, disrupted mismatch                             | 1      | 1          | 0           |
| Inconclusive with a recorded mismatch, including failed baseline | 3      | 1          | 0           |
| Other inconclusive                                               | 3      | 0          | 0           |
| Infrastructure or usage error (including a missing browser)      | 2      | 2          | 2           |
| Cancellation                                                     | 130    | 130        | 130         |

The JSON status describes the evidence regardless of the selected exit policy. Only `status=success` indicates a compatible passing comparison. Invalid command syntax and unwritable destinations may prevent artifact creation.

## Manual GitHub Actions

The workflows in this source tree require manual dispatch from a trusted revision. GitHub can run separately configured security checks. Check included minutes and spending limits before starting a run.

- [Verify Chaos Lens](../../.github/workflows/ci.yml) checks source, Chromium, a separately installed CLI tarball and WebKit on Ubuntu, Windows and both macOS runner labels. The verification and desktop workflows both skip package-manager cache restoration and saving. They build in separate jobs and exchange no artifacts.
- [Experimental Firefox](../../.github/workflows/firefox.yml) runs the independent probe on those same platforms. A failed probe fails that job and prevents the integrated test.
- [Windows desktop packaging](../../.github/workflows/desktop.yml) is deferred. It uses separate npm locks for the native tools and service. The desktop service still pins Fastify 5.12.9, so its dependency check will stop packaging against the newer npm candidate. Do not use desktop build outputs for npm releases.

The small [sample workflow](../../.github/workflows/reliability.yml) runs only the independent comparison on a single hosted Linux runner. It requests contents read access, pins actions to commits, disables persisted checkout credentials and requires no application secrets. The workflow is prepared only. Hosted execution remains unverified.

Firefox and desktop workflows are separate from npm qualification. Runner labels describe planned coverage. Only local Windows x64 has been exercised here.
