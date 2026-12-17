# Chaos Lens playground

The screenshots and one-minute walkthrough on this page were recorded with 0.1.0. [Return to project testing](README.md).

**Reproduce a browser reliability bug, inspect its timeline, and turn the failure into a Playwright test.**

A document editor reports **Saved**. The text box is empty. A test that checks the success message passes. Chaos Lens puts the failed HTTP request, the offline interval and both assertions on the same clock.

[Watch the 60-second demo](docs/images/chaos-lens.webm) · [Try it yourself](docs/guides/demo.md) · [Read the v0.1.0 release notes](docs/releases/v0.1.0.md)

![Interrupted Save recorded locally. Both editors say Saved. Only the corrected editor retains the document.](docs/images/comparison.png)

Chaos Lens runs **five bundled synthetic apps** in headless Chromium on your machine. Each has a deliberately buggy implementation and a corrected one. You can change the workflow and disruptions with YAML. The playground accepts fixture targets only. Use [registered projects](docs/guides/projects.md) for your own application.

## Get started

Use **Node.js 24.x (24.14 or newer)** and **pnpm 10.34.10**. Extract the source archive or open a checkout. Run commands from the directory containing `pnpm-workspace.yaml`. If you need pnpm, install it once with `npm install --global pnpm@10.34.10`.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium --only-shell
pnpm build
pnpm start
```

Open [127.0.0.1:4173](http://127.0.0.1:4173) and choose **Playground → Interrupted Save**. Leave **Baseline** unchecked, choose **Buggy** and click **Run scenario**. The expected result is one failed check and one passing check. Run it again in **Corrected** mode, then select **Compare**.

| What to inspect              | Buggy                        | Corrected                 |
| ---------------------------- | ---------------------------- | ------------------------- |
| First save during the outage | Request fails                | Request fails             |
| After reconnect              | No successful retry observed | A retry receives HTTP 200 |
| Status at the check          | `Saved`                      | `Saved`                   |
| Document at the check        | Empty string                 | `My important document`   |

These observations come from the [recorded walkthrough](docs/guides/demo.md). The mock service acknowledges requests. It makes no durability guarantee. To see the same workflow without an outage, enable **Baseline**.

The first install needs the packages and browser binary. After setup, the fixtures, fonts, history and reports work locally. No account, container, database server or API key is required. On Linux, missing browser libraries may require `pnpm exec playwright install --with-deps chromium --only-shell`. [Setup and storage](docs/guides/setup.md) · [Troubleshooting](docs/guides/troubleshooting.md)

## Reproduce from the terminal

The CLI works without starting the dashboard. Run these separately. The first command returns **1** because it detects the intended defect. The second should return **0**. Exit **2** signals a setup, usage or execution problem.

```sh
pnpm chaos-lens run interrupted-save --mode buggy --pair --seed 42
pnpm chaos-lens run interrupted-save --mode corrected --seed 42
pnpm chaos-lens history
```

`--pair` runs a baseline followed by a disruption in the **same** implementation. Use the UUID of the disrupted failure for `replay`, `report`, `export` or `minimize`. [CLI guide with copyable Bash and PowerShell examples](docs/guides/cli.md)

Try the [bundled regression](regressions/interrupted-save.spec.ts) immediately. It defaults to corrected mode and creates a fresh fixture on each run.

```sh
pnpm exec playwright test interrupted-save.spec.ts
```

| Task                                | Command                                                            |
| ----------------------------------- | ------------------------------------------------------------------ |
| Discover experiments                | `pnpm chaos-lens scenarios list`                                   |
| Run a YAML file with bounded checks | `pnpm chaos-lens run examples/retry-window.yaml --mode corrected`  |
| Repeat a search race                | `pnpm chaos-lens run stale-search-results --mode buggy --repeat 3` |
| Run all ten corrected presets       | `pnpm chaos-lens run --all --mode corrected`                       |
| See all commands                    | `pnpm chaos-lens --help`                                           |

## Read the evidence

![Chaos timeline showing a disconnected save inside an offline interval and a later editor mismatch](docs/images/timeline.png)

- **Inspect a run.** Select the failed request, jump to a mismatch, or search the log. Drag the ruler and zoom to separate close events. Both panes in a comparison share a playhead. [Timeline controls](docs/guides/timeline.md)
- **Change the failure.** Schedule offline periods, bandwidth limits, CPU slowdown, freezes, reloads, response reordering and other conditions. Start with [Interrupted Save](examples/interrupted-save.yaml), [Interrupted Upload](examples/interrupted-upload.yaml) or [Stale Search Results](examples/stale-search-results.yaml). [All ten presets](docs/scenarios/README.md) · [YAML reference](docs/guides/scenarios.md) · [Editor schema](schema.json)
- **Keep a reproduction.** Replay a stored configuration, reduce a failing workflow against two controls, or export a self-contained HTML report, Markdown, JSON or a Playwright test. Exported tests use the engine in this checkout. [Recorded experiments and limitations](research/README.md)

[Overview](docs/images/overview.png) · [Scenario editor](docs/images/scenarios.png) · [Phone layout](docs/images/phone.png)

## How it works

```mermaid
flowchart LR
  UI[React dashboard] --> API[Local Fastify API]
  CLI[CLI] --> E[Experiment engine]
  API --> E
  Y[YAML and Zod] --> E
  E --> P[Playwright and Chromium]
  P --> F[Local fixture and mock service]
  P --> T[Events and assertions]
  T --> E
  E --> DB[(SQLite)]
  DB --> R[Reports and Playwright exports]
```

Each experiment starts a fresh browser and loopback service. The engine orders observations using monotonic time and sequence numbers. A seed repeats the service jitter sequence. Browser timing, machine load and network emulation can change the observed timings. A passing fixture demonstrates one workflow on one host. [Architecture](ARCHITECTURE.md) · [Engineering decisions](DECISIONS.md)

**Use synthetic data only.** Stored runs can include typed text and screenshots. Deleting history leaves exported files intact. Keep the service on loopback. [Data handling and private reporting](SECURITY.md)

## Contribute

After installation, run `pnpm verify` at the root for a read-only schema check and all the steps below. The browser tests require the production build.

```sh
pnpm build
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm verify:regressions
```

The last command checks the exact expected failures in buggy mode and a clean pass in corrected mode for every bundled export. See [Contributing](CONTRIBUTING.md), the [release audit](AUDIT.md), [roadmap](ROADMAP.md) and [changelog](CHANGELOG.md).

Original project code is licensed under [Apache-2.0](LICENSE).
