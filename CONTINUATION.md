Previous release handoff. For the current version see [0.3.0](CONTINUE-0.3.0.md).

# Continuing Chaos Lens

## Current status

The 0.2.0 implementation and local release preparation are recorded in [progress](PROGRESS.md) and [the milestone checklist](PLAN.md). Keep both source archives and their checksum files. The work is local and unpublished. There is no authorized external release or remote staging target.

## Design boundaries

- Keep the five-app playground and its experiment format intact. Registered tests use separate records in the same versioned SQLite database.
- [The shared service](packages/engine/projects.ts) handles local and authorized staging registrations. [Execution](packages/engine/registered.ts) owns the browser and child process. [The adapter](packages/engine/adapter/runner.ts) imports a reviewed local config and spec. Each test owns its business expectations.
- Validate trust and the exact origin. Preserve run-time staging authorization. Use synthetic accounts and loopback infrastructure during development.
- Distinguish operational failures, observed assertion mismatches and inconclusive comparisons. Preserve missing observations. Keep raw project inputs out of reports. See [decisions](DECISIONS.md).

## Resume verification

Use Node 24.14+ on the 24.x line, pnpm 10.34.10 and a fresh source extraction.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium --only-shell
pnpm verify
pnpm exec playwright test
```

For the independent acceptance exercise, follow [the quick start](README.md#try-field-notes). To check package isolation, copy the sample source without dependencies or results to a separate directory outside this workspace, install there, run its native test and register its absolute path. Inspect the matching pair, export HTML and open the file offline. Use a disposable store for migration and destructive tests.

## Next engineering work

Verify the existing CI matrix on Linux and macOS when those hosts are available. Check termination of the Playwright worker tree, temporary storage cleanup, browser protocol support and timing under concurrent load. Repeat a cold installation with registry access. Broader framework configurations, external staging and assistive technology testing remain unverified. Keep the current [supported contract](docs/guides/projects.md) until new evidence warrants changes. [Roadmap](ROADMAP.md)
