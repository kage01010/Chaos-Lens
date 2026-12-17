# Chaos Lens 0.3.0 release handoff

**16 December 2026 · Local candidate only**. Phases 0–16 are implemented on the available Windows x64 host. The [checklist](UPGRADE-0.3.0.md), [evidence](VERIFICATION-0.3.0.md) and [audit](AUDIT-0.3.0.md) describe the tested scope. The handoff concerns release validation. No push, upload, deployment or publication has been authorized.

## What changed

- [Shared engine](packages/engine/registered.ts), [Playwright adapter](packages/engine/adapter), [capability policy](packages/shared/compatibility.ts), [custom profiles](packages/shared/custom.ts) and [trends](packages/shared/trends.ts) keep the playground separate from reviewed project code.
- [Storage](packages/storage/projects.ts) migrates copies to schema 4 in a transaction. Back up closed databases and settings before opening with a new version. Keep the 0.1.0 and 0.2.0 archives untouched.
- The [dashboard](apps/dashboard/src), [server](apps/server/index.ts), [CLI](packages/cli) and [Electron host](desktop) share one dashboard build and engine. See [design choices](DECISIONS.md). Reports, packaging, CI, documentation, sample, tests and real media changed with them.
- The Windows desktop files were built before the final text-only npm guide correction. Use the [current source guide](docs/guides/desktop.md). The installer and portable archive have identical extracted payloads. Never replace a tested binary without new hashes and validation.

## Reproduce

From a clean source extraction with Node 24 and pnpm 10.34.10 run the appropriate commands. The setup installs the locked graph and Chromium shell. Testing uses real browsers and may take several minutes.

```sh
pnpm setup:local
pnpm verify
pnpm exec playwright test
pnpm chaos-lens ci --sample --profile offline --policy strict
pnpm pack:local
```

Use the [desktop build commands](docs/guides/desktop.md) on a matching host. See [recording instructions](docs/guides/demo-v03.md) for `pnpm demo`. Post-audit verification passed 114 tests in 22 files, 20 expected catalog outcomes and 10 separate corrected Playwright specs. The final npm install passed doctor and all 4 + 6 checks. Fresh Windows installation, both shortcuts and an installed experiment passed.

## Next release check

Use a disposable Windows account to finish the native export test. Save a report from the installed app, reopen it offline and compare its run ID and evidence. Check an upgrade and ordinary uninstall against a backed-up history there. Keep the existing installation and user data intact. Obtain signing credentials before public distribution and retest the signed files. Validate Firefox tab creation without relaxing isolation, run the platform checks on Linux and macOS and exercise hosted CI only after authorization. Details and additional coverage limits are in [open checks](AUDIT-0.3.0.md#open-release-checks).
