# 0.3.0 implementation

[Recorded checks](VERIFICATION-0.3.0.md) distinguish work performed from available host coverage.

- [x] 0 · Repository assessment and baseline verification.
- [x] 1 · Project onboarding and configuration diagnostics.
- [x] 2 · Playwright version compatibility improvements.
- [x] 3 · Browser capability abstraction and additional browser support.
- [x] 4 · Custom browser condition profiles.
- [x] 5 · Historical analytics and reliability comparisons.
- [x] 6 · Improved errors and professional reporting.
- [x] 7 · One-command installation and package distribution.
- [x] 8 · GitHub Actions integration.
- [x] 9 · Desktop application and installer.
- [x] 10 · Light and dark themes and comprehensive UI refinement.
- [x] 11 · Performance and accessibility improvements.
- [x] 12 · Database migration and backward compatibility verification.
- [x] 13 · Automated tests and end-to-end verification.
- [x] 14 · Clean installation and packaging verification.
- [x] 15 · Independent engineering audit and defect correction.
- [x] 16 · Documentation, demonstration and release preparation.

## Acceptance

Checks below cover the local candidate on Windows x64. Installer verification means fresh per-user setup, shortcuts, installed launch and an experiment. CI preparation means a checked-in workflow and local command verification. See [coverage limits](VERIFICATION-0.3.0.md#remaining-checks) for untested paths.

- [x] Existing playground functionality preserved
- [x] Existing project integration preserved
- [x] Existing release archives preserved
- [x] Guided onboarding functional
- [x] Project configuration validation functional
- [x] Improved error explanations functional
- [x] Playwright compatibility improvements verified
- [x] Browser capability detection implemented
- [x] Additional verified browser support documented
- [x] Custom condition profiles functional
- [x] Historical analytics functional
- [x] Historical calculations tested
- [x] Professional reports functional
- [x] Light theme complete
- [x] Dark theme complete
- [x] System theme complete
- [x] One-command installation pathway implemented
- [x] Local package installation verified
- [x] Desktop application functional
- [x] Available desktop installer verified
- [x] GitHub Actions workflow prepared
- [x] Existing data migrations verified
- [x] Unit tests pass
- [x] Integration tests pass
- [x] End-to-end tests pass
- [x] Production build passes
- [x] Type checking passes
- [x] Formatting passes
- [x] Linting passes
- [x] Existing regression scenarios pass expected controls
- [x] Browser resources cleaned up
- [x] Application shutdown verified
- [x] Clean installation verified
- [x] Documentation updated
- [x] Documentation links verified
- [x] Real screenshots captured
- [x] Release archive generated
- [x] Archive checksum verified
- [x] Final audit completed
- [x] Known limitations documented
- [x] No unresolved confirmed critical defects
- [x] No unresolved confirmed high-severity defects

## Phase log

### 0 · Repository assessment and baseline verification.

Inspected the existing 14 workspace projects, native runner, control server, storage, sample, dashboard, CLI, presets, tests, launch scripts, CI and project documents. Preserve existing data contracts, keep the React dashboard and extend the single Playwright adapter. The prior Windows launchers depend on a machine-specific Node executable. Registry lookup of chaos-lens returned 404 at assessment time. No name reservation or publication.

### 1 · Project onboarding and configuration diagnostics.

Added first-run choices, optional setup return, a Field Notes launcher, bounded metadata inspection without executing the project, shared structured diagnostics, readiness checks and the desktop picker interface. Preserved direct registration and editing. The playground now awaits two animation frames before scheduling click workflows.

### 2 · Playwright version compatibility improvements.

Use exact tested stable versions with semantic parsing. Playwright requires matching major and minor for connect. Older runners launch their own Chromium server in a disposable helper after trust and origin checks. Doctor defers launching local project code. No automatic dependency changes.

### 3 · Browser capability abstraction and additional browser support.

Added an explicit browser matrix and selected browser to the project, CLI, wizard, runtime and traces. Transport/CPU shaping stays Chromium-specific. Alternative engines use context routing, viewport and offline APIs. Doctor now creates a page as well as opening the process.

### 4 · Custom browser condition profiles.

One versioned, bounded condition per profile. Added profile persistence, import, export, duplicate, edit, archive and deletion. UI reviews a snapshot and the runner rejects stale definitions. Existing built-ins remain intact.

### 5 · Historical analytics and reliability comparisons.

Added Trends with UTC ranges, explicit metadata, outcome categories and interpolated duration quantiles. A successful write after an online event is an observation, not a claim about data durability. The transaction adds a validated summary projection and chronological index. Project lists show 50 records at a time.

### 6 · Improved errors and professional reporting.

Shared offline HTML report layout, scoped error boundaries and diagnostic mapping. Keep existing JSON, Markdown and CLI exit contracts. Reports embed their styles and have no remote dependencies.

### 7 · One-command installation and package distribution.

Build the same TypeScript sources into a small ESM CLI and include the built dashboard, scenarios and independent sample. Added setup:local, dev, start, pack:local and a no-argument dashboard entry. Package name availability is unreserved.

### 8 · GitHub Actions integration.

Optional workflow_dispatch example and ci command with a temporary isolated database, reviewed local suite or ephemeral sample, per-run deadlines, summary-only artifacts, cancellation and strict/assertions/report-only policies. Uses read-only checkout and pinned Actions.

### 9 · Desktop application and installer.

Selected Electron with sandboxed isolated renderer, user-data storage, picker-only IPC, native downloads, startup and shutdown hooks, and an ephemeral loopback service. Avoid redistribution of the browser binary. Offer matching Playwright installation on first use. Separate pinned npm locks for the shell and service.

### 10 · Light and dark themes and comprehensive UI refinement.

Dark graphite, soft light, OS preference and existing contrast mode. Set the initial theme from the workspace before rendering, map timeline track colors and provide adaptive onboarding, diagnostics, profiles and trends. Scoped the new choice controls to avoid affecting the experiment wizard.

### 11 · Performance and accessibility improvements.

Keep the indexed compact history and bounded initial row count. Added reduced-motion rules, keyboard-operable controls, semantic colors and mobile onboarding access. Further verification covers keyboard flows and persistence.

### 12 · Database migration and backward compatibility verification.

Validate future schema versions before writing. Initialize playground and project tables in one transaction and check required columns before commit. Use flushed temporary files for preference updates, reject stale form revisions, and avoid retention pruning on a theme-only save.

### 13 · Automated tests and end-to-end verification.

Extended coverage for first launch, keyboard focus, OS color changes, stale preferences, readiness, custom simulation, result filters, migration failures and CI classifications. The original empty overview test now enters it through Skip setup. The onboarding test targets the visible link and accessible filter name.

### 14 · Clean installation and packaging verification.

Exercised a new source extraction with no user settings, old database, dependency tree or built assets. Kept the earlier installed CLI in a separate Unicode directory. Validated the native portable build through the Windows desktop session after the restricted shell launch failed.

### 15 · Independent engineering audit and defect correction.

Consolidated three independent read-only reviews in AUDIT-0.3.0.md. Corrected verdict attribution, cancellation during close, stale registration trust, conflicting changes and deletes, contradictory historical outcomes, mixed profile groups, sample restart, installed regression paths, notices and desktop shutdown.

### 16 · Documentation, demonstration and release preparation.

Updated setup, migration, platform, CLI and contributor guides, release notes and troubleshooting. Captured the captioned 70.76 s browser workflow, 14 dashboard and report screenshots and a separate native application screenshot. Prepared a source ZIP, local npm archive and unsigned Windows x64 installer and portable ZIP. Prior releases are preserved. Nothing was published.
