# Architecture

The playground uses a fixture-specific workflow. Registered suites use Playwright Test to execute developer-owned actions and assertions. Both share browser controls and timeline data.

## Registered project execution

```mermaid
flowchart LR
  UI[Projects and wizard] --> API[Loopback Fastify]
  API --> M[Project service]
  CLI[CLI] --> M
  M --> DB[(SQLite)]
  API --> E[Project orchestrator]
  CLI --> E
  E --> M
  E --> B[Version-matched browser server]
  E --> W[Temporary Playwright config and wrapper]
  W --> S[Reviewed spec in project runner]
  S --> P[Instrumented page]
  P --> B
  B --> A[Approved application origin]
  S --> R[Sanitized reporter]
  P --> R
  R --> E
  E --> DB
  DB --> H[History, comparison and reports]
```

[Project schemas](packages/shared/projects.ts) separate the public registration input, normalized record, execution request and terminal result. [The shared service](packages/engine/projects.ts) resolves local paths, validates the exact origin, selects an approved spec and checks dependency compatibility. Registration and diagnosis never import the suite. The staging diagnostic skips the network probe. The [project store](packages/storage/projects.ts) migrates in a transaction, uses a unique active index and checks revisions on writes. Playground rows and screenshots stay in the original table.

[The orchestrator](packages/engine/registered.ts) owns the browser server, per-run deadline and cancellation. One dashboard batch can run at a time across both environments. Separate CLI processes are independent. Project pairs run sequentially with fresh browsers. [The runner](packages/engine/adapter/runner.ts) starts the selected local Playwright CLI with static wrapper text and data parameters. Each test gets [page hooks](packages/engine/adapter/hooks.ts) and uses the same [browser controls](packages/browser/controls.ts) as the playground. A temporary outage begins after the first load and schedules restoration. The parent terminates the runner process tree on cancellation, awaits shutdown, removes temporary output and closes the browser. Application cleanup belongs to the spec.

[The reporter](packages/engine/adapter/reporter.ts) and hooks append sanitized records to a private per-run event file. The parent reads complete lines, sorts timestamps and breaks ties by delivery order. Child events use wall-clock offsets bounded by the parent's monotonic duration. Host clock changes or transport delays can affect ordering. Page load and online are observations. Application recovery requires developer-authored expectations. The [comparison](packages/shared/project-comparison.ts) checks registration, suite, fingerprint, runtime and timeout before aligning checks. [Reports](packages/reporter/projects.ts) use stored snapshots and omit registration paths and origin. [Outcome table](docs/guides/project-results.md) · [Security boundaries](SECURITY.md)

## Playground execution

The CLI, local dashboard and generated Playwright tests all call [`experiment()`](packages/engine/index.ts). Each invocation owns one synthetic HTTP service, a Chromium process and a private context. The dashboard's interactive preview is a separate service. Manually editing it cannot change the next experiment.

## Follow one save

Start with [the Interrupted Save YAML](examples/interrupted-save.yaml). The dashed arrows below represent observations crossing back into the runner. The engine can also return a result without opening a store, as it does in generated tests.

```mermaid
sequenceDiagram
  participant C as CLI or dashboard API
  participant E as Engine
  participant B as Chromium
  participant F as Fixture service
  participant S as SQLite
  C->>E: Validated scenario, mode and options
  E->>F: Start on an ephemeral loopback port
  E->>B: Launch, attach observers and open editor
  B->>F: Load page and script
  E->>B: Enter draft and apply offline rule
  E->>B: Click Save
  B-->>E: Request fails inside the browser
  E->>B: Restore transport and signal online
  opt Corrected editor with pending work
    B->>F: Retry save
    F-->>B: HTTP 200
  end
  E->>B: Inspect text and status
  B-->>E: Observations and optional screenshot
  E->>B: Close browser
  E->>F: Stop delays and close listener
  opt Store supplied
    E->>S: Insert terminal snapshot
  end
  E-->>C: Run and checks
```

The offline request may never reach the service. The [buggy editor](apps/playground/fixture.ts) clears the text in its rejection handler. The corrected editor keeps the draft in tab storage and retries. A successful POST says the local service acknowledged the operation. Only the text check establishes what was visible in the editor. [See the recording](docs/guides/demo.md).

