# Chaos Lens

**Break it before your users do.** Chaos Lens runs your Playwright test locally, first under normal conditions and then with a disruption such as a network outage. Compare the timelines to see what failed and whether the app recovered.

**npm and GitHub candidate · 0.3.1-rc.2** · [Apache-2.0](LICENSE)

**[Watch the 73-second demo](docs/images/field-notes-save.webm)** · [Get started](#get-started) · [Connect a project](docs/guides/projects.md) · [Browser support](#browser-support)

![Chaos Lens showing five baseline checks and seven outage checks. The selected POST returned HTTP 204 after reconnection.](docs/images/field-notes-recovery.png)

**Would your test catch a missing save?** Our old Field Notes test passed even when we disabled the write in a local copy. Reloading restored the draft from session storage. The corrected test checks the actual request and response. [See the failing trace and reproduce the fix](docs/guides/missing-write.md).

## Get started

Install with **npm** in a new directory. Use Node.js 24.x from 24.14.0. The tested environment is Windows x64 with Node 24.24.0. The package includes the CLI, engine and built browser dashboard. **No Electron app or Windows installer is required.**

### Local npm archive

Use this candidate only for local evaluation. Multiple builds share the filename `chaos-lens-0.3.1-rc.2.tgz`. Check the SHA-256 against the handoff for the exact revision before installing. The current candidate requires Fastify 5.12.10. Avoid earlier archives that pin 5.12.9. Registry availability remains unconfirmed.

```sh
npm init -y
npm install --save-exact ./chaos-lens-0.3.1-rc.2.tgz
npm ls fastify --all
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens doctor
npx --offline chaos-lens dashboard --port 0
```

Open the printed `http://127.0.0.1` address in a browser. Keep the terminal running and use Ctrl+C to stop. The `--offline` flag prevents npx from fetching a missing CLI. Playwright can still download its matching browser. Once a stable version is approved and published, replace the archive install with `npm install --save-exact chaos-lens@0.3.1` if that version is confirmed. [Setup and source builds](docs/guides/setup.md) · [Troubleshooting](docs/guides/troubleshooting.md)

## Try Field Notes

1. Choose **Try Independent Sample** under **Get started**. Review the [spec](samples/field-notes/tests/save.spec.ts) and [configuration](samples/field-notes/playwright.config.ts).
2. Select **Inspect project**, confirm trust after review, then **Check readiness** and **Register project**.
3. Choose **Run experiment → Temporary outage → Review experiment → Run comparison**. Follow the outage, reconnection and save on the timeline. [Dashboard walkthrough](docs/guides/demo-v03.md)

The dashboard can inspect projects under its launch directory, the bundled sample and previously registered project roots. Start it from a trusted workspace, not a drive root. For projects elsewhere, register them with the CLI first. Setup requests share a burst limit of eight, with one request restored per second.

For a terminal-only check, run this after setup. It starts a temporary sample, writes JSON and Markdown summaries under `artifacts/`, then closes the server. Strict mode returns a nonzero exit code for failed or inconclusive comparisons.

```sh
npx --offline chaos-lens ci --sample --profile offline --policy strict
```

## Test your own app

Start your local app separately. Review its dependencies, configuration and specs before granting trust. **Project code runs with your user permissions.** Use synthetic data and a single approved origin. Never target production. [Security policy](SECURITY.md)

```sh
npx --offline chaos-lens projects inspect "../my-editor"
npx --offline chaos-lens projects add editor --directory "../my-editor" --origin http://127.0.0.1:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --trust
npx --offline chaos-lens doctor --project editor
npx --offline chaos-lens run --project editor --suite save --compare --profile offline
```

- **Reproduce** a failure with a [browser profile](docs/guides/profiles.md) or try ten [playground scenarios](docs/scenarios/README.md) with buggy and corrected implementations.
- **Inspect** requests, assertions and recovery on a [shared timeline](docs/guides/timeline.md). Export [offline reports](docs/guides/reports.md) in HTML, Markdown or JSON.
- **Track** [trends](docs/guides/trends.md) across runs. The CLI and dashboard share a local engine and SQLite store. [Architecture](ARCHITECTURE.md)

## Browser support

These results describe earlier local RC runs. Recheck the matrix with the patched dependency before promoting the candidate.

| Browser  | Verified locally on Windows x64                                         |
| -------- | ----------------------------------------------------------------------- |
| Chromium | Baseline, offline, viewport, latency, CPU, download and upload controls |
| WebKit   | Baseline, offline and viewport with Playwright Test 1.66.0              |
| Firefox  | Experimental. The first blank page crashed before navigation.           |

Use Playwright Test 1.66.0 for the current integration. Versions 1.65.2 and 1.64.1 require their matching Chromium. The adapter supports one tab, a standard page fixture and a single configuration. [Compatibility and limits](docs/guides/compatibility-matrix.md)

Linux, macOS and hosted jobs remain unverified. Firefox qualification and native desktop distribution are deferred. [CI usage and exit policies](docs/guides/ci.md)

## Contribute

In a source checkout, [set up the workspace](docs/guides/setup.md#one-command-checkout-setup) and run `pnpm verify`. It checks schema, formatting, lint, types, build, tests and both regression controls. [Manual GitHub Actions](docs/guides/ci.md) require a separate dispatch.

[Contributing](CONTRIBUTING.md) · [Report a vulnerability](SECURITY.md#report-a-vulnerability) · [CLI reference](docs/guides/cli.md) · [Draft release notes](docs/releases/npm-stable.md) · [Release checklist](docs/audits/RELEASE-READINESS.md) · [Apache-2.0](LICENSE)
