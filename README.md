# Chaos Lens

**Break it before your users do.** Chaos Lens runs your Playwright test locally, first under normal conditions and then with a disruption such as a network outage. Compare the timelines to see what failed and whether the app recovered.

![Preview 0.3.1-rc.2 · Node.js 24.14+ on 24.x · pnpm 10.34.10 · Apache-2.0](docs/guides/badges.svg) [![Manual verification on main](https://github.com/kage01010/Chaos-Lens/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kage01010/Chaos-Lens/actions/workflows/ci.yml)

**[Watch the 73-second demo](docs/images/field-notes-save.webm)** · [Get started](#get-started) · [Connect a project](docs/guides/projects.md) · [Browser support](#browser-support)

![Chaos Lens showing five baseline checks and seven outage checks. The selected POST returned HTTP 204 after reconnection.](docs/images/field-notes-recovery.png)

**Would your test catch a missing save?** Our old Field Notes test passed even when we disabled the write in a local copy. Reloading restored the draft from session storage. The corrected test checks the actual request and response. [See the failing trace and reproduce the fix](docs/guides/missing-write.md).

## Get started

**0.3.1-rc.2** is a local preview. Use Node.js 24.14 or newer in the 24.x line and pnpm 10.34.10. First setup downloads the locked dependencies and Chromium shell, builds the dashboard and checks browser readiness. From an existing checkout or extracted source, skip the first two lines.

```sh
git clone https://github.com/kage01010/Chaos-Lens.git
cd Chaos-Lens
pnpm setup:local
pnpm start
```

Open [127.0.0.1:4173](http://127.0.0.1:4173). Stop with Ctrl+C. If the port is busy, run `pnpm chaos-lens dashboard --port 0` and use the printed address.

## Try Field Notes

1. Choose **Try Independent Sample** under **Get started**. Review the [spec](samples/field-notes/tests/save.spec.ts) and [configuration](samples/field-notes/playwright.config.ts).
2. Select **Inspect project**, confirm trust after review, then **Check readiness** and **Register project**.
3. Choose **Run experiment → Temporary outage → Review experiment → Run comparison**. Follow the outage, reconnection and save on the timeline. [Dashboard walkthrough](docs/guides/demo-v03.md)

For a terminal-only check, run this after setup. It starts a temporary sample, writes JSON and Markdown summaries under `artifacts/`, then closes the server. Strict mode returns a nonzero exit code for failed or inconclusive comparisons.

```sh
pnpm chaos-lens ci --sample --profile offline --policy strict
```

## Test your own app

Start your local app separately. Review its dependencies, configuration and specs before granting trust. **Project code runs with your user permissions.** Use synthetic data and a single approved origin. Never target production. [Security policy](SECURITY.md)

```sh
pnpm chaos-lens projects inspect "../my-editor"
pnpm chaos-lens projects add editor --directory "../my-editor" --origin http://127.0.0.1:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --trust
pnpm chaos-lens doctor --project editor
pnpm chaos-lens run --project editor --suite save --compare --profile offline
```

- **Reproduce** a failure with a [browser profile](docs/guides/profiles.md) or try ten [playground scenarios](docs/scenarios/README.md) with buggy and corrected implementations.
- **Inspect** requests, assertions and recovery on a [shared timeline](docs/guides/timeline.md). Export [offline reports](docs/guides/reports.md) in HTML, Markdown or JSON.
- **Track** [trends](docs/guides/trends.md) across runs. The CLI and dashboard share a local engine and SQLite store. [Architecture](ARCHITECTURE.md)

## Browser support

| Browser  | Verified locally on Windows x64                                         |
| -------- | ----------------------------------------------------------------------- |
| Chromium | Baseline, offline, viewport, latency, CPU, download and upload controls |
| WebKit   | Baseline, offline and viewport with Playwright Test 1.66.0              |
| Firefox  | Experimental. The first blank page crashed before navigation.           |

Use Playwright Test 1.66.0 for the current integration. Versions 1.65.2 and 1.64.1 require their matching Chromium. The adapter supports one tab, a standard page fixture and a single configuration. [Compatibility and limits](docs/guides/compatibility-matrix.md)

Hosted verification is pending. Linux and macOS remain unverified. The [unsigned Windows desktop preview](docs/guides/desktop.md) still needs native launch and installer lifecycle tests.

### Local npm archive

The CLI is unpublished. Run `pnpm pack:local` from the source root and copy the tarball from `dist/` into an empty directory. From that directory, run the following commands.

```sh
npm install ./chaos-lens-0.3.1-rc.2.tgz
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens doctor
npx --offline chaos-lens
```

The offline flag restricts npm lookup. Playwright can still download a missing browser. [Setup](docs/guides/setup.md) · [Troubleshooting](docs/guides/troubleshooting.md)

## Contribute

Run `pnpm verify` after setup. It checks schema, formatting, lint, types, build, tests and both regression controls. [Manual GitHub Actions](docs/guides/ci.md) require a separate dispatch.

[Contributing](CONTRIBUTING.md) · [Report a vulnerability](SECURITY.md#report-a-vulnerability) · [CLI reference](docs/guides/cli.md) · [Release notes](docs/releases/v0.3.1-rc.2.md) · [Release checklist](docs/audits/RELEASE-READINESS.md) · [Apache-2.0](LICENSE)
