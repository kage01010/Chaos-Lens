# Changelog

## v0.3.0 · Unpublished candidate

[Release notes](docs/releases/v0.3.0.md) · [Upgrade](docs/guides/migration.md) · [Audit](AUDIT-0.3.0.md)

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
- The [audit](AUDIT.md) documents fixes to observation deadlines, cancellation, request tracking, fixture recovery, stored data validation and export verification. [Progress](PROGRESS.md) records tested platforms and remaining checks.
