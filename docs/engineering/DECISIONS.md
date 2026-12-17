# Engineering decisions

## 1. Private workspaces and native TypeScript

The repository is distributed as one checkout. Relative TypeScript imports keep engine code directly executable. pnpm 10.34.10 is pinned after the pnpm 12 Windows binary could not open its store lock in the original sandbox. TypeScript 6.0.3 satisfies typescript-eslint's peer range. Node 24 strips type syntax in the CLI. The standalone browser fixture uses [stripTypeScriptTypes](https://nodejs.org/api/module.html#modulestriptypescripttypescode-options) before serving its module. Keep fixture code erasable and dependency-free.

## 2. Browser controls and local service faults

Playwright owns the browser context. [CDP sessions](https://playwright.dev/docs/api/class-cdpsession) handle [network rules](https://chromedevtools.github.io/devtools-protocol/tot/Network/#method-emulateNetworkConditionsByRule) and [renderer network state](https://chromedevtools.github.io/devtools-protocol/tot/Network/#method-overrideNetworkState), [CPU scaling](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setCPUThrottlingRate) and [lifecycle freezing](https://chromedevtools.github.io/devtools-protocol/tot/Page/#method-setWebLifecycleState). A probe checks only capabilities needed by the current run. The transport rule must be active before the renderer can announce reconnection and cause the fixture to retry. Chromium support can change. A real local Fastify route controls delays and synthetic errors so browser request events remain observable. No OS interfaces or third-party services are modified.

## 3. One source of scenario truth

Zod owns runtime types. Its [input JSON Schema](https://zod.dev/json-schema) is generated for editors. Target compatibility, matching triggers and permitted input types also need semantic checks. The seed initializes a small deterministic stream for mock jitter. Host timing remains a measured variable.

## 4. Failure and persistence semantics

Store terminal records through [node:sqlite](https://nodejs.org/api/sqlite.html) to avoid a separate database server or native extension toolchain. A completed mismatch is an application observation. Missing prerequisites, timeouts, protocol failures and corrupted rows must never be counted as evidence against the fixture. The synchronous adapter and history scan suit a local lab with bounded retention. Large concurrent installations are out of scope.

## 5. Shared scheduling in exported tests

Generated tests embed human-readable interactions, the seed, viewport, conditions and expected values. They call the same engine to avoid a second fault scheduler drifting from the CLI. The resulting spec needs the repository. Independent reproduction in another codebase would require a compatible fixture and scheduler.

## 6. Evidence before reduction

Delete redundant actions and conditions first. Spend any remaining trials shortening waits and active condition durations. Accept only the original set of failed assertion indices with passing normal and corrected controls. Keep seed, trigger offsets and expectations fixed. The CLI records a separate JSON file for the initial confirmation and each accepted change. The files contain all three traces without screenshots. Rejected probes are transient. A budget of 1–24 candidate trials bounds work. Timing variation and subset order can change the result.

## 7. Bounded observations

Keep immediate checks as the default. A positive within value enables polling after the workflow. All checks begin together so a slower check cannot silently extend another check's deadline. A window with only nonmatching samples produces a mismatch. If no read completes in time there is no evidence to compare, so the runner records an operational timeout. Exhausting the experiment budget is an operational timeout. The same scenario data travels through the schema, CLI, dashboard, store and generator.

## 8. Evidence and cancellation boundaries

Navigation succeeds only after the fixture returns a successful response and its script finishes initialization. Failed progress observers are disabled with a warning. Setup hooks receive the experiment signal and should release any resources they create. The engine can stop waiting for a hook and close its own resources. It cannot stop independent work in an uncooperative hook.

A post-reconnect completion also requires a matching HTTP 2xx request in the same reconnect episode. A status string alone is insufficient evidence because the buggy implementation can display Saved on an error. Successful acknowledgement describes an observed response. It does not guarantee durable storage or content integrity.

## 9. Local history retention

Run retention after saving a terminal result or explicitly saving dashboard settings. Reading history, reporting, getting help and syntax errors leave old evidence available for inspection. Store validation is shared by reads and writes. A corrupted result must be excluded from counts and still be identifiable for repair.

## 10. Timeline density and comparison

Use measured spans and timestamps for position. Group points only at the current display scale and keep all entries available by stepping and in the log. Separate colliding long spans vertically. Both comparison panes share a time scale and aligned rows, including tracks active on only one side. Hide unused tracks by default and retain an explicit all-tracks option. The playback history, charts and screenshots use real local recordings.

## 11. Release verification

Use the root package version in the CLI and dashboard. Keep install and verification local to the source workspace. The schema check compares bytes without modifying the checkout. The catalog verifier filters exact spec filenames because Playwright treats CLI arguments as regular expressions. A contributor's similarly named export should never enter the two-mode catalog job. Individual downloads remain runnable with Playwright. UUID-named downloads are ignored by Git to keep their synthetic inputs out of routine commits.

The one-minute demonstration uses fresh workspace storage. Captions and a pointer highlight annotate recorded interactions. The final command panel displays the Playwright process output from the downloaded spec. The release source includes the video and selected screenshots. It excludes local databases, machine settings, build outputs and dependency caches.

## 12. Registered test boundary

Preserve the playground record contract. A project has an explicit origin and a reviewed list of spec files. The runner may load developer code only for an explicitly trusted registration. No test imports during listing or configuration diagnosis. Prefer a narrow native Playwright Test integration over a second language for describing app-specific workflows. Never serialize external assertion values, console output, request URLs, screenshots or test logs into project results.

## 13. One adapter for two deployment environments

The same runner handles local and authorized staging. Registration restricts the origin, and staging requires a second grant on each invocation. Doctor performs no staging requests. The project owns its app process and cleanup. Use the reviewed project's own Playwright CLI at the pinned version to avoid loading duplicate test runtimes. Keep launch inputs as data, the wrapper constant and each job's files temporary.

## 14. Comparison and uncertainty

Keep project rows separate from existing fixture rows, with a registration revision and a hash of the config and spec. Never infer business recovery from browser connectivity. A failed baseline makes the comparison inconclusive. The result keeps actual assertion observations, including unmatched branches. Store a source location and test ordinal instead of free-form titles or assertion inputs. Registration changes invalidate comparison eligibility across revisions.

## 15. Shutdown ordering

The fixture service must outlive browser observation. Cancellation of a delayed response previously resumed its success path. Stop interrupted replies explicitly and close the browser before the listener so shutdown cannot add an artificial request failure. See the [audit](../audits/AUDIT.md).

## 0.3.0 · one product and one execution model

- Use one React build in the browser and desktop. Electron reuses Node, SQLite and Playwright. [Tauri sidecars](https://v2.tauri.app/develop/sidecar/) would still require providing the runner plus another build toolchain. Electron increases size and maintenance cost. Apply [Electron isolation guidance](https://www.electronjs.org/docs/latest/tutorial/security) and keep project code outside the renderer.
- Keep the monorepo private. A compiled ESM staging folder contains the executable CLI, sample, dashboard, notices, guides and pinned direct dependencies. Electron uses a separate locked production tree. The Playwright test browser is a user-cache prerequisite.
- Limit runner admission to exact tested releases. [BrowserType.connect](https://playwright.dev/docs/api/class-browsertype#browser-type-connect) requires matching versions. Older Chromium launches run in a short-lived child. Doctor defers foreign code loading.
- Use one declarative condition per disrupted test. Treat restoration and recovery as separate evidence. Keep unsupported engine operations explicit.
- Use SQLite version 4 summary projections to reduce trace parsing. Trade a measured one-time backfill cost for faster routine history reads. Preserve unreadable evidence. Avoid percentiles with too few observations.
- Use a manual, pinned, read-only Actions example and small summary artifacts. Test policy decisions separately from comparison evidence. Installation does not enable CI or publishing.
