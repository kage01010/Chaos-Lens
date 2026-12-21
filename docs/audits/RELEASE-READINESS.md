# Release readiness · npm and GitHub

> Historical verification record. For 0.3.1, see the [release notes](../releases/npm-stable.md) and [verification runs](https://github.com/kage01010/Chaos-Lens/actions/workflows/ci.yml).

## Decisions

Evaluate the engine, CLI, installed browser dashboard, CI policies, registered suites and ten playground scenarios together. Keep `0.3.1-rc.2` during evaluation. The proposed stable number is `0.3.1`, subject to maintainer approval and registry checks. Earlier 0.3.0 notes describe an unpublished candidate. This stabilization preserves the schema, command names, exact runner allowlist and verdict meanings.

- Require a clean source build, type, lint, format and schema checks, the complete test suite, independent positive and negative controls and the [supported browser matrix](../guides/compatibility-matrix.md).
- Install the exact archive outside the checkout. Check the CLI, dashboard, privacy, reports, notices, dependency graph and publish dry run. Build without the desktop tree as an isolation check.
- Confirm the downloaded Fastify archive matches the frozen lock integrity. Resolve it from both services in the checkout and clean npm install. Check the consumer lock and run the checkout’s `scripts/verify-installed.mjs` with Node from the consumer directory after the strict offline sample. Rehearse the Windows junction escape with a physical link. A skipped junction case leaves that check open.
- Review each reported code scanning alert against the release revision and check current runtime and build advisories separately. Record inaccessible evidence as unknown. Verify publication rights and the final versioned archive before distribution.

The candidate handoff records pass and hold decisions. Hosted runs, Linux and macOS need their own evidence. Experimental Firefox is excluded. The desktop procedures below apply only to future native distribution.

## Dependency and workflow boundaries

Run npm release checks from clean tracked source with reviewed package managers. Do not reuse desktop job outputs, dependency directories or caches. The npm package includes the prebuilt browser dashboard and CLI. The installer, Electron and experimental Firefox qualification are deferred. The desktop lifecycle check uses test doubles and does not install the native toolchain.

For each Dependabot alert, match the advisory, manifest, installed version, dependency path and relevant input to the actual release. Check the complete clean npm installation, the dashboard bundle, the workspace and the package managers themselves. An alert confined to desktop tooling can remain open when evidence shows that it cannot reach the shipped package or its build. Preserve the alert and document the residual risk. An unknown path still needs review. Check CodeQL separately.

The desktop build uses tar 8.1.10 for app-builder-lib and node-gyp. The scoped node-gyp 13.2.0 override under @electron/rebuild is required because node-gyp 12 uses the old streaming extraction API. Use Node 24.24.0 for desktop builds as in CI. Recheck both archive extraction and the rebuild worker before removing the overrides. The separate desktop runtime lock still pins Fastify 5.12.9. Keep desktop packaging deferred until its tools and service dependencies are reviewed and the native checks below pass.

## Native Windows verification still required

1. Use a disposable, standard-user Windows x64 VM with default protections. Snapshot it before testing. Never point at a real installation or data folder. The installer shares its application ID and previous-version detection with earlier releases. Changing destination alone cannot isolate an upgrade.
2. Verify archive hashes, executable signatures and icon. With Node 24 and the prescribed managers run `pnpm setup:local`, `pnpm desktop:setup`, `pnpm desktop:build` and `pnpm desktop:smoke`. Run `pnpm desktop:native` for the independent Electron control and packaged window checks on this VM. The test uses a private temporary profile, records entry, lock, readiness, creation and load, and requires a clean control exit before exercising the packaged window. The parent enforces a deadline even if the control never reaches JavaScript.

3. Require both automated launches to pass. Then set `$env:CHAOS_LENS_DIAGNOSTICS='1'` and launch the actual application in that VM. Use an external watchdog if the runtime never enters JavaScript. Capture stderr and stage names. Never bypass a trust warning. Verify Chromium detection for a clean profile, skip, no network, a failed cache location, an interrupted download, explicit retry and recovery. Require a successful tab before calling installation complete.
4. On separate snapshots test the full portable folder and assisted per-user installation. Check destination, app name, icon, version, Start menu and desktop shortcuts. Launch each way, launch twice, require one focused window, then close and relaunch. Test service failure, restart and monitor removal. Resize, reposition and check visible normal bounds under multiple DPI settings.
5. Complete onboarding, change system, dark and light themes, register the independent sample, edit and archive a profile, and retain a passing pair and a cancellation. Check these values after restart. Save HTML, Markdown and JSON through native dialogs, reopen saved files offline and compare identifiers, timeline and verdicts. Cancel a dialog and induce a failed save to an unwritable test destination. Confirm useful feedback without deleting prior exports.
6. Close idle, during execution, after cancellation and during failed browser startup. Check owned browser, helper and service processes, loopback listeners, temporary jobs and SQLite handles. Repeat after an upgrade from an earlier installed release with seeded history. Check path-dependent registrations and all preferences after migration.
7. Uninstall normally. Check shortcut and executable removal, absence of running helpers and retention of expected user data. Reinstall and reopen the same records. Restore the VM snapshot. Verify signed release files using the [desktop signing procedure](../guides/desktop.md).

No code-signing keys were supplied or requested. A passing signature check and an actual native lifecycle run remain independent native release requirements.
