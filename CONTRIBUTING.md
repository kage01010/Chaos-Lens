# Contributing to Chaos Lens

Start with a specific user-visible failure or a small documentation improvement. Read the [code of conduct](CODE_OF_CONDUCT.md). If a defect could expose data or cross a trust boundary, follow [the security policy](SECURITY.md#report-a-vulnerability) before opening an issue or pull request. For a normal issue, include the scenario, implementation, seed, runtime versions, expected result and the observation that surprised you.

## Set up a working tree

Follow [the installation steps](docs/guides/setup.md#one-command-checkout-setup) from the repository root. The project uses native TypeScript execution in Node and a production Vite build for the dashboard. There is no package publishing step.

```sh
pnpm build
pnpm test tests/slice.test.ts -t "interrupted-save"
pnpm exec playwright test interrupted-save.spec.ts
```

The focused Vitest cases exercise a normal control and both implementations under disruption. Playwright checks the exported scenario against corrected mode by default. If a browser fails to launch, fix the environment before interpreting outcomes. [Troubleshooting](docs/guides/troubleshooting.md)

## Make a focused change

1. Reproduce the problem on a bundled fixture with synthetic data. Record how to tell an implementation defect from a runner error.
2. Add a failing behavioral test when fixing code. Assert the actual text, status, order or request relevant to the invariant. An error exit by itself is insufficient.
3. Keep engine changes independent of the CLI and dashboard. Use strict TypeScript, named fixture targets and cancellable work. Release resources on cancellation and failure.
4. Run the focused tests, then use `pnpm verify` before requesting review. Report any checks you could not run. Include before and after screenshots for visible changes.

### Change the Playwright adapter

Keep the [independent sample](samples/field-notes/README.md) usable with its own native runner. Run `pnpm test tests/projects.test.ts tests/registered.test.ts tests/project-cli.test.ts tests/project-dashboard.test.ts` after the production build. Use disposable stores and loopback services, including for staging tests. Never contact a real staging host from tests. Exercise cancellation during a running browser, the no-assertion case, unhappy setup paths and failed baselines. Check that secret sentinels and URLs are absent from stored records and all reports. Look for leftover processes and temporary output.

For migration changes, create an unversioned fixture database, preserve the screenshot and reopen it. For interface changes check keyboard operation, 320 px and desktop layouts, and offline report viewing. Capture only synthetic data. Record platform limits and reproducible commands in the pull request.

### Add or update a preset

- Place YAML in [examples](examples/) and register the ID in [the scenario catalog](packages/scenarios/index.ts). Keep the [authoring guide](docs/guides/scenarios.md) accurate. An exploratory YAML file can remain outside the preset list.
- Confirm that the buggy baseline passes, the disruption breaks the intended checks and the corrected implementation passes. For a new invariant, update [the expected mismatch contract](scripts/regression-contract.ts) and its tests.
- Export a **disrupted buggy** run with `pnpm chaos-lens export RUN_ID`. Review it, rename the UUID file to the preset ID plus `.spec.ts` under [regressions](regressions/) and format it. Keep the generated capture header. [The catalog test](tests/slice.test.ts) compares the formatted body with a fresh export.
- Add the scenario, observable defect, correction and spec link to [the fixture table](docs/scenarios/README.md). Document new observations as separate measurements with environment and scope. Keep historical captures intact.

### Change an engine control

Define units, trigger rules, overlap behavior, cleanup and unsupported capabilities. See [architecture](ARCHITECTURE.md) for ownership. Test competing timers, cancellation, a missed trigger and both fixture modes where relevant. Use event order or explicit observation windows for timing checks. Explain any timing thresholds.

If the scenario shape changes, run `pnpm schema` and review `schema.json` together with the parser. Keep the fixture catalog closed to arbitrary URLs, scripts and secrets.

## Verification and review

```sh
pnpm verify
```

This checks the committed schema without rewriting it, then runs Prettier, ESLint, TypeScript, the dashboard build, Vitest and the two-mode Playwright verifier. To apply formatting use `pnpm format` and review the diff. To run every spec including local downloads use `pnpm exec playwright test`. The [CI workflow](.github/workflows/ci.yml) runs Windows, Linux and macOS jobs on pull requests to main and supports manual dispatch. Include local results and any skipped checks in the pull request.

Before submitting, review the [pull request checklist](.github/pull_request_template.md). Include the observed results, tested platforms and remaining risks. Keep dependency updates intentional and include the lockfile for dependency changes. Exclude SQLite files, generated settings, browser profiles, raw exports and temporary recordings. Inspect screenshots and reports for local paths and private values.

Contributions are accepted under [Apache-2.0](LICENSE). Preserve applicable notices for third-party material.

## Release-sensitive changes

Run `pnpm setup:local`, `pnpm verify` and `pnpm exec playwright test`. The expected-failure verifier checks the actual assertion labels. Do not change a control to accept an unrelated crash. For a runner change, repeat the [verified matrix](docs/guides/compatibility.md) in isolated reviewed projects. For persistence changes use copies of schema 0 and 2 stores and exercise rollback, future versions and interruption.

Check first launch, keyboard focus, cancellation and restart. Review both palettes at 320, 390, 768, 1024, 1280, 1440 and 1920 px. Use `pnpm demo` for the local recording. Keep private paths out of captures. For distribution changes, run `pnpm pack:local` from the checkout and [install the archive](docs/guides/setup.md#quick-start-with-npm) in an empty folder. Desktop packaging is separate. Never include local databases, credentials or browser profiles in source archives. Check the [release notes](docs/releases/npm-stable.md) and [CI results](https://github.com/kage01010/Chaos-Lens/actions/workflows/ci.yml). Keep prior verification reports as historical records.