## Ownership and extension points

| Component                                                                             | Owns                                                                     | What to verify                                                                                                                           |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [Scenarios](packages/scenarios/index.ts)                                              | Strict YAML parsing, preset IDs, targets and triggers                    | Invalid input fails before browser launch. [JSON Schema](schema.json) covers structural constraints, while Zod checks cross-field rules. |
| [CLI](packages/cli/main.ts) and [API](apps/server/index.ts)                           | Config defaults, cancellation, retention and user-facing output          | Both adapters apply the same run options. The API permits one active dashboard batch.                                                    |
| [Engine](packages/engine/index.ts)                                                    | Validated snapshot, deadline, browser lifecycle and terminal state       | Every exit awaits cleanup. A storage error propagates to the caller.                                                                     |
| [Workflow](packages/browser/index.ts) and [controls](packages/browser/controls.ts)    | Playwright actions, request lifecycle, CDP probes and serialized changes | A trigger applies once. Expiring a condition recomputes the remaining effective state.                                                   |
| [Playground](apps/playground/index.ts)                                                | Synthetic service, jitter and fixture script                             | Server delay is chosen on request arrival. The fixture never receives a user-supplied destination.                                       |
| [Recorder](packages/recorder/index.ts) and [assertions](packages/assertions/index.ts) | Ordered observations and independent check windows                       | A missing observation is distinguishable from a measured mismatch.                                                                       |
| [Contracts](packages/shared/model.ts) and [metrics](packages/shared/metrics.ts)       | Run schema, outcomes, recovery and comparison                            | Browser-safe metrics use stored evidence and have no dependency on the server runtime.                                                   |
| [Storage](packages/storage/index.ts) and [reporter](packages/reporter/index.ts)       | Terminal validation, SQLite history, reports and test generation         | A generated spec runs from this checkout without a live control server or database.                                                      |
| [Dashboard](apps/dashboard/src/main.tsx)                                              | Session state, controls and trace inspection                             | Filtering and zoom change the presentation while preserving recorded values.                                                             |
| [Reducer](packages/engine/minimize.ts)                                                | Candidate search and [duration changes](packages/engine/timing.ts)       | Keep the same failing assertion indices and passing baseline and corrected controls.                                                     |

## Playground run states and errors

Configuration errors before the engine accepts a scenario produce no run. After acceptance the normal sequence is `CREATED → PREPARING → RUNNING → COMPLETED`. Preparation or execution can end in `FAILED`. An external abort can end in `CANCELLED`. The displayed [outcome](packages/shared/metrics.ts) is derived separately.

| Terminal state | Evidence                                                     | Outcome   | CLI exit |
| -------------- | ------------------------------------------------------------ | --------- | -------- |
| `COMPLETED`    | Every check matched                                          | PASS      | 0        |
| `COMPLETED`    | One or more recorded mismatches                              | FAIL      | 1        |
| `FAILED`       | Browser, capability, timeout, configuration or cleanup error | ERROR     | 2        |
| `CANCELLED`    | Execution interrupted                                        | CANCELLED | 130      |

The run UUID identifies a snapshot of the validated scenario, mode, baseline flag, environment, timings, trace and checks. A baseline retains the original scenario and runs with the conditions disabled. Replay creates a new UUID, restoring the original seed, timeout, initial dimensions and baseline flag. Browser version and screenshot preferences come from the current installation.

## Playground clocks and concurrency

- **Trace time** starts at experiment creation. Each event gets `seq` and a monotonic `ms` offset. The recorder opens API events at request start and fills in their duration and result at completion. A request open at page close is marked incomplete. Completion time is the offset plus duration. Sequence numbers break ties in start order.
- **Condition time** starts after opening the page and probing the requested capabilities. `at` is relative to that point. `before` waits for the change before performing the first matching action. The workflow rejects a scheduled start that has not fired by the end of its steps.
- **Observation time** starts after workflow actions. Checks begin together. Immediate checks read once. A check with `within` keeps its first matching value or the last timely nonmatch. No timely sample produces an operational timeout. Conditions may expire during observation.
- **Run deadline** includes setup, execution, checks and capture. Cleanup is awaited even after the deadline, so recorded duration can exceed the configured timeout.

