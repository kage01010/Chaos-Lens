# Chaos Lens 0.3.1

Compare a Playwright baseline with a disrupted run from the CLI or browser dashboard. [Install from npm](../../README.md#get-started) or [use the release archive](../guides/setup.md#install-from-an-archive).

## Start with a local outage

From the installation directory, run `npx --offline chaos-lens ci --sample --profile offline --policy strict`. The sample verifies a queued save after reconnection and writes results to `artifacts/`.

## Security and workflow changes

The dashboard checks project directories against the launch workspace, bundled sample and active registrations. Register external projects through the CLI. Setup requests are rate limited. Remote staging readiness requires public HTTPS addresses and explicit authorization. Local rehearsal stays on loopback. See [staging guidance](../guides/staging.md).

Both local services pin Fastify 5.12.10 and explicitly disable HTTP/2. For an upgrade from a local archive, check the new archive checksum and run `npm ls fastify --all`. Some preview builds used the same filename with an older dependency.

CI diagnostics suppress reflected argument values and arbitrary failure text. Report downloads validate identifiers and formats. Stored passes require completed tests and matching observations. Editing a project target clears consent. Registration and doctor give more precise runner and browser guidance.

Stop all writers and back up the full store and settings before upgrading. Schema 4 remains in use. Try a copy first, review registrations and recheck the original project dependencies. Only run trusted code with synthetic data. A failing baseline remains inconclusive. Strict CI returns 3 for an inconclusive pair and 2 for an execution error.

## Compatibility and limits

- Local Windows x64 with Node 24.24.0. Chromium with Playwright Test 1.64.1, 1.65.2 or 1.66.0 and its matching browser supports baseline, offline, viewport, latency, CPU, download and upload.
- Registered WebKit projects require 1.66.0 and support baseline, offline and viewport. The playground uses Chromium.
- Review one spec, one origin without redirects and one standard page fixture. Node test code runs with your permissions. Keep secrets out of commands, logs and reports.
- Firefox is experimental. Desktop distribution is deferred.

See `docs/guides/ci.md`, `docs/guides/compatibility-matrix.md`, `docs/guides/migration.md` and `SECURITY.md` in the release source. Licensed under Apache-2.0.
