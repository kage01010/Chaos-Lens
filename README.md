# Chaos Lens

**Does your app save the draft when the connection comes back?** Chaos Lens runs a Playwright test twice, once under normal conditions and once with a disruption. Compare requests, assertions and recovery on a shared timeline in your browser or check the result in CI.

**0.3.1** · [CLI reference](docs/guides/cli.md) · [Apache-2.0](LICENSE)

![Field Notes records five baseline checks and seven outage checks. The save returns HTTP 204 after reconnection.](docs/images/field-notes-recovery.png)

[Watch the 73-second demo](docs/images/field-notes-save.webm)

## Get started

Use Git, Node.js 24.x (24.14.0 or later) and pnpm 10.34.10. From a terminal, clone the repository and start the dashboard.

```sh
git clone https://github.com/kage01010/Chaos-Lens.git
cd Chaos-Lens
pnpm setup:local
pnpm start
```

Setup installs the locked dependencies and Chromium, builds the dashboard and checks your environment. Open the printed loopback URL. Keep the terminal running and press Ctrl+C to stop. For a separate npm project, [build and install the local package](docs/guides/setup.md#quick-start-with-npm).

### Using the installed npm package

From the directory where you installed the archive, run the following commands. For the rest of this guide, replace `pnpm chaos-lens` with `npx --offline chaos-lens`.

```sh
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens doctor
npx --offline chaos-lens dashboard --port 0
```

## Try Field Notes

The sample editor queues a save while offline. A restored draft can look right even when the server never received it. The [sample test](samples/field-notes/tests/save.spec.ts) checks the actual write and response.

1. Choose **Get started → Try Independent Sample**. Review the [configuration](samples/field-notes/playwright.config.ts) and test.
2. Select **Inspect project**, confirm trust, then **Check readiness → Register project**.
3. Choose **Run experiment → Temporary outage → Review experiment → Run comparison**. Find the POST after reconnection and check for HTTP 204.

For the same comparison from the checkout, run the following command. It starts and stops its own sample server.

```sh
pnpm chaos-lens ci --sample --profile offline --policy strict
```

Expect five baseline checks and seven outage checks. Open `artifacts/summary.md` for the summary or use `artifacts/results.json` in [CI](docs/guides/ci.md). [See how the test catches a missing save](docs/guides/missing-write.md).

## Test your own app

Start your app separately. Replace the directory, origin, config and spec below with yours. **Review the project first. Its code runs with your permissions.** Use a trusted development environment and synthetic data. [Project setup](docs/guides/projects.md) · [Security policy](SECURITY.md)

```sh
pnpm chaos-lens projects inspect "../my-editor"
pnpm chaos-lens projects add editor --directory "../my-editor" --origin http://127.0.0.1:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --trust
pnpm chaos-lens doctor --project editor
pnpm chaos-lens run --project editor --suite save --compare --profile offline
```

The dashboard accepts projects inside its launch directory, the bundled sample and active registered roots. Register outside projects with the CLI first.

## Explore the results

- **Reproduce** a failure with a [browser profile](docs/guides/profiles.md) or try ten [playground scenarios](docs/scenarios/README.md) with buggy and corrected implementations.
- **Inspect** requests, assertions and recovery on a [shared timeline](docs/guides/timeline.md). Export [offline reports](docs/guides/reports.md) in HTML, Markdown or JSON.
- **Track** [trends](docs/guides/trends.md) across runs. The CLI and dashboard share a local engine and SQLite store. [Architecture](ARCHITECTURE.md)

## Browser support

| Browser  | Playwright Test        | Registered project controls                          |
| -------- | ---------------------- | ---------------------------------------------------- |
| Chromium | 1.64.1, 1.65.2, 1.66.0 | Offline, viewport, latency, CPU, download and upload |
| WebKit   | 1.66.0                 | Offline and viewport                                 |

Install the matching browser for your project. Use one tab, one approved origin and the standard page fixture. The playground uses Chromium. [Compatibility guide](docs/guides/compatibility.md) · [Troubleshooting](docs/guides/troubleshooting.md)

## Contribute

Run `pnpm verify` from the checkout. Read [Contributing](CONTRIBUTING.md), [Architecture](ARCHITECTURE.md) and the [changelog](CHANGELOG.md). Please [report security issues privately](SECURITY.md#report-a-vulnerability).