A single promise queue serializes condition mutations. Browser interactions and HTTP traffic can proceed concurrently with timers. Overlap is resolved from the active set. For example, expiring one outage leaves the browser offline if another is active. Transport rules change before the renderer receives the online event. See [condition composition](docs/guides/scenarios.md#scheduling).

A browser fault, deadline or caller cancellation interrupts waits. The runner clears timers, closes the browser, cancels synthetic delays and closes the fixture listener before saving. Setup hooks receive an abort signal and own any resources they open. [Engine regression tests](tests/engine-integrity.test.ts)

## Interpreting a trace

Console and network callbacks arrive through different channels. Timestamp proximity alone cannot prove causation. The [recovery metric](research/recovery.md) looks only at the first reconnection episode and requires a matching HTTP success and fixture completion. An unobserved interval has no numeric value.

[Timeline.tsx](apps/dashboard/src/Timeline.tsx) manages playback, zoom, filters and selection. [TraceLanes.tsx](apps/dashboard/src/TraceLanes.tsx) positions events by recorded time. [Layout functions](apps/dashboard/src/traceLayout.ts) group nearby points and allocate rows for overlapping spans. Comparison uses the longer run's time scale and matching row heights. Each original event remains accessible in the log.

## Persistence and process boundaries

The dashboard polls `GET /api/runs` for summaries, progress and the active batch ID. Cancellation requires that batch ID. The [client session](apps/dashboard/src/session.ts) discards stale snapshots. A separate CLI process can use the same local store. SQLite uses WAL and a busy timeout. Each history read validates all stored result bodies, omits PNG data and lists unreadable IDs separately. Large histories increase polling cost. Use bounded retention.

Playground snapshots include synthetic field values. The final PNG occupies a separate column. Automatic retention runs after a result or retention change. It leaves report files, exported tests and reduction traces on disk. The dashboard binds to loopback for a single trusted user. [Security and data handling](SECURITY.md) · [Design decisions](docs/engineering/DECISIONS.md) · [Contribution guide](CONTRIBUTING.md)

## 0.3.0 boundaries

```mermaid
flowchart LR
  Desktop[Electron main] -->|IPC start and stop| Service[Node-compatible service]
  Desktop -->|isolated window| UI[Built React dashboard]
  UI -->|loopback only| Service
  Service --> Adapter[Project adapter]
  CLI[CLI and CI] --> Adapter
  Adapter --> Parent[Matching browser server]
  Adapter --> Spec[Reviewed runner and instrumented page]
  Spec --> Parent
  Adapter --> DB[(SQLite schema 4)]
  DB --> Projections[History and Trends]
  DB --> Evidence[Traces and offline reports]
```

[Desktop main](desktop/main.cjs) opens one sandboxed window. A separate [service](desktop/service.mjs) runs the packaged Node modules with the user-data directory as its working directory. The port is allocated by the OS. Shutdown interrupts pending setup, active work and owned servers. The page receives a narrow folder-picker interface. The main process restricts navigation and handles native downloads. The CLI can run independently of Electron.

The [inspection pass](packages/engine/inspect.ts) reads metadata and paths. A trusted execution imports the selected code later. For supported older runners a child process loads that project's matching browser server. WebKit and experimental Firefox use browser context APIs for the supported subset. See the [compatibility contract](docs/guides/compatibility.md).

The [profile store](packages/storage/profiles.ts) accepts versioned, strictly bounded data. A reviewed snapshot travels with the request. Archive and edit conflicts are checked before mutation. Terminal records omit free-form descriptions. The [history projection](packages/storage/projects.ts) is created transactionally with the full result. Updating a body invalidates its projection. Malformed records are preserved and flagged. [Trends](packages/shared/trends.ts) groups compact records in memory. It loads all summaries and bounds the initial rendered rows. Large histories still have linear read and transfer costs.

The [CI command](packages/cli/ci.ts) creates a temporary workspace, reuses the runner and outputs a deliberately narrow summary. The browser report renderer escapes values, embeds styles and avoids a running service requirement.
