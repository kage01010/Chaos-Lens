# Chaos Lens 0.3.1 · draft GitHub release notes

**Publication status** — Proposed first stable release. The evaluation build is `0.3.1-rc.2`. Publish these notes only after the stable number and final archive are approved and verified.

Run a trusted Playwright spec twice, once normally and once during a browser disruption. Use the local timeline to find the request that failed, see whether it retried and inspect the assertions that followed. The npm package includes the browser dashboard, CLI, Field Notes example, ten playground scenarios and CI summaries. No Electron application or Windows installer is required.

## Start with a local outage

After publication, run these commands in a new directory with Node 24.x from 24.14.0 and npm.

```sh
npm init -y
npm install --save-exact chaos-lens@0.3.1
npx --offline playwright install chromium --only-shell
npx --offline chaos-lens doctor
npx --offline chaos-lens ci --sample --profile offline --policy strict
npx --offline chaos-lens dashboard --port 0
```

The sample should report five passing baseline checks and seven passing outage checks, including a POST acknowledged with HTTP 204. Open the printed loopback address to run the example interactively. Press Ctrl+C to stop. Playwright may download the matching browser during installation.

## Changes for preview users

Both local services pin Fastify 5.12.10 and explicitly disable HTTP/2. For an upgrade from a local archive, check the new archive checksum and run `npm ls fastify --all`. Some preview builds used the same filename with an older dependency.

CI diagnostics suppress reflected argument values and arbitrary failure text. Report downloads validate identifiers and formats. Stored passes require completed tests and matching observations. Editing a project target clears consent. Registration and doctor give more precise runner and browser guidance.

Stop all writers and back up the full store and settings before upgrading. Schema 4 remains in use. Try a copy first, review registrations and recheck the original project dependencies. Only run trusted code with synthetic data. A failing baseline remains inconclusive. Strict CI returns 3 for an inconclusive pair and 2 for an execution error.

## Compatibility and limits

- Local Windows x64 with Node 24.24.0. Chromium with Playwright Test 1.64.1, 1.65.2 or 1.66.0 and its matching browser supports baseline, offline, viewport, latency, CPU, download and upload.
- Registered WebKit projects require 1.66.0 and support baseline, offline and viewport. The playground uses Chromium.
- Review one spec, one origin without redirects and one standard page fixture. Node test code runs with your permissions. Keep secrets out of commands, logs and reports.
- Hosted jobs, Linux and macOS remain unverified. Firefox is experimental. Desktop distribution is deferred.

See `docs/guides/ci.md`, `docs/guides/compatibility-matrix.md`, `docs/guides/migration.md` and `SECURITY.md` in the release source. Licensed under Apache-2.0.
