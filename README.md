# Chaos Lens

[![npm version](https://img.shields.io/npm/v/chaos-lens?color=6750a4)](https://www.npmjs.com/package/chaos-lens)
[![Node.js 24.14.0 or newer](https://img.shields.io/badge/Node.js-%3E%3D24.14.0-357a38)](https://github.com/kage01010/Chaos-Lens/blob/main/package.json)
[![License Apache 2.0](https://img.shields.io/badge/license-Apache--2.0-43546a)](https://github.com/kage01010/Chaos-Lens/blob/main/LICENSE)

**Does your app save the user’s work when the network drops?**

Chaos Lens runs your Playwright test twice, once under normal conditions and once with a browser disruption. Compare the timelines in a local dashboard or use the CLI to check the result in CI.

[Quick start](#get-started) · [Try Field Notes](#try-field-notes) · [Test your app](#test-your-own-app) · [CI](#run-in-ci) · [CLI reference](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/cli.md) · [Architecture](https://github.com/kage01010/Chaos-Lens/blob/main/ARCHITECTURE.md)

[![Chaos Lens runs the Field Notes test twice. The app queues a note offline and the server responds with HTTP 204 after reconnection.](https://raw.githubusercontent.com/kage01010/Chaos-Lens/main/docs/images/field-notes-demo.gif)](https://github.com/kage01010/Chaos-Lens/blob/main/docs/images/field-notes-demo.mp4)

[Watch the 24-second demo (MP4)](https://github.com/kage01010/Chaos-Lens/blob/main/docs/images/field-notes-demo.mp4) · [Try it yourself](#try-field-notes)

<details>
<summary>View the comparison as a still image</summary>

![Field Notes in Chaos Lens. The baseline passes five checks, the outage run passes seven, and the selected POST receives HTTP 204 after the browser comes back online.](https://raw.githubusercontent.com/kage01010/Chaos-Lens/main/docs/images/field-notes-recovery.png)

</details>

## Get started

Use **Node.js 24.14.0 or later** on the 24.x line. In a new, empty directory, install the [npm package](https://www.npmjs.com/package/chaos-lens) and run the bundled example.

```sh
npm init -y
npm install --save-exact chaos-lens
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens doctor
npx --offline chaos-lens ci --sample --profile offline --policy strict
```

Look for `"status":"success"` in the JSON output. Open `artifacts/summary.md` to see the two runs. The sample starts and stops its own server. You can try it before connecting a project.

`--offline` tells npx to use the installed CLI. Playwright still needs to download Chromium on first setup. The dashboard ships prebuilt.

## Try Field Notes

**Did the server receive the note?** A draft can survive a reload in session storage even if the app never sent it. The [Field Notes test](https://github.com/kage01010/Chaos-Lens/blob/main/samples/field-notes/tests/save.spec.ts) checks the site and text sent to `POST /notes` and requires an HTTP 204 response.

```sh
npx --offline chaos-lens dashboard --port 0
```

Open the printed loopback URL. The CI command uses a temporary database. Run the comparison in the dashboard to keep the timeline. Leave port `4399` free for Field Notes.

1. Choose **Get started → Try Independent Sample**. Review the [configuration](https://github.com/kage01010/Chaos-Lens/blob/main/samples/field-notes/playwright.config.ts) and test.
2. Select **Inspect project**, confirm trust, then choose **Check readiness → Register project**.
3. Choose **Run experiment → Temporary outage**. Keep **Baseline + disrupted** selected, then choose **Review experiment → Run comparison**.

| Run              | What happens                                                                                                           | Expected checks |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------- |
| Baseline         | The editor sends the note immediately and restores the fields on reload.                                               | 5 pass          |
| Temporary outage | The browser goes offline for 1.5 seconds after load. The editor queues the note and retries when connectivity returns. | 7 pass          |

The two extra checks cover the queue message and the draft text while offline. Select the POST after **Online** on the disrupted timeline. The sample server acknowledges the request and discards the body. For an app that promises durable storage, add a read-back assertion against the server. [See the missing-write regression](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/missing-write.md).

Press Ctrl+C to stop the dashboard. Restart it from the same directory to reopen the default history in `.chaos-lens/runs.sqlite`.

## Test your own app

Start your development server separately. Pick one spec that uses Playwright’s built-in `page` fixture and `expect`. Use one tab and one origin whose root returns HTTP 2xx without a redirect. Install the matching browser in the project.

> **Review the config, specs, imports, and dependencies before granting trust.** They run with your local permissions. Use disposable data in an environment you control. Keep the dashboard on loopback and out of public tunnels. [Security policy](https://github.com/kage01010/Chaos-Lens/blob/main/SECURITY.md)

From your Chaos Lens directory, replace the example paths and origin with your own. The alias `save` points to one spec relative to `../my-editor`.

```sh
npx --offline chaos-lens projects inspect "../my-editor"
npx --offline chaos-lens projects add editor --directory "../my-editor" --origin http://127.0.0.1:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --trust
npx --offline chaos-lens doctor --project editor
npx --offline chaos-lens run --project editor --suite save --compare --profile offline
```

Inspect the result in **Experiments** or run `npx --offline chaos-lens history --project editor`. A failing baseline makes the comparison inconclusive. Fix the baseline first, then repeat the experiment.

The adapter uses one worker and zero test retries. Each run gets a fresh browser, but the app’s server state can persist. Reset your test data between runs. Use a single-project config without `webServer` or global setup and teardown. Multi-origin sign-in, WebSockets, and service-worker workflows fall outside the supported test model.

[Registration guide](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/projects.md) · [Authorized staging](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/staging.md) · [Troubleshooting](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/troubleshooting.md)

### Browser support

| Browser                | Accepted Playwright Test versions | Registered project profiles                              |
| ---------------------- | --------------------------------- | -------------------------------------------------------- |
| Chromium               | 1.64.1, 1.65.2, 1.66.0            | Offline, latency, download, upload, CPU, viewport        |
| WebKit                 | 1.66.0                            | Offline, viewport                                        |
| Firefox (experimental) | 1.66.0                            | Offline, viewport. Verify a baseline on your host first. |

Chromium is the default. Choose one [profile](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/profiles.md) per disrupted run. The [compatibility guide](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/compatibility.md) covers browser installation and known limits.

## Run in CI

Install dependencies and the browser, start the reviewed app, and wait for its root to respond. CI takes a **spec path** directly and creates a temporary registration. It needs no saved dashboard state.

```sh
npx --offline chaos-lens ci --directory "../my-editor" --origin http://127.0.0.1:5173 --suite tests/save.spec.ts --trust --profile offline --policy strict
```

Read `artifacts/results.json` in automation and `artifacts/summary.md` in a job summary. The default `strict` policy uses these exit codes.

| Code  | Meaning                                                        |
| ----- | -------------------------------------------------------------- |
| `0`   | Both runs passed and were comparable.                          |
| `1`   | An assertion failed under disruption after a passing baseline. |
| `2`   | Setup or execution failed.                                     |
| `3`   | The comparison was inconclusive, including a failed baseline.  |
| `130` | The run was cancelled.                                         |

[CI policies and artifacts](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/ci.md) · [GitHub Actions example](https://github.com/kage01010/Chaos-Lens/blob/main/.github/workflows/reliability.yml)

## Reproduce a known failure

The Chromium playground includes [ten scenarios](https://github.com/kage01010/Chaos-Lens/blob/main/docs/scenarios/README.md) with buggy and corrected implementations. Try **Interrupted Save** in a terminal.

```sh
npx --offline chaos-lens run interrupted-save --mode buggy --pair
```

The baseline passes. During the outage the editor reports **Saved** but loses the text. The command exits with **1** because the text assertion caught the bug. Run the same scenario against the corrected editor.

```sh
npx --offline chaos-lens run interrupted-save --mode corrected --pair
```

Both runs should pass. Use the [timeline](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/timeline.md) to compare events, [export a report](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/reports.md) in HTML, Markdown, or JSON, or [reduce a failing scenario](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/setup.md#reducing-a-failure).

## Develop from source

Use Git, Node.js 24.x (at least 24.14.0), and pnpm 10.34.10. From the repository root, run `pnpm setup:local` to install dependencies and Chromium, build the dashboard, and check readiness. Run `pnpm start` to open the local service or `pnpm verify` to check the source and regression catalog.

On Windows, pnpm may need permission to create a link in its store even with the workspace’s hoisted layout. If a restricted host reports `EPERM` during setup, the npm quick start above lets you run the published CLI and dashboard without pnpm.

[Source setup](https://github.com/kage01010/Chaos-Lens/blob/main/docs/guides/setup.md#one-command-checkout-setup) · [Contributing](https://github.com/kage01010/Chaos-Lens/blob/main/CONTRIBUTING.md) · [Releases](https://github.com/kage01010/Chaos-Lens/releases) · [Report a vulnerability privately](https://github.com/kage01010/Chaos-Lens/blob/main/SECURITY.md#report-a-vulnerability)

## License

Chaos Lens is licensed under [Apache-2.0](https://github.com/kage01010/Chaos-Lens/blob/main/LICENSE). The prebuilt dashboard includes third-party code and fonts under their own licenses. In the npm package, see `apps/dashboard/dist/THIRD-PARTY.md` for the bundled notices.
