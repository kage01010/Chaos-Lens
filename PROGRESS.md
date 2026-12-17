# Build log

## 0.3.0 · 16 December 2026

[Upgrade checklist](UPGRADE-0.3.0.md) · [Verification](VERIFICATION-0.3.0.md)

**Final local status** · The phase log is chronological. Later checks supersede earlier interim results. The [release notes](docs/releases/v0.3.0.md) and [open checks](AUDIT-0.3.0.md#open-release-checks) describe the remaining scope before public distribution.

### 0 · Repository assessment and baseline verification.

Inspected the existing 14 workspace projects, native runner, control server, storage, sample, dashboard, CLI, presets, tests, launch scripts, CI and project documents. Preserve existing data contracts, keep the React dashboard and extend the single Playwright adapter. The prior Windows launchers depend on a machine-specific Node executable. Registry lookup of chaos-lens returned 404 at assessment time. No name reservation or publication. Both previous ZIP hashes matched. Node 24.24.0, pnpm 10.34.10, TypeScript 6.0.3, Playwright 1.66.0, React 19.3.1, Vite 8.4.4, Fastify 5.12.9, Zod 4.6.7. Unmodified pnpm verify passed schema, format, lint, typecheck and build (1.03 s, nonfatal Lucide client directive warnings). Vitest passed 94/102 in 151.33 s. Eight failures spanned slice, timing, conditions, reports and dashboard. Measured first frames at 211 and 776 ms. A timed click took 676 ms and missed a 500 ms disruption. On 2,000 isolated project records, four history reads took 225, 154, 161 and 163 ms. History rendered 2,000 rows in 1093 ms and opening a trace took 462 ms. Store plus server startup took 218 ms, RSS 193 MiB and 100 HTML exports 15 ms. These are individual host observations.

### 1 · Project onboarding and configuration diagnostics.

Added first-run choices, optional setup return, a Field Notes launcher, bounded metadata inspection without executing the project, shared structured diagnostics, readiness checks and the desktop picker interface. Preserved direct registration and editing. The playground now awaits two animation frames before scheduling click workflows. The old two-mode verifier reproduced an unexpected interrupted-save pass. The previous corrected catalog passed 10/10. The render barrier restored all 39 tests from the five failing files without changing time windows or assertions. Type checking, dashboard build and six targeted project tests passed. CLI inspection located the sample configuration, runner, spec and browser files. Full walkthrough testing follows.

### 2 · Playwright version compatibility improvements.

Use exact tested stable versions with semantic parsing. Playwright requires matching major and minor for connect. Older runners launch their own Chromium server in a disposable helper after trust and origin checks. Doctor defers launching local project code. No automatic dependency changes. Type checking passed. Separate sample installations with 1.65.2 (Chromium 159.0.8154.6) and 1.64.1 (Chromium 156.0.8078.4) each passed the baseline and all six disrupted runs, recording restoration in all twelve disrupted results. Other versions remain outside the tested set.

### 3 · Browser capability abstraction and additional browser support.

Added an explicit browser matrix and selected browser to the project, CLI, wizard, runtime and traces. Transport/CPU shaping stays Chromium-specific. Alternative engines use context routing, viewport and offline APIs. Doctor now creates a page as well as opening the process. On 1.66.0 WebKit 27.2 passed baseline, offline (6 checks, online and restoration) and viewport (4 checks and restoration). CPU returned UNSUPPORTED on both secondary engines. Firefox 162 launched but its tab subprocess failed (SpawnTarget). A direct Playwright newPage reproduced the crash outside the adapter. Firefox remains experimental and unverified. No OS isolation settings were changed.

### 4 · Custom browser condition profiles.

One versioned, bounded condition per profile. Added profile persistence, import, export, duplicate, edit, archive and deletion. UI reviews a snapshot and the runner rejects stale definitions. Existing built-ins remain intact. Type checking, production build and 3/3 new tests passed. A 1200 ms outage on the independent app restored, produced a reconnect, and retained its original snapshot and HTML after editing, archiving and deleting the profile. Invalid values, unknown fields, script properties and unsupported versions were rejected.

### 5 · Historical analytics and reliability comparisons.

Added Trends with UTC ranges, explicit metadata, outcome categories and interpolated duration quantiles. A successful write after an online event is an observation, not a claim about data durability. The transaction adds a validated summary projection and chronological index. Project lists show 50 records at a time. Build and 6/6 storage and project tests passed. The repeated isolated 2,000-row benchmark took 66, 52, 50 and 48 ms to read all compact records. First history render fell from 1093 to 464 ms. Opening a trace took 422 ms. Startup including the one-time migration took 463 ms, up from 218 ms. Follow-up tests check quantiles and denominators.

### 6 · Improved errors and professional reporting.

Shared offline HTML report layout, scoped error boundaries and diagnostic mapping. Keep existing JSON, Markdown and CLI exit contracts. Reports embed their styles and have no remote dependencies. Type check, production build and seven tests in four suites passed, including report export and opening offline. Further theme and print inspection follows the UI pass.

### 7 · One-command installation and package distribution.

Build the same TypeScript sources into a small ESM CLI and include the built dashboard, scenarios and independent sample. Added setup:local, dev, start, pack:local and a no-argument dashboard entry. Package name availability is unreserved. Isolated npm 11.11.0 install of the local tgz (77 packages) in a Unicode path with spaces. Offline npx version 0.3.0, help, doctor (storage and browser ready) and corrected interrupted-save completed. No publication. Final archive will be regenerated after the UI pass.

### 8 · GitHub Actions integration.

Optional workflow_dispatch example and ci command with a temporary isolated database, reviewed local suite or ephemeral sample, per-run deadlines, summary-only artifacts, cancellation and strict/assertions/report-only policies. Uses read-only checkout and pinned Actions. Source and installed package both passed Field Notes baseline (4 checks) and offline (6 checks). Verified the JSON response and Markdown via a local GITHUB_STEP_SUMMARY. Type check passed. No hosted Actions run.

### 9 · Desktop application and installer.

Selected Electron with sandboxed isolated renderer, user-data storage, picker-only IPC, native downloads, startup and shutdown hooks, and an ephemeral loopback service. Avoid redistribution of the browser binary. Offer matching Playwright installation on first use. Separate pinned npm locks for the shell and service. Windows x64 electron-builder completed an unsigned NSIS build and unpacked app. The packaged Electron Node runtime completed a corrected interrupted-save (2/2), generated HTML, restored the exact run ID after relaunch and released both ports with exit 0. Native launch failed at the workspace ACL check. In a standard temp directory shell launch timed out before main executed. No sandbox switches or changes to permissions. Native dialogs, installed launch, shortcuts and uninstall remain unverified. No Linux or macOS builds.

### 10 · Light and dark themes and comprehensive UI refinement.

Dark graphite, soft light, OS preference and existing contrast mode. Set the initial theme from the workspace before rendering, map timeline track colors and provide adaptive onboarding, diagnostics, profiles and trends. Scoped the new choice controls to avoid affecting the experiment wizard. Type check, lint and dashboard build passed. Three dashboard integration tests passed. Screenshot review found and corrected a white brand on light and collapsed onboarding icons. Inspected both palettes with real records and 320 px screenshots.

### 11 · Performance and accessibility improvements.

Keep the indexed compact history and bounded initial row count. Added reduced-motion rules, keyboard-operable controls, semantic colors and mobile onboarding access. Further verification covers keyboard flows and persistence. 18 axe scans (9 pages in 2 themes, WCAG A/AA tags through 2.2) found no violations. No document overflow at widths 320, 390, 768, 1024, 1280, 1440 and 1920. This is not a conformance assessment. Isolated 2k-row repeat: 537 ms initial server including migration, reads 72/58/52/59 ms, list 351 ms (50 rows), trace 590 ms, trends 103 ms, 100 HTML 25 ms, process RSS 185 MiB. Uncompressed main JS 431.4 KiB and CSS 44.0 KiB. Individual timings vary. Trace and HTML timings regressed in this sample. Desktop time to first paint unverified.

### 12 · Database migration and backward compatibility verification.

Validate future schema versions before writing. Initialize playground and project tables in one transaction and check required columns before commit. Use flushed temporary files for preference updates, reject stale form revisions, and avoid retention pruning on a theme-only save. Read-only SQLite backups migrated twice. Verified exact events, state and checks for 52 version-0 playground runs, plus one schema-2 project and both matching historical outcomes, timelines and HTML reports. Seven persistence tests passed including invalid bytes, future version, failed migration rollback, writer lock and interrupted changes. Physical disk exhaustion and read-only media remain untested.

### 13 · Automated tests and end-to-end verification.

Extended coverage for first launch, keyboard focus, OS color changes, stale preferences, readiness, custom simulation, result filters, migration failures and CI classifications. The original empty overview test now enters it through Skip setup. The onboarding test targets the visible link and accessible filter name. First integrated pass 108/110. Both navigation failures corrected and individually rerun. Extracted source pnpm verify passed schema, formatting, lint, types, Vite (740 ms), 110/110 Vitest checks in 22 files (197.13 s) and all ten expected mismatches plus ten corrected controls. Separate Playwright catalog 10/10 in 31.4 s.

### 14 · Clean installation and packaging verification.

Exercised a new source extraction with no user settings, old database, dependency tree or built assets. Kept the earlier installed CLI in a separate Unicode directory. Validated the native portable build through the Windows desktop session after the restricted shell launch failed. 220-file pre-audit archive. setup:local installed 233 packages from the existing store and used the matching cached shell. Clean verify passed and ci --sample recorded 4 + 6 passing checks. Native portable prompt, continue without installing, connected dashboard, Ctrl+O, directory picker, cancel and clean close verified. Window, process and loopback listener disappeared. No native installation, signing or uninstall verified yet. Final files require repack after review.

### 15 · Independent engineering audit and defect correction.

Consolidated three independent read-only reviews in AUDIT-0.3.0.md. Corrected verdict attribution, cancellation during close, stale registration trust, conflicting changes and deletes, contradictory historical outcomes, mixed profile groups, sample restart, installed regression paths, notices and desktop shutdown. 22/22 targeted tests passed. The two legacy copies reopened after stricter validation. Vite generated dependency notices and both font licenses were added. Desktop smoke verified missing-browser stop without a database, real execution, restart, close during execution and recovery. Final integrated checks follow. Windows installation, signing and non-Windows execution remain separate release gates.

### 16 · Documentation, demonstration and release preparation.

Updated setup, migration, platform, CLI and contributor guides, release notes and troubleshooting. Captured the captioned 70.76 s browser workflow, 14 dashboard and report screenshots and a separate native application screenshot. Prepared a source ZIP, local npm archive and unsigned Windows x64 installer and portable ZIP. Prior releases are preserved. Nothing was published. Post-audit verification passed 114/114 tests, all 20 expected catalog outcomes and the separate 10/10 Playwright run. A fresh Windows installation created both shortcuts and the installed app captured a real interrupted save. Verified a clean local npm install, browser readiness, offline report generation and the strict sample. See the final verification summary for scope, timing and open checks.

## 0.2.0 work log · 16 December 2026

### Phase 0 · Source and baseline

The 141 source files matched the prior extraction. The original ZIP retains SHA-256 0716f73d37ace489e8cc769be2054d71289b9c53d1154ada68c1f8171701a3b5. On Windows x64, Node 24.24.0 and pnpm 10.34.10, the unmodified pnpm verify passed schema, formatting, ESLint, TypeScript, Vite, all 82 tests across 15 files and all ten Playwright exports in both modes. No baseline failures.

Reviewed package boundaries, project documents, prior audit, release notes, presets, tests and React components. The original engine assumes a synthetic fixture, the stored mode is buggy or corrected, and reports can include field values. Preserve those semantics for the playground. Share controls, event types and rendering with a separate project result contract. The [checklist](PLAN.md) tracks milestones.

### Phase 1 · Projects and storage

Added typed project records, revision checks, project-specific retention and a shared service in packages/shared, storage and engine. Added projects, suites and doctor commands in packages/cli. TypeScript and the CLI Chromium diagnostic passed. A database backup migrated with 52/52 readable runs and 52 screenshots. A local registration survived archiving and reopening. The original archive remains unchanged.

### Phase 2 · Independent Playwright execution

Added samples/field-notes with its own server, configuration and native test. Its direct Playwright run passed before integration. The same unchanged spec passed through packages/engine/registered.ts for baseline and each of latency, download, upload, CPU, narrow viewport and a temporary outage. All six controls restored. The offline test recorded six assertions, a browser online event and HTTP 204. Other runs recorded four assertions. The Playwright adapter owns its temporary config, reporter and browser server.

### Phase 3 · Authorization and isolation

Added opt-in staging with run-time reconfirmation, one reviewed origin, direct root readiness without following redirects, single-page Chromium restrictions and private runner output. Tests in tests/projects.test.ts and tests/registered.test.ts passed 14/14 with type checking. A second loopback listener received no requests, cancellation closed the managed browser, and assertion messages and URL fragments were absent from stored observations. Only local staging rehearsals were executed.

### Phase 4 · Project workflow

Added project onboarding, guided conditions and review, project history and shared cancellation in apps/dashboard and apps/server. The production build, TypeScript and ESLint passed after fixing a promise type in the shared batch controller. Chromium registered the independent app, checked it and completed an offline pair. A first axe pass reported one inline history-link style issue on both desktop and mobile.

### Phase 5 · Comparison and reports

Shared project comparison requires a matching suite and registration revision, browser and runtime, spec/config hash and timeout. Source positions identify assertions and missing observations remain explicit. Added report generation in packages/reporter/projects.ts and browser and CLI coverage. Both interface tests passed, including offline HTML viewing, three downloads, history and deletion. The next full run includes additional failed baseline and unobserved assertion checks.

### Phase 6 · Full verification and a shutdown race

The first full run passed 99/100. In apps/playground/index.ts an aborted delay fell through to HTTP 200. Added a direct shutdown regression in tests/engine-integrity.test.ts. All 12 focused tests passed. Under load the rerun passed 100/101 and exposed ERR_CONNECTION_REFUSED because teardown raced browser observation. packages/engine/index.ts now closes the browser before stopping the service. The original assertion stayed intact. All 24 stress trials ended with Incomplete at page close. Full pnpm verify then passed 101/101 across 19 files, both ten-spec catalog modes, type checking, lint, format, schema and production build. Default Playwright passed 10/10. No headless shell or temporary suite directories remained. A separate Field Notes directory outside the workspace installed its own three dependencies, passed its native test and integrated through CLI registration without changing the spec. Both offline comparison runs passed with four shared checks and two outage-only checks.

### Phase 7 · Dashboard review and recording

Reviewed actual Chromium screenshots of the sample, empty state, registration, review, progress, project, wizard and comparison at desktop and narrow widths. Fixed link styling and clipped mobile metadata in projects.css. Nine dashboard views and the sample returned zero violations in the selected axe WCAG A/AA checks. The 320 px comparison had no horizontal page overflow. ProjectStatus.tsx separates shared checks and badges. Summaries filter old revisions. A staging wizard test first missed an implicitly labeled select. Confirmed the accessible combobox name and corrected the locator. Both dashboard tests passed, including staging consent, environment switching, all six profile choices, cancellation, exports, deletion and a real loopback staging run. Recorded the 75-second walkthrough, verified both UUIDs in its HTML export and decoded the full WebM. Full assistive technology and non-Windows checks remain open.

### Phase 8 · Release preparation

Prepared README, PLAYGROUND, ARCHITECTURE, DECISIONS, SECURITY, CONTRIBUTING, CHANGELOG, ROADMAP, AUDIT, CONTINUATION, the sample instructions, migration and integration guides, screenshots, video and [release notes](docs/releases/v0.2.0.md). The source archive excludes caches, history, installed dependencies, local settings, reports and compiled output. Its SHA-256 file is a sibling of the archive. Nothing has been published.

A clean extraction on Windows x64 reused 233 packages across 14 workspaces with pnpm install --offline --frozen-lockfile. The Chromium shell was cached. pnpm verify passed schema, format, lint, strict TypeScript, Vite build (629 ms), 102 tests across 19 files (138.67 s), ten expected buggy failures and ten corrected passes. pnpm exec playwright test passed all ten in 22.2 s. No headless shell processes or chaos-suite temporary directories remained. Node type stripping, Lucide directives and terminal color configuration produced nonfatal warnings.

Ran the documented sample commands in that extraction. The direct test passed. Its CLI baseline passed in 3406 ms, the outage passed in 4617 ms and the HTML comparison opened offline. An isolated database copy retained both runs with expiry off, then pruned both with a one-day limit and a test clock advanced three days. An additional independent local form passed its own test and normal run. At 390 px a CSS rule hid the field, changing just one expectation to failed with restoration confirmed and exit status 1. Checked all eight primary dashboard destinations and mobile keyboard navigation. The live upgraded store showed 52 existing playground runs and zero unreadable records. No demo registrations were added to it.

Remaining verification includes cold network installation, Linux, macOS, hosted CI, wider assistive technology coverage and any separately authorized external staging. No third-party application was tested.

## v0.1.0 release preparation · 15 December 2026

**Unpublished source candidate.** See the [release notes](docs/releases/v0.1.0.md) and [recorded walkthrough](docs/guides/demo.md). Entries below this section describe earlier milestones and their test counts.

### Changes

Updated README, architecture, contribution, setup, troubleshooting and CLI guidance. The dashboard and CLI read the root package version. Command help describes each entry. History identifies baselines and seeds. The verifier now selects exact catalog filenames, after reproducing a case where a local export with a longer name ran alongside the bundled spec. The read-only schema check rejected a deliberately changed file without rewriting it. Local UUID exports, dependency trees, generated builds, test results, machine configuration and SQLite files stay outside the source distribution.

### Clean Windows extraction

The candidate was extracted without dependencies, build output, settings or history. The Windows x64 run used Node 24.24.0, pnpm 10.34.10 and Chromium 160.0.8195.19. The frozen offline installation reused 233 packages across 13 workspace projects. The Playwright install step found the cached matching headless shell.

| Check                                | Observed result                                                                                                                                                                                                                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm verify`                        | Exit 0. Schema, format, ESLint, strict TypeScript and the production Vite build passed.                                                                                                                                                                                                   |
| Vitest                               | 82 tests in 15 files passed, including normal controls for all ten presets.                                                                                                                                                                                                               |
| Two-mode Playwright verifier         | Each of ten buggy exports produced its intended mismatches. All ten corrected exports passed.                                                                                                                                                                                             |
| Separate `pnpm exec playwright test` | Ten passed with no retries. No Chromium headless shell process remained after verification.                                                                                                                                                                                               |
| CLI and dashboard                    | Baseline passed, disrupted draft failed, corrected draft passed and the extra retry-window YAML passed. The dashboard opened the stored mismatch, comparison and preview. HTML, Markdown and JSON were exported. Offline Chromium decoded the embedded 1080 × 680 PNG.                    |
| Documentation                        | Ran the PowerShell and Bash examples on Windows, including export and execution of each generated test. Checked local Markdown targets and all 11 example files. Matched the ten catalog capture IDs to the 30-run research matrix and checked the observations in the 12 timing samples. |
| Demonstration                        | Recorded two fresh local experiments and ran the downloaded regression. Chromium decoded the entire captioned 1440 × 1000 WebM through 60 seconds.                                                                                                                                        |

The final verification log and checklist are documentation-only updates. The clean installation reused local caches. A network bootstrap, Linux and macOS runs, external CI and publication were outside this verification. Node's experimental fixture-transpilation warning and the Vite warnings about Lucide client directives remain visible.

## Phase 0 · Planning

Started from empty work/ and outputs/ on Windows. Found Node 24.24 in the desktop runtime, Edge 159 and Python 3.12. No Git, npm or pnpm on PATH. Verified registry access with Node, installed pnpm 12.29 in scratch space and checked its version. See PLAN.md, ARCHITECTURE.md and DECISIONS.md. No app existed to test.

## Phase 1 · CLI proof

Built apps/playground, packages/{engine,cli,scenarios}, examples/interrupted-save.yaml and tests/slice.test.ts. Pinned pnpm 10.34.10 after pnpm 12 failed to obtain a Windows store lock. Typecheck passed. Initial two tests exposed premature browser shutdown during assertions. Awaiting all reads before cleanup fixed both. CLI observed net::ERR_INTERNET_DISCONNECTED, empty text with Saved (buggy, exit 1) versus intact text and Saved (corrected, exit 0). Vitest passed 2/2. Proceed to expansion.

## Phase 2 · Engine expansion

Added packages/{browser,assertions,recorder,shared,storage}, JSON schema, ten examples and five synthetic apps. Serialize CDP changes and recompute effective limits when overlapping conditions end. Store validated snapshots in SQLite. All 20 buggy/corrected Chromium cases passed. Fixed a validator crash on an empty workflow, then passed all 5 core tests, including overlap, baseline, closure, cancellation and corruption. Strict tsc passed. Next add reports and executable exports.

## Phase 3 · Developer tools

Implemented packages/reporter, packages/engine/settings.ts and Commander commands for run, pair, replay, compare, export, reports, history, deletion and playground. Fixed missing engine Zod dependency. Typecheck and report test passed. Exported actual failing run f5646067-43a9-423c-90e4-02a38c3f2c48. Playwright Test reported exactly the editor mismatch in buggy mode and passed in corrected mode. Generated tests reuse the engine to keep setup and fault scheduling identical. Start dashboard work.

## Phase 4 · Dashboard

Built apps/server, apps/dashboard and tests/dashboard.test.ts. Seven connected views share the same store and engine. Fixed a strict test locator that matched an inspector and its hidden log. Verified real run, trace inspection, zoom, filtering, download, replay cancellation, comparison, iframe interaction, history filter, 390px width and cross-origin rejection in Chromium. Typecheck and Vite build passed with a Lucide module directive warning. Continue to repeatability and minimization.

## Phase 5 · Reproducibility and reduction

Added repeat batches, retained-run counts, synchronized comparison, packages/engine/minimize.ts and three minimization tests. CLI repeated Interrupted Save three times with three identical preservation failures and no operational error (1663, 1497, 1553 ms). The reducer attempted six subsets and kept the original workflow. Baseline and corrected controls prevent removing the input to manufacture a failure. Typecheck, build and four focused tests passed.

## Phase 6 · Quality assurance

Windows x64, Node 24.24.0, Chromium 160.0.8195.19. Performed 30 real executions (10 normal passes, 10 buggy mismatches, 10 corrected passes). Each of the 10 exported Playwright specs failed on an assertion in buggy mode and passed in corrected mode. Checked all views with axe. Subsequent automation detected a hover contrast issue, fixed in style.css. All 34 Vitest tests passed including timeout, navigation, overlap and axe. Typecheck, lint and build passed. Chromium rendered an offline report and decoded its image. Closing the dashboard released the listening port and zero chrome-headless-shell processes remained. Linux and macOS were unavailable locally.

## Phase 7 · Local release candidate

Added README, setup and scenario guides, architecture decisions, community files, Apache-2.0 license, pinned GitHub Actions, 10 generated regressions, screenshots and seven research notes backed by research/measurements.json. No remote repository or package was published.

Verified a clean Windows extraction with an empty node_modules tree and no prebuilt dashboard or database. pnpm 10.34.10 installed the frozen lock using its local store. Playwright reused its downloaded shell. Schema regeneration matched byte for byte. Formatting, typecheck, ESLint, production build, a corrected CLI run, all 35 Vitest tests across six files and all 10 corrected Playwright specs passed. The extra test checks explicit YAML timeout precedence. The local launcher returned HTTP 200 on the dashboard info endpoint. Links in repository Markdown resolve to local targets.

## Follow-up · Reliability verification

The initial checklist was complete. Read the handoff, inspected the source and reran the Windows checks before editing. The original 35 Vitest tests and 10 corrected Playwright exports passed. A targeted reproduction then exposed a browser closure during an eight-second wait. The original runner waited for the two-second experiment deadline and misclassified the closure as a timeout.

### Browser and scheduler

- Changed packages/browser/index.ts and controls.ts. A page close, crash or failed scheduled mutation interrupts pending waits with the original reason. Active spans retain their measured duration. Recovery ordering uses sequence numbers to resolve millisecond ties.
- Replaced the legacy combined CDP network call with per-rule transport controls followed by a renderer state update. Requested capabilities are checked before the workflow. Verified real request failure and reconnect while latency remained active.
- Added the ten normal buggy controls to tests/slice.test.ts. All 30 catalog cases passed. Across 12 additional Windows repeats at normal and 4× CPU settings the buggy editor lost the draft six times and the corrected editor retained it six times. [Measurements](research/timing.md)

### Reduction and observation

- The reducer preserves the exact set of failed checks and requires both controls to pass. It now shortens durations after trying deletions. The CLI writes all three traces per accepted trial under RUN_ID.min-traces. Rejected attempts stay out of history.
- With ten candidates the Interrupted Save example kept all actions, shortened offline from 500 to 125 ms and reduced the wait from 1000 to 500 ms. A separate baseline passed, the buggy disruption lost the draft, and the corrected disruption passed.
- Added optional within windows, concurrent sampling and visible deadlines. The browser scheduler keeps expiry timers alive during observation. Updated the schema, validation, CLI, comparison inputs, reports and UI. Freshly exported [Retry window](examples/retry-window.yaml) failed both application checks in buggy mode and passed in corrected mode. Verified the offline report and embedded PNG in Chromium.
- Fixed the dashboard API's handling of the configured timeout for YAML without an explicit value. Damaged result bodies are now reported separately so valid history remains available. All 39 existing records loaded without migration.

### Verification

The new pnpm verify:regressions command and CI job require the intended application mismatches in buggy mode and success in corrected mode. An extra check against an empty browser directory correctly rejected the missing executable. A clean Windows extraction installed 233 packages from the local pnpm store with a frozen lockfile and reused the Playwright shell. Schema regeneration matched, formatting, type checking, lint and build passed, and all 58 Vitest tests across ten files passed. All ten catalog exports failed on expected fixture assertions in buggy mode and passed in corrected mode in the clean extraction. A separate freshly generated Playwright test also distinguished the two implementations. Verified the updated loopback dashboard with 39 prior runs and checked the refreshed timeline and scenario screenshots.

### Handoff

Read PLAN.md, ARCHITECTURE.md and DECISIONS.md before extending the project. Run pnpm build before pnpm test, then pnpm verify:regressions. The working copy has local measurements. The source archive excludes installed dependencies, dist, SQLite and machine-specific paths. Check ROADMAP.md for scope. Linux and macOS jobs remain unexecuted. Only a Windows host was available, with no installed Linux subsystem. No remote workflow was triggered. The regression generator requires this checkout. The mock service is ephemeral. Retention applies to SQLite records, while exported files and reduction traces have their own lifetime. The seed controls synthetic jitter and host timing varies.

## Public release audit · 15 December 2026

Read the planning and architecture notes and inspected the implementation. Baseline TypeScript, 58 Vitest cases and ten generated specs in each fixture mode passed. Independent probes exposed data loss during CLI help, late observation passes, broken fixture loads counted as mismatches, cancellation delays and misleading recovery intervals. [AUDIT.md](AUDIT.md) lists seven high, six medium and one low severity finding with original source ranges, repair descriptions and regression coverage.

### Implementation

- Updated packages/engine, browser, assertions, shared and recorder. Checks sample independently, distinguish a timeout with no evidence from a measured mismatch and keep input order. Broken fixture responses and failed script initialization now produce operational errors. Cancellation interrupts setup and protocol changes. Open request spans have an explicit disposition.
- Updated packages/storage and cli. Terminal result validation covers reads and writes. Read-only commands preserve expired evidence. Retention runs after saving results or settings. Command syntax errors return 2 and support JSON output.
- Updated apps/playground, server and dashboard. Reconnect metrics require a successful related request. Corrected fixtures retain pending edits and the last acknowledged step. Dashboard cancellation is scoped to a batch. Polling cannot restore stale snapshots. Removed the redundant dashboard YAML dependency.
- Updated packages/reporter, scenarios and scripts. Input size uses UTF-8 bytes. Browser descriptions stay on one comment line. Catalog verification requires the intended complete mismatch set and Vitest checks generated bodies against the current presets. Enabled TypeScript unused declaration and fallthrough checks.

### Checks during repair

The first complete working-copy run passed 77 tests. Two further cases covered rejected observer promises and uncaught script errors. The observer test initially assumed promise rejection happened before the next synchronous notification. It now checks that the observer is disabled after rejection is handled. All 11 engine integrity cases then passed. The production dashboard build, API cancellation tests, browser dashboard flow and stricter two-mode export checks passed. An isolated backup of the existing history yielded 42 readable results with 42 screenshots and no unreadable rows. The test processes left no Chromium headless shell processes after the working-copy run.

### Clean extraction

The Windows x64 extraction used Node 24.24.0, pnpm 10.34.10 and Chromium 160.0.8195.19. A frozen offline install reused 233 cached packages. Schema bytes matched. Prettier, TypeScript, ESLint and the production build passed. All 79 tests in 14 files passed. Each of ten exported Playwright specs produced its exact intended mismatches in buggy mode and passed in corrected mode. Interrupted Save passed in corrected mode from the CLI. Its HTML report opened in offline Chromium with a decodable 1080 × 680 PNG. JSON and HTML both reported 51 ms to acknowledged completion for that run.

The remaining platform check is the Linux and macOS matrix. Node still warns about experimental type stripping and the bundler warns about Lucide's client directive. No remote jobs ran and no release was published. Rebuild and restart older dashboard processes to pair the new cancellation API with its UI. Review [the release audit](AUDIT.md) before extending the scheduler or changing retention.

## Dashboard design review · 15 December 2026

### Interface and trace inspection

Reviewed the running dashboard in Chromium using an isolated copy of 42 retained experiments. Compared the original desktop and narrow layouts with successive screenshots. The [timeline guide](docs/guides/timeline.md) and screenshots in docs/images use recorded local runs. The redesign keeps the existing engine, API, results and report formats.

- Updated navigation, overview, history, comparison, scenario editor and live run controls. Added compact history rows, selectable duration points, connection recovery, first-run guidance and status announcements.
- Split the timeline into interaction logic, track rendering and layout calculations. Active tracks open by default. All ten remain available. Duration bars, overlapping requests, event groups and offline intervals share the recorded clock. A draggable ruler, keyboard stepping, searchable events and a shared comparison cursor support inspection.
- Added layout and browser coverage in tests/timeline.test.ts and scoped the existing dashboard assertions to their intended controls. Exercised loading, empty history, retry, missing runs, the first recording, event inspection and comparison in a browser with isolated storage.

### Verification

The Windows production build, format check, TypeScript and ESLint passed. All 81 tests in 15 files passed. Each of the ten exported Playwright scenarios detected its intended mismatches in buggy mode and passed in corrected mode. Inspected the final screenshots from the local dashboard, including [Interrupted Save](docs/images/timeline.png), [run comparison](docs/images/comparison.png) and [the phone layout](docs/images/phone.png).

The Chromium checks included 320, 390, 768 and 1440 CSS pixel widths. Automated axe scans of seven views at 390 and 1440 pixels reported no violations under the selected WCAG 2 A, AA and 2.1 AA tags. Physical mobile devices, manual screen reader use and other operating systems remain unverified.
