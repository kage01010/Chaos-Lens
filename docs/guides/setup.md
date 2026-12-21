# Install Chaos Lens

Use Node.js 24.x from 24.14.0. For the shortest path to the dashboard, follow [Get started](../../README.md#get-started).

## Quick start with npm

Use a new directory for the [npm package](https://www.npmjs.com/package/chaos-lens). Keep using that directory for the same settings and history.

```sh
npm init -y
npm install --save-exact chaos-lens
npm ls fastify --all
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens doctor
npx --offline chaos-lens ci --sample --profile offline --policy strict
npx --offline chaos-lens dashboard --port 0
```

Look for five passing baseline checks and seven passing outage checks. Open the printed loopback address in a browser. The dashboard ships prebuilt. No global CLI, pnpm, Electron or Windows installer is needed. Stop it with Ctrl+C. To use WebKit with Playwright Test 1.66.0, also run `npx --offline playwright install webkit`. [Supported combinations](compatibility.md)

## Install from an archive

For the 0.3.1 release, download `chaos-lens-0.3.1.tgz` and `SHA256SUMS` from [GitHub Releases](https://github.com/kage01010/Chaos-Lens/releases/tag/v0.3.1). Compare the archive hash with the checksum using `Get-FileHash ./chaos-lens-0.3.1.tgz -Algorithm SHA256` in PowerShell or `sha256sum -c SHA256SUMS` on Linux. If they match, follow the npm steps above using `npm install --save-exact ./chaos-lens-0.3.1.tgz` in place of the registry install.

## One-command checkout setup

Use Git, Node.js 24.x and pnpm 10.34.10. Choose a short writable path on Windows. The workspace uses pnpm’s hoisted layout so setup works without permission to create dependency symlinks. If an earlier install stopped with `EPERM` while creating a symlink, start in a fresh checkout to avoid mixing layouts.

```sh
git clone https://github.com/kage01010/Chaos-Lens.git
cd Chaos-Lens
pnpm setup:local
pnpm start
```

If you already have a checkout, start with `pnpm setup:local` at the repository root. This installs locked dependencies and Chromium, builds the dashboard and runs doctor. Use `pnpm dev` for development and rebuild after editing dashboard assets. Source commands use `pnpm chaos-lens` in place of `npx --offline chaos-lens`. To test a local build, run `pnpm pack:local` and install the resulting archive from `dist/` in a separate directory.

## Check registered projects

Run `npx --offline chaos-lens doctor` for Node and the Chromium shell. [Try Field Notes](../../README.md#try-field-notes) or [connect your existing suite](projects.md). Project browser settings, retention and timeout belong to the registration. The settings table below describes the shared store, UI and playground defaults. [Migrating history](migration.md)

## Check your installation

After [installing the dependencies and Chromium](../../README.md#get-started), run a smoke test. This creates a real run in the local store. Both assertions should pass.

```sh
npx --offline chaos-lens run interrupted-save --mode corrected
npx --offline chaos-lens history
```

For a source checkout, run `pnpm build` before starting the dashboard or running the full test suite. [CLI recipes](cli.md) · [Troubleshooting](troubleshooting.md)

## Local configuration

Settings are optional. To create a local configuration file with the defaults, run `npx --offline chaos-lens init` once. The generated file is ignored by Git. Commands that use settings or history load it on demand. The dashboard settings page can update preferences while it runs. Restart after editing the file manually.

| Key            | Default     | Effect                                                                                     |
| -------------- | ----------- | ------------------------------------------------------------------------------------------ |
| directory      | .chaos-lens | SQLite and report location, resolved against the current directory                         |
| retentionDays  | 30          | Prune older rows after saving a run or changing retention. Zero disables automatic pruning |
| mode           | buggy       | Default fixture implementation                                                             |
| timeout        | 15000       | Millisecond experiment budget. Set --timeout to override from the CLI                      |
| width / height | 1080 / 680  | Initial browser viewport, stored per run                                                   |
| screenshots    | true        | Include a PNG after assertions                                                             |
| appearance     | graphite    | Dashboard palette, also accepts light, system and contrast                                 |

Use a new directory for a new store. Existing rows stay where they were. Move data only with all writers stopped, including SQLite sidecar files if present. Deleting a run removes its stored screenshot. Exported files are independent and stay until removed. Replay reuses recorded browser dimensions and current screenshot preferences.

## Demonstration

Follow the [one-minute walkthrough](demo.md) to record and export a failed save. Start the dashboard with `npx --offline chaos-lens dashboard`. Its preview is served from another loopback port. Standalone preview also works with `npx --offline chaos-lens playground`. Browse to `http://127.0.0.1:4174/search?mode=corrected` or substitute any fixture key. For a reproducible race use the Stale Search Results preset. Manual typing uses the normal mock service.

See the [timeline guide](timeline.md) for scrubbing, zoom, event groups and shortcuts. In the timeline, select an event or expand recorded events to find entries sharing the same millisecond. Select an earlier event below the inspector to walk backward. Playback moves a time cursor through the trace. Replay starts a new experiment and stores a separate result. Compare aligns both timelines from the start of browser preparation. The preview never shares input or a browser context with a run.

## Reducing a failure

Run `npx --offline chaos-lens minimize RUN_ID --budget 10` on a completed buggy mismatch with conditions enabled. The budget counts candidate scenarios, excluding the initial confirmation. One candidate can run the browser three times. The default limit is 24. The first pass removes workflow steps and conditions. The second shortens waits and condition durations. Successful proposals must preserve the failed checks while both controls pass.

Look in the configured storage directory for `RUN_ID.min.yaml` and `RUN_ID.min-traces/`. File 00.json captures the initial confirmation. Subsequent filenames use accepted trial numbers. Each file records the change, buggy trace, baseline trace and corrected trace. Probe runs stay out of history and automatic retention. Move both outputs before repeating on the same ID. A cancelled reduction can leave useful accepted trial files. Verify the resulting YAML again because observed timings vary.

## Automated verification from source

Run `pnpm verify` to check the schema, formatting, lint, types, dashboard build, Vitest and the two-mode Playwright catalog. If running individual checks, build the dashboard before Vitest. Vitest drives real Chromium for both implementations. Run `pnpm verify:regressions` to check the ten catalog exports in both modes. Playwright Test runs exported specs in regressions/. The default is corrected. In buggy mode every export must reproduce the exact intended set of assertion mismatches. Vitest compares the generated source against each bundled test, excluding its original capture header. An error launching Chromium proves nothing about the fixture.

Use `pnpm schema --check` to detect drift without modifying the file. Use `pnpm schema` after schema edits. TypeScript 6 is pinned because the installed typescript-eslint range excludes 7. The Vite build may warn about Lucide's JSX client directive. The app is a client-only bundle.

## Cache and offline scope

Start with Node and npm. Cold setup downloads packages and Playwright browser binaries. A local npm tarball still needs its dependencies. Cache the matching distribution for each browser and project. Source commands, comparisons against a running local app, reports and dashboard work offline once their dependencies and browser are present. Browser installation needs a working connection or a prepopulated official cache. An experiment's offline profile affects only its test browser.

The installed launcher checks the package minimum before loading SQLite. Every command, including help, version and doctor, returns exit 2 with a one-line diagnostic below Node 24.14.0. Use Node 24.x for the verified configuration.
