# Verification · Chaos Lens 0.3.0

> Historical verification record. For 0.3.1, see the [release notes](../releases/npm-stable.md) and [verification runs](https://github.com/kage01010/Chaos-Lens/actions/workflows/ci.yml).

Windows x64 on 16 December 2026. All application traffic in verification uses local fixtures. Unexecuted checks remain explicitly unverified.

**Final local status** · The phase log is chronological. Later checks supersede earlier interim results. The [release notes](../releases/v0.3.0.md) and [open checks](AUDIT-0.3.0.md#open-release-checks) describe the remaining scope before public distribution.

[Final verification summary](#final-verification-summary) · [Remaining checks](#remaining-checks)

## 0 · Repository assessment and baseline verification.

Both previous ZIP hashes matched. Node 24.24.0, pnpm 10.34.10, TypeScript 6.0.3, Playwright 1.66.0, React 19.3.1, Vite 8.4.4, Fastify 5.12.9, Zod 4.6.7. Unmodified pnpm verify passed schema, format, lint, typecheck and build (1.03 s, nonfatal Lucide client directive warnings). Vitest passed 94/102 in 151.33 s. Eight failures spanned slice, timing, conditions, reports and dashboard. Measured first frames at 211 and 776 ms. A timed click took 676 ms and missed a 500 ms disruption. On 2,000 isolated project records, four history reads took 225, 154, 161 and 163 ms. History rendered 2,000 rows in 1093 ms and opening a trace took 462 ms. Store plus server startup took 218 ms, RSS 193 MiB and 100 HTML exports 15 ms. These are individual host observations.

## 1 · Project onboarding and configuration diagnostics.

The old two-mode verifier reproduced an unexpected interrupted-save pass. The previous corrected catalog passed 10/10. The render barrier restored all 39 tests from the five failing files without changing time windows or assertions. Type checking, dashboard build and six targeted project tests passed. CLI inspection located the sample configuration, runner, spec and browser files. Full walkthrough testing follows.

## 2 · Playwright version compatibility improvements.

Type checking passed. Separate sample installations with 1.65.2 (Chromium 159.0.8154.6) and 1.64.1 (Chromium 156.0.8078.4) each passed the baseline and all six disrupted runs, recording restoration in all twelve disrupted results. Other versions remain outside the tested set.

## 3 · Browser capability abstraction and additional browser support.

On 1.66.0 WebKit 27.2 passed baseline, offline (6 checks, online and restoration) and viewport (4 checks and restoration). CPU returned UNSUPPORTED on both secondary engines. Firefox 162 launched but its tab subprocess failed (SpawnTarget). A direct Playwright newPage reproduced the crash outside the adapter. Firefox remains experimental and unverified. No OS isolation settings were changed.

## 4 · Custom browser condition profiles.

Type checking, production build and 3/3 new tests passed. A 1200 ms outage on the independent app restored, produced a reconnect, and retained its original snapshot and HTML after editing, archiving and deleting the profile. Invalid values, unknown fields, script properties and unsupported versions were rejected.

## 5 · Historical analytics and reliability comparisons.

Build and 6/6 storage and project tests passed. The repeated isolated 2,000-row benchmark took 66, 52, 50 and 48 ms to read all compact records. First history render fell from 1093 to 464 ms. Opening a trace took 422 ms. Startup including the one-time migration took 463 ms, up from 218 ms. Follow-up tests check quantiles and denominators.

## 6 · Improved errors and professional reporting.

Type check, production build and seven tests in four suites passed, including report export and opening offline. Further theme and print inspection follows the UI pass.

## 7 · One-command installation and package distribution.

Isolated npm 11.11.0 install of the local tgz (77 packages) in a Unicode path with spaces. Offline npx version 0.3.0, help, doctor (storage and browser ready) and corrected interrupted-save completed. No publication. Final archive will be regenerated after the UI pass.

## 8 · GitHub Actions integration.

Source and installed package both passed Field Notes baseline (4 checks) and offline (6 checks). Verified the JSON response and Markdown via a local GITHUB_STEP_SUMMARY. Type check passed. No hosted Actions run.

## 9 · Desktop application and installer.

Windows x64 electron-builder completed an unsigned NSIS build and unpacked app. The packaged Electron Node runtime completed a corrected interrupted-save (2/2), generated HTML, restored the exact run ID after relaunch and released both ports with exit 0. Native launch failed at the workspace ACL check. In a standard temp directory shell launch timed out before main executed. No sandbox switches or changes to permissions. Native dialogs, installed launch, shortcuts and uninstall remain unverified. No Linux or macOS builds.

## 10 · Light and dark themes and comprehensive UI refinement.

Type check, lint and dashboard build passed. Three dashboard integration tests passed. Screenshot review found and corrected a white brand on light and collapsed onboarding icons. Inspected both palettes with real records and 320 px screenshots.

## 11 · Performance and accessibility improvements.

18 axe scans (9 pages in 2 themes, WCAG A/AA tags through 2.2) found no violations. No document overflow at widths 320, 390, 768, 1024, 1280, 1440 and 1920. This is not a conformance assessment. Isolated 2k-row repeat: 537 ms initial server including migration, reads 72/58/52/59 ms, list 351 ms (50 rows), trace 590 ms, trends 103 ms, 100 HTML 25 ms, process RSS 185 MiB. Uncompressed main JS 431.4 KiB and CSS 44.0 KiB. Individual timings vary. Trace and HTML timings regressed in this sample. Desktop time to first paint unverified.

## 12 · Database migration and backward compatibility verification.

Read-only SQLite backups migrated twice. Verified exact events, state and checks for 52 version-0 playground runs, plus one schema-2 project and both matching historical outcomes, timelines and HTML reports. Seven persistence tests passed including invalid bytes, future version, failed migration rollback, writer lock and interrupted changes. Physical disk exhaustion and read-only media remain untested.

## 13 · Automated tests and end-to-end verification.

First integrated pass 108/110. Both navigation failures corrected and individually rerun. Extracted source pnpm verify passed schema, formatting, lint, types, Vite (740 ms), 110/110 Vitest checks in 22 files (197.13 s) and all ten expected mismatches plus ten corrected controls. Separate Playwright catalog 10/10 in 31.4 s.

## 14 · Clean installation and packaging verification.

220-file pre-audit archive. setup:local installed 233 packages from the existing store and used the matching cached shell. Clean verify passed and ci --sample recorded 4 + 6 passing checks. Native portable prompt, continue without installing, connected dashboard, Ctrl+O, directory picker, cancel and clean close verified. Window, process and loopback listener disappeared. No native installation, signing or uninstall verified yet. Final files require repack after review.

## 15 · Independent engineering audit and defect correction.

22/22 targeted tests passed. The two legacy copies reopened after stricter validation. Vite generated dependency notices and both font licenses were added. Desktop smoke verified missing-browser stop without a database, real execution, restart, close during execution and recovery. Final integrated checks follow. Windows installation, signing and non-Windows execution remain separate release gates.

## 16 · Documentation, demonstration and release preparation.

Updated setup, migration, platform, CLI and contributor guides, release notes and troubleshooting. Captured the captioned 70.76 s browser workflow, 14 dashboard and report screenshots and a separate native application screenshot. Prepared a source ZIP, local npm archive and unsigned Windows x64 installer and portable ZIP. Prior releases are preserved. Nothing was published.

Post-audit verification passed 114/114 tests, all 20 expected catalog outcomes and the separate 10/10 Playwright run. A fresh Windows installation created both shortcuts and the installed app captured a real interrupted save. Verified a clean local npm install, browser readiness, offline report generation and the strict sample. See the final verification summary for scope, timing and open checks.

## Final verification summary

| Check                | Observed result                                                                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm verify`        | Schema, Prettier, ESLint, TypeScript, production build and all 114 Vitest tests in 22 files passed. Vitest took 187.44 s.                                                                                                                                                                   |
| Catalog              | 10/10 buggy runs reproduced exactly the expected failed checks. 10/10 corrected runs passed. The separate `pnpm exec playwright test` passed 10/10 in 33.9 s.                                                                                                                               |
| Production dashboard | Vite built in 716 ms during verification. JS 442.60 kB (137.84 gzip), CSS 45.07 kB (11.38 gzip). Nonfatal Lucide client directive warnings. The final npm build took 825 ms with the same dashboard asset hashes.                                                                           |
| Project matrix       | Each of the three [tested runner versions](../guides/compatibility.md) passed Chromium baseline and all six profiles. WebKit passed three cases. Firefox page creation failed outside the adapter as well.                                                                                  |
| Migration            | Preserved 52 legacy playground runs and both historical project outcomes on backup copies. See phase 12. No live database was needed for the archive.                                                                                                                                       |
| Accessibility        | Keyboard navigation, mobile layout and OS color changes exercised. Nine screens in two themes yielded zero flagged violations in 18 axe scans. Seven viewport widths from 320 to 1920 px showed no document overflow.                                                                       |
| Distribution         | Fresh npm install with a local cache, no global CLI, 77 dependencies in a directory with spaces and Unicode. Version 0.3.0 and doctor passed. Strict Field Notes passed 4/4 baseline (3,114 ms) and 6/6 offline (4,776 ms). 100 internal links resolved across 23 installed Markdown files. |
| Package parity       | All 67 files outside Markdown matched the previous tested install, including the manifest. That install also served the dashboard, saved and reloaded history, generated a report and ran an exported Playwright spec outside the repository (1/1 in 5.9 s).                                |
| Presentation         | [Recorded comparison](../guides/demo-v03.md) at 1440 × 1000, 1,769 frames, played to the end in Chromium. Verified an offline HTML comparison and print PDF. The video shows the shared browser dashboard. The native desktop screenshot is separate.                                       |
| Local CI             | Source and npm commands produced JSON and Markdown. Strict policy returned 0 for the independent sample. The [manual workflow](../../.github/workflows/reliability.yml) has not run on a hosted runner.                                                                                     |

### Desktop and archive integrity

The Electron build produced an unsigned NSIS installer. The packaged service passed shutdown during missing-browser setup, execution and HTML generation, restart with the original run, interruption during a run and recovery. The native portable preview opened, displayed the picker via the Projects workflow and released its window, process and listener on close. A fresh per-user install from the final Windows x64 installer created Start menu and desktop shortcuts. The executable in the installed location opened a connected dashboard and ran the buggy Interrupted Save fixture. The expected editor mismatch appeared at 2,451 ms in a 26-event trace. This is successful detection of the intentional defect.

The native export dialog presented the correct run-based HTML filename. Automation could not confirm the file write. The final portable ZIP was recreated with 7-Zip after an integrity failure in an earlier ZIP. All 4,126 files in the extracted replacement matched the installer payload. The Windows binaries retain the guides from before the final documentation-only packaging correction. Use the current [Windows guide](../guides/desktop.md).

Verify artifacts against the adjacent `SHA256SUMS-0.3.0.txt`. Archive checks and the final clean extraction results travel alongside the downloads so that the source ZIP need not contain its own digest.

### Performance observations

One Windows host, 2,000 isolated test records. These are observations from individual runs. The first render now displays 50 rows with more available on demand. The later startup includes a schema migration.

| Operation                 |                 Original |        After changes |
| ------------------------- | -----------------------: | -------------------: |
| History render            |                 1,093 ms |               351 ms |
| Four history reads        | 225 / 154 / 161 / 163 ms | 72 / 58 / 52 / 59 ms |
| Server and store startup  |                   218 ms |               537 ms |
| Open a trace              |                   462 ms |               590 ms |
| Generate 100 HTML reports |                    15 ms |                25 ms |
| Process RSS               |                  193 MiB |              185 MiB |

Trend rendering measured 103 ms. Trace opening and report generation were slower in this run. Recheck on additional hosts before drawing broader conclusions.

## Remaining checks

- **Ready for local evaluation** on Windows x64 within the matrix above. Preserve backups and use only reviewed, single-origin projects without redirects. Node fixtures execute with the user's privileges. See [security boundaries](../../SECURITY.md).
- **Partially verified** Windows desktop lifecycle. Verify the final native file write, persisted bounds and preferences across installed restarts, upgrade, ordinary uninstall and history retention on a disposable account. The signing certificate is unavailable. No signed binaries were produced.
- **Blocked here** Firefox 162 page creation. No browser or OS isolation was weakened. Mac and Linux builds require appropriate hosts. No artifacts for them were produced.
- **Unverified** hosted Actions, public registry installation, a cache-empty download on a fresh OS, interrupted internet downloads, physical disk exhaustion, read-only media, screen readers, physical mobile devices and native first paint. Package setup used isolated directories and existing local caches.
- **Release decision** Keep the candidate local. Require platform validation and signed desktop checks before advertising a general desktop release. No upload, push, deployment or publication was performed.
