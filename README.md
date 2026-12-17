# Chaos Lens

**Break it before your users do.**

[![Manual verification on main](https://github.com/kage01010/choes-lens/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kage01010/choes-lens/actions/workflows/ci.yml)

Run a Playwright test under normal conditions, repeat it with a network outage or a slower device, and compare the results on an interactive timeline. See which assertions changed, whether the save reached the server and how long recovery took.

[Watch the 73-second demo](docs/images/v03/chaos-lens-03.webm) · [Get started](#get-started) · [Compatibility](COMPATIBILITY.md) · [Candidate notes](docs/releases/v0.3.1-rc.2.md) · [Verification](FINAL-AUDIT.md)

> **0.3.1-rc.2 · Local evaluation only.** Chromium has the widest coverage on Windows. Firefox failed before opening a page on the tested machine. Native desktop launch and installer upgrades still need verification.

![Field Notes comparison showing the baseline and the temporary outage on two timelines](docs/images/v03/timeline.png)

The recording uses the independent Field Notes sample. It stores drafts in the tab and the local server acknowledges requests without retaining their contents. The test checked that the offline draft stayed queued with its text intact, observed a successful save response and verified the saved value after reload. Both runs passed for this fixture.

## Get started

Use Node.js 24.14 or newer in the 24 line and pnpm 10.34.10. Open a terminal at the root of the clone or extracted source tree and run the following commands. First setup downloads dependencies and the matching Playwright browser when missing.

```sh
pnpm setup:local
pnpm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). If the port is busy use `pnpm chaos-lens dashboard --port 0` and open the printed address. Stop the server with Ctrl+C.

### Local npm archive

0.3.1-rc.2 is an **unpublished candidate**. In an empty directory with the supplied archive, install it locally before using npx. An unqualified registry invocation could fetch an unrelated package.

```sh
npm install ./chaos-lens-0.3.1-rc.2.tgz
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens --version
npx --offline chaos-lens doctor
npx --offline chaos-lens
```

The last command starts the dashboard. The offline flag applies to npm command lookup. Playwright still needs a browser download if its cache is empty. [Installation options](docs/guides/setup.md) · [Unsigned Windows preview](docs/guides/desktop.md)

## Try Field Notes

1. Choose **Try Independent Sample** on first launch or under **Get started**. This starts [Field Notes](samples/field-notes/README.md) on loopback port 4399. Review [the spec](samples/field-notes/tests/save.spec.ts) and [configuration](samples/field-notes/playwright.config.ts) before trusting it.
2. Choose **Inspect project**, review the approved origin and suite, confirm trust, then **Check readiness** and **Register project**. The metadata scan does not import project code.
3. Choose **Run experiment**, **Temporary outage**, **Review experiment** and **Run comparison**. Inspect each assertion and the offline span. Use arrow keys to step through the timeline and **HTML** to save an offline report.
4. Open **Trends** to group stored runs. Try **Profiles** to duplicate and adjust one condition. [Recorded walkthrough](docs/guides/demo-v03.md)

For a terminal-only first comparison the following command starts a temporary local sample and writes summary-only JSON and Markdown under `artifacts/`.

```sh
pnpm chaos-lens ci --sample --profile offline --policy strict
```

## Bring your own application

Review the project, configuration, fixtures and dependencies first. Node code runs with your local privileges. Keep tests synthetic, repeatable and confined to an approved single-origin development application. Never register production. Use [staging](docs/guides/staging.md) only with authorization.

Start your application separately. Adjust the package directory, spec and port for your app. The CLI accepts relative paths from the current working directory.

```sh
pnpm chaos-lens projects inspect "../my-editor"
pnpm chaos-lens projects add editor --directory "../my-editor" --origin http://127.0.0.1:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --trust
pnpm chaos-lens doctor --project editor
pnpm chaos-lens run --project editor --suite save --baseline
pnpm chaos-lens run --project editor --suite save --compare --profile offline
pnpm chaos-lens history --project editor
```

[Project onboarding](docs/guides/projects.md) · [Playwright adapter](docs/guides/compatibility.md) · [CLI](docs/guides/cli.md) · [Optional GitHub Actions](docs/guides/ci.md)

## Choose your workflow

| Environment        | Use it for                                                                              | Boundary                                                                      |
| ------------------ | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Playground         | Ten controlled failure and correction examples, replay, reduction and Playwright export | Bundled fixtures and Chromium                                                 |
| Local development  | Run one registered spec against your own running application                            | Reviewed loopback origin and project files                                    |
| Authorized staging | Rehearse the same reviewed suite outside local development                              | Explicit authorization at registration and execution, synthetic accounts only |

| Tested Playwright Test | Chromium                                                       | WebKit                      | Firefox                                |
| ---------------------- | -------------------------------------------------------------- | --------------------------- | -------------------------------------- |
| 1.66.0                 | Baseline and six profiles                                      | Baseline, viewport, offline | Experimental, tab creation failed here |
| 1.65.2 and 1.64.1      | Baseline and six profiles with each project's matching browser | Unavailable                 | Unavailable                            |

Evidence is from **Windows x64** with Node 24.24.0. Other OS jobs are configured and unverified. Supported projects use the standard page fixture, a single configuration, no custom browser launch or managed web server, one origin and one tab. The browser controls affect the test browser only. Review the [verified capability matrix](COMPATIBILITY.md) and [limits](docs/guides/compatibility.md) before connecting a project.

## Read the evidence

| [Configure a comparison](docs/guides/project-results.md)               | [Filter the observations](docs/guides/trends.md)                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| ![Light theme and comparison settings](docs/images/v03/experiment.png) | ![Dark theme with actual project statistics](docs/images/v03/trends.png) |

[Custom conditions](docs/guides/profiles.md) · [Timeline controls](docs/guides/timeline.md) · [Reports](docs/guides/reports.md) · [Themes](docs/guides/preferences.md) · [Screenshots](docs/guides/demo-v03.md)

### Architecture

The dashboard and CLI share the same local service and engine code. Electron hosts the built dashboard and starts one service in the user data directory. The runner opens a fresh browser, collects timing and assertion evidence, closes resources and stores the result in local SQLite. History validates the stored traces before showing summaries.

[Architecture](ARCHITECTURE.md) · [Decisions](DECISIONS.md) · [Security and data](SECURITY.md) · [Database upgrade](docs/guides/migration.md)

## Development

```sh
pnpm verify
pnpm exec playwright test
pnpm demo
```

`verify` checks schema, formatting, lint, types, production build, tests and both regression controls. The buggy controls must reproduce the expected mismatches. The ordinary Playwright catalog uses corrected implementations. [Contributing](CONTRIBUTING.md) · [Troubleshooting](docs/guides/troubleshooting.md) · [Error codes](docs/guides/diagnostics.md) · [Current audit](FINAL-AUDIT.md) · [Release gates](RELEASE-READINESS.md) · [Historical audit](AUDIT-0.3.0.md) · [Roadmap](ROADMAP.md)

Apache-2.0 · [License](LICENSE). Compiled packages include dashboard dependency and font notices. No public distribution has been published.
