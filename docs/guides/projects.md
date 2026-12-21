# Connect an existing Playwright project

First complete [setup](../../README.md#get-started). Start your development server with its usual command in another terminal. Chaos Lens does not start that server or edit your application. If you need a known working test, follow [Field Notes](../../samples/field-notes/README.md).

## Choose a workspace

Start the dashboard from a trusted project directory. It accepts projects under that directory, the included sample and exact active registrations. Register a sibling project with the CLI first. Filesystem roots and network shares are excluded. Setup requests share a burst allowance of eight. If you receive HTTP 429, wait a second before retrying.

## Review before you run

1. Review your local project, dependency tree, config, imports, fixtures and selected spec. They run with your user permissions and inherit the local process environment. Use a low-privilege development environment and synthetic data. Recheck after pulling changes. [Trust boundary](../../SECURITY.md)
2. Run your test normally. Check that the app serves a successful document at the root of its origin. Use `http://localhost:3000`, `http://localhost:5173` or `http://127.0.0.1:8080` as appropriate. An exact scheme, hostname and port distinguish origins. A path belongs in the test. The readiness probe rejects root redirects. Registration rejects embedded credentials, queries and fragments. Local hosts are limited to localhost, 127.0.0.1 and [::1].
3. Choose a small, deterministic functional test. It should navigate the built-in page to the approved origin and use Playwright assertions for user-visible expectations. A document load alone says little about framework hydration. Include an application-specific readiness assertion and explicit checks after recovery. Make setup and cleanup safe to repeat. A pair executes your code twice.

## Dashboard

Choose **Get started → Connect Existing Project**. Choose local development or authorized staging. Use **Inspect project** on the package directory. Review suggested configuration and suite paths before selection. Enter the exact origin and complete the form, including trust, before **Check readiness**. Editing the target clears prior consent. The [diagnostics guide](diagnostics.md) explains deferred and unsupported checks.

Open **Projects → Add project**. Enter a public display name and a stable lowercase ID. IDs start with a letter and contain up to 48 letters, digits and hyphens. Choose **Local development**, provide the directory containing `package.json`, the approved origin and the relative config filename. Add one alias per relative spec. Select the default when adding several. The dashboard resolves relative directories from the directory in which the server started. Use an absolute path for a sibling repository.

In **Browser, timeout & retention**, choose the initial viewport, per-run budget, retention and request detail. The defaults are 1280 × 800, 45,000 ms, 30 days and sanitized request events. Supply a public version label when comparing builds. Confirm trust and choose **Register project**. Run **Check**, then **Run experiment → Baseline only → Review experiment → Start experiment**. If the baseline passes, try a [comparison](project-results.md).

![Registered project with verified availability and stored baseline and outage results](../images/project-history.png)

## Command line

Run these from the npm project where you installed Chaos Lens. Replace the directory, origin and filenames with your reviewed project. A path containing spaces must be quoted. `--trust` confirms that code review.

```sh
npx --offline chaos-lens projects add editor --name "Local Editor" --directory "../my-editor" --origin http://localhost:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --trust
npx --offline chaos-lens projects list
npx --offline chaos-lens projects show editor
npx --offline chaos-lens suites list --project editor
npx --offline chaos-lens doctor --project editor
npx --offline chaos-lens run --project editor --suite save --baseline
npx --offline chaos-lens run --project editor --suite save --disrupted --profile upload
npx --offline chaos-lens run --project editor --suite save --compare --profile offline
npx --offline chaos-lens history --project editor
```

For multiple files use `--suite save=tests/save.spec.ts search=tests/search.spec.ts`. The first alias becomes the default. Each run selects one file. The following example replaces the full registration with a 60-second budget, 14-day retention and no request events. Supply every setting you want to keep.

```sh
npx --offline chaos-lens projects edit editor --name "Local Editor" --directory "../my-editor" --origin http://localhost:5173 --config playwright.config.ts --suite save=tests/save.spec.ts --timeout 60000 --retention 14 --no-details --trust
npx --offline chaos-lens projects validate editor
npx --offline chaos-lens projects select editor
npx --offline chaos-lens projects archive editor
npx --offline chaos-lens projects restore editor
```

New registrations become active. Archiving disables execution and keeps history. An edit, archive or restore creates a new revision. Earlier results remain in history, separate from the new settings. To delete a project and all its database results, archive it and use **Remove** in the dashboard, or explicitly run `npx --offline chaos-lens projects remove editor --confirm`. The application directory is untouched.

## Supported Playwright contract

- Use one of the exact [tested runner and browser combinations](compatibility.md). Registration installs nothing.
- Use a local `package.json`, one default-exported config such as `playwright.config.ts` and 1–32 explicit `.spec` or `.test` files. The parser accepts JS and TS extensions including ESM and CommonJS variants. The verified example uses ESM TypeScript. Config and spec must resolve inside the project root. No glob or directory discovery.
- Use `test` and `expect` from `@playwright/test`, the built-in `page` and relative navigation such as `await page.goto('/')`. The [native example](../../samples/field-notes/tests/save.spec.ts) imports no Chaos Lens code. Tests own selectors, assertions, fixture data, authentication and cleanup. Prefer stable ordering with one file and direct expectations. Keep one test per independent workflow.
- The adapter imports the reviewed config and spec in a temporary wrapper. It takes `expect`, the smaller test timeout and supported `use` options. It sets the exact base URL, viewport, selected headless browser connection, output directory and reporter. Runs use one worker, no retries, no service workers, no automatic screenshots, trace or video. Configured project discovery, custom reporters, parallel scheduling, snapshot paths and other top-level settings are outside this contract.
- Omit `projects`, `webServer`, global hooks, grep filters, repeat runs, alternate browsers, custom launches, proxy, preconfigured offline mode and custom context options. Start the app explicitly. Where necessary, select a separate reviewed minimal config with `--config playwright.lens.config.ts` and keep the same spec. The [sample config](../../samples/field-notes/playwright.config.ts) illustrates the subset.
- Extra pages, independent browser contexts, third-party resources, sockets, service-worker flows, cross-origin sign-in, runner-managed persistent sessions, API-only tests, native Node assertions and spec-level overrides of managed browser settings are outside the measured workflow. Do not override managed fixtures. Keep application requests same-origin. Full Node test code is trusted and can access other resources.
- `doctor` checks local files and dependency resolution, launches the shell and checks the local origin without importing your suite. An actual baseline is required to validate imports and app behavior. [Troubleshooting](troubleshooting.md)

The adapter observes a browser page and has no framework-specific integration. React, Next.js, Vue, Angular and Svelte have not each been verified. Disable development tooling that needs a live-reload WebSocket or serve a local preview build.
