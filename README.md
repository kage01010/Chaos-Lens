# Chaos Lens

**Run the same Playwright test twice. See what breaks when the network drops.**

Chaos Lens compares a baseline run with a disrupted run. The local dashboard puts requests, assertions and recovery on one timeline. The CLI runs the same comparison in CI.

[**v0.3.1**](https://github.com/kage01010/Chaos-Lens/releases/tag/v0.3.1) · [npm](https://www.npmjs.com/package/chaos-lens) · [Quick start](#get-started) · [Your first comparison](#try-field-notes) · [Connect a project](#test-your-own-app) · [CLI reference](docs/guides/cli.md) · [Apache-2.0](LICENSE)

![Field Notes compares five baseline checks with seven outage checks. The selected save request returned HTTP 204 after reconnection.](docs/images/field-notes-recovery.png)

## Get started

Use **Node.js 24.x** (24.14.0 or later). In a new directory, install [Chaos Lens from npm](https://www.npmjs.com/package/chaos-lens/v/0.3.1) and start the local dashboard.

```sh
npm init -y
npm install --save-exact chaos-lens@0.3.1
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens doctor
npx --offline chaos-lens dashboard --port 0
```

Open the printed loopback URL. Keep the terminal running and press Ctrl+C to stop. The dashboard ships prebuilt. The first Playwright install downloads the matching Chromium browser.

[Install from a verified archive](docs/guides/setup.md#install-from-an-archive) · [Run from source](docs/guides/setup.md#one-command-checkout-setup)

## Try Field Notes

**Did the server actually get the save?** A draft can survive a reload in session storage even when the write never reached the server. The [Field Notes test](samples/field-notes/tests/save.spec.ts) checks the request and its response.

1. Choose **Get started → Try Independent Sample**. Review the [configuration](samples/field-notes/playwright.config.ts) and test.
2. Select **Inspect project**, confirm trust, then **Check readiness → Register project**.
3. Choose **Run experiment → Temporary outage → Review experiment → Run comparison**.

| Run              | What to look for                                           | Expected result |
| ---------------- | ---------------------------------------------------------- | --------------- |
| Baseline         | The editor sends the save immediately.                     | 5 checks pass   |
| Temporary outage | The editor queues the save and retries after reconnection. | 7 checks pass   |

Select the POST after the **Online** event. HTTP 204 confirms the sample acknowledged the request. [See how a missing write changes the result](docs/guides/missing-write.md).

### Run the comparison in CI

```sh
npx --offline chaos-lens ci --sample --profile offline --policy strict
```

This command starts and stops its own sample server. Read `artifacts/summary.md` or parse `artifacts/results.json`. Strict mode returns a nonzero exit code for mismatches, inconclusive results and execution errors. [CI policies and exit codes](docs/guides/ci.md)

## Test your own app

Start your app separately. Replace the directory, origin, config and spec below with yours.

> **Review the project before using `--trust`.** Its code runs with your permissions. Use synthetic data in a development environment you control. [Security policy](SECURITY.md)

```sh
npx --offline chaos-lens projects inspect "../my-editor"
npx --offline chaos-lens projects add editor --directory "../my-editor" --origin http://127.0.0.1:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --trust
npx --offline chaos-lens doctor --project editor
npx --offline chaos-lens run --project editor --suite save --compare --profile offline
```

The dashboard accepts projects inside its launch directory, the bundled sample and active registered roots. Register outside projects with the CLI first.

[Registration guide](docs/guides/projects.md) · [Profiles](docs/guides/profiles.md) · [Troubleshooting](docs/guides/troubleshooting.md)

## Explore the results

| Goal                          | Where to start                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------- |
| Practice with a known failure | [Ten playground scenarios](docs/scenarios/README.md) with buggy and corrected implementations |
| Find the first difference     | [Timeline](docs/guides/timeline.md) with requests, assertions and recovery events             |
| Share a reproduction          | [Offline reports](docs/guides/reports.md) in HTML, Markdown or JSON                           |
| Compare recent results        | [Run history and trends](docs/guides/trends.md) in the local SQLite store                     |

## Browser support

| Browser  | Playwright Test        | Registered project controls                          |
| -------- | ---------------------- | ---------------------------------------------------- |
| Chromium | 1.64.1, 1.65.2, 1.66.0 | Offline, viewport, latency, CPU, download and upload |
| WebKit   | 1.66.0                 | Offline and viewport                                 |

Install the matching browser for your project. Use one tab, one approved origin and the standard page fixture. The playground uses Chromium. [Compatibility guide](docs/guides/compatibility.md)

## Contribute

Follow the [source setup](docs/guides/setup.md#one-command-checkout-setup), then run `pnpm verify` from the checkout. Read [Contributing](CONTRIBUTING.md), [Architecture](ARCHITECTURE.md) and the [changelog](CHANGELOG.md). Please [report security issues privately](SECURITY.md#report-a-vulnerability).
