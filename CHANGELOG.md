# Changelog

## 0.3.3

- Walk through the Field Notes offline recovery demo in the README and document the architecture and release checks.
- Include the full Tailwind CSS and font license texts in the dashboard notices and verify them after installation.

## 0.3.2

- Ship the same npm-first README on GitHub and npm, including the dashboard screenshot and links to the guides.
- Use a hoisted pnpm workspace so Windows contributors can install dependencies without symlink privileges.

## 0.3.1

[Release notes](docs/releases/npm-stable.md) · [Upgrade guide](docs/guides/migration.md)

- Limit dashboard project selection to the workspace and registered roots, bound directory scans and throttle setup requests.
- Restrict readiness requests to approved origins, validate remote staging addresses and preserve TLS identity.
- Escape reflected JSON fields, constrain fixture previews and enforce run deadlines.
- Ship the CLI, engine, browser dashboard, Field Notes and ten playground scenarios together. Use npm to install the archive. Use the installed CLI to replay reports.
- Keep CI arguments and arbitrary error messages out of CI diagnostics and summaries. Preserve fixed usage hints, separate exit policies and conservative comparison outcomes.
- Validate report download names, formats and IDs. Check stored test completion before accepting a pass. Preserve trust resets when targets change and restrict dashboard content.
- Explain invalid profiles, mismatched runner versions, failed root probes, missing browsers and first-tab failures. Check the Node minimum before loading SQLite.
- Pin Fastify 5.12.10 for both loopback services, explicitly disable HTTP/2 and reject stale Fastify versions during installed-package verification. [Upstream advisory](https://github.com/fastify/fastify/security/advisories/GHSA-7qrp-hgc9-5878)
- Retain schema 4 and the exact Playwright Test allowlist. Native desktop distribution, the Windows installer and Firefox qualification are deferred.

## v0.3.0 · Unpublished candidate

[Release notes](docs/releases/v0.3.0.md) · [Upgrade](docs/guides/migration.md) · [Audit](docs/audits/AUDIT-0.3.0.md)

Added onboarding, compatibility gates, custom profiles, historical analysis, offline report layouts, theme preferences, compiled npm packaging, CI summaries and a Windows desktop preview. Fixed cold-click timing, stale writes, cancellation and result attribution. The data store now uses schema 4.

## v0.2.0 · Unreleased

[Release notes](docs/releases/v0.2.0.md) · [Migration](docs/guides/migration.md) · [New walkthrough](docs/guides/demo-v02.md)

- Register trusted local or authorized staging Playwright suites from the CLI or dashboard. Choose a baseline, one of six disruptions or a sequential pair.
- Inspect paired timelines, assertion coverage, browser observations and request metadata. Save private, offline HTML, Markdown or JSON reports.
- Add Field Notes as an independently runnable sample, versioned SQLite registration and history tables, per-project retention, authorization checks and diagnostics.
- Fix a shutdown race where interrupting a synthetic delay could produce a successful response or a misleading transport failure. Retain the original playground assertion and add a deterministic regression.

## v0.1.0 · Unreleased

First local source release candidate. [Release notes and limitations](docs/releases/v0.1.0.md) · [60-second demo](docs/guides/demo.md)

### Added

- Five paired synthetic fixtures, ten YAML presets and a Chromium runner with controlled network, device and service behavior.
- Local CLI and dashboard with a synchronized trace inspector, assertion details, repeat batches, stored replay and failure reduction.
- SQLite storage, configurable history retention, optional screenshots, offline reports and Playwright regression exports.

### Verification

- The release check validates the schema, source, build, browser workflows and expected failures for both implementations. Run `pnpm verify` after [setup](docs/guides/setup.md).
- The [audit](docs/audits/AUDIT.md) documents fixes to observation deadlines, cancellation, request tracking, fixture recovery, stored data validation and export verification.
