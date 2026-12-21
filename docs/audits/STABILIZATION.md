# Stabilization · 0.3.1-rc.2

> Historical verification record. For 0.3.1, see the [release notes](../releases/npm-stable.md) and [verification runs](https://github.com/kage01010/Chaos-Lens/actions/workflows/ci.yml).

All seven rc.1 files matched the prior SHA-256 list. Isolated extraction of source 05b8215bc8223e385db3f22c548eb6cd05e80bd0c4f71424d789440b156cdeb7. Frozen setup, schema, format, lint, typecheck and build passed. Vitest ran 118 tests in 177.77 s with 116 passed and 2 failed. The unsupported config case reported BROWSER_ERROR and the cleanup abort returned 2. The separately executed ten catalog specs passed in 22.2 s and both sets of ten controls matched.

## Baseline and isolation

Windows x64 10.0.26300.10251, Node 24.24.0, pnpm 10.34.10 and npm 11.11.0. The baseline, edit tree, cold installs, browser caches, packaged service profiles and database copies were separate. The archive hash above identifies the sole source input. No installation, uninstall, shared profile editing, repository creation or hosted execution. Prior version artifacts and reports remain unchanged.

Both failing baseline cases passed in three planned two-test repeats (7.21, 7.77 and 7.35 seconds). The exact reason for those two operational failures is unresolved. One pair of temporary Playwright directories remained during baseline work. There is insufficient evidence to attribute either event to one operation. No release check was converted to a retry. A six-test set covering abort, shutdown, timeout and configuration, early assertions, HTTP 204 ordering and cross-context recovery passed in three runs on the corrected tree (32.07, 39.83 and 33.21 seconds). Fourteen tests outside each filter were skipped per repeat. The full suite was unfiltered.

## Corrections and verification

The [findings register](FINAL-AUDIT.md) records causes, evidence and corrections. Initial storage and capability regressions gave five failures and two passes. The extended set passed all eleven. The first desktop skip fixture wrongly required history before any run, and lint rejected a test alias. Both harness errors were corrected. A subsequent full pass through Vitest produced 125 of 126 in 186.63 seconds. One timeline lacked the POST acknowledgement. A simulated 204 before teardown reproduced the omission. After S8, the unfiltered suite passed 127 of 127 across 24 files in 212.02 seconds. Six main-process component cases passed in 122 ms. Schema, formatting, lint, type checking and production build passed. Check the accompanying verification evidence for final controls, package and archive results.

Axe scans covered 13 routes under graphite, light and contrast at 1440 px. Horizontal overflow was checked at widths 320, 390, 768, 1024 and 1440. The 39 scans returned no violations under the selected WCAG tags and the 195 width checks showed no overflow. Visual inspection included dark profiles and light registration. Browser workflows exercised onboarding, project editing, profile creation and editing, appearance persistence including system changes, timelines, filtering, downloads, comparison and cancellation. Keyboard and screen-reader review is still manual.

## Data and service continuity

Disposable copies included an unversioned history with 52 playground entries, two version 2 stores with 2 and 7 project runs, a version 4 migration fixture from the 0.3.0 cycle with 2 project runs, and rc.1 with 13. Each was opened twice. IDs, checks, events, outcomes, existing images and project report rendering were checked. The version 4 fixture is representative, not proof about every 0.3.0 installation. A child process exited with code 77 between schema update and commit. On reopening the original schema and all seven rows matched, then migration to version 4 succeeded.

The rc.1 extracted service created light appearance settings, zero retention, a saved playground run, a custom profile, an archived sample registration and a passing comparison. The rc.2 packaged service reopened the same private profile twice. Full project results, archived registration, profile, HTML, playground trace, image and settings were unchanged. Both listeners refused connections after stop. This validates service data compatibility only.

## Desktop diagnosis

Electron 45.7.0 with a private userData and sessionData profile reached the JavaScript entry and obtained the lock in a minimal harness. The actual instrumented main process logged waiting for readiness. Both aborted in install_dir_access.cc at the Windows sandbox access check, before whenReady resolved. The runtime reported an AppContainer-specific ACL without ALL APPLICATION PACKAGES access. Exit 2147483651. See the [Electron change](https://releases.electronjs.org/pr/54382) and [readiness API](https://www.electronjs.org/docs/latest/api/app).

Two launches from newly created operating-system temporary directories recorded no first JavaScript marker. Dedicated profiles remained empty. The 20-second watchdog terminated only the launched process. A version-only diagnostic with the same distribution also stalled. The exact underlying wait is unresolved. No evidence implicates an existing app, port, dashboard or window. No permissions or protection settings were changed. A phase timer inside JavaScript cannot correct a pre-entry failure. Use the [independent native procedure](RELEASE-READINESS.md).

## Packaging follow-up

The first working-tree verification completed in 294.53 seconds. Ten buggy controls produced the expected assertion mismatches, all ten corrected controls passed and the standalone Playwright catalog passed 10 of 10 in 23.6 seconds. The first packaging pass exposed S9 during a live interrupted download. Only the private installer scratch lifecycle, its regression checks and documentation changed subsequently. The release archives and hashes refer to the rebuilt candidate. Consult the external verification evidence for the last extracted-tree run.

## Reproduction

In a clean checkout use pnpm setup:local, pnpm verify and pnpm exec playwright test. Then run pnpm chaos-lens ci --sample --profile offline --policy strict, followed by pnpm pack:local and the [independent package steps](../guides/setup.md#quick-start-with-npm). Use [the browser probe](../guides/compatibility-matrix.md) for secondary engines. The Windows build and smoke commands are in the [desktop guide](../guides/desktop.md). Package-manager deprecations, Node type stripping and Vite directive warnings were observed. They did not prevent builds.
