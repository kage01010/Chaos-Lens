# Chaos Lens architecture

Chaos Lens runs experiments on one machine. A Node.js process owns the browser lifecycle, collects observations, and writes terminal results to SQLite. The React dashboard talks to that process over loopback. The CLI calls the same engine functions directly.

There are two execution paths. **Registered projects** run a reviewed Playwright spec against an application you control. **Playground scenarios** run a constrained YAML workflow against a built-in fixture. The distinction determines who owns the application, which code can execute, and what the results can contain.

[Registered projects](#registered-projects) · [Comparison rules](#comparison-rules) · [Playground](#playground) · [Storage and reports](#storage-and-reports) · [Changing the system](#changing-the-system)

## System map

```mermaid
flowchart TD
    UI["React dashboard"] -->|Loopback HTTP| API["Fastify API"]
    CLI["Local CLI"] --> Project["Project runner"]
    CI["CI command"] --> Project
    API --> Project
    API --> Fixture["Playground engine"]
    CLI --> Fixture
    Project --> Suite["Playwright Test child"]
    Suite --> App["Browser and approved app"]
    Fixture --> Local["Chromium and local fixture"]
    Project --> DB[("SQLite")]
    Fixture --> DB
    DB --> Views["History, trends and reports"]
    Project -->|CI results| Summary["JSON and Markdown summaries"]
```

The arrows show logical dependencies. The CLI and dashboard can open the same local database. CI uses a temporary store. Generated playground tests can run without a database or dashboard.

| Entry point                                                              | What it owns                                                                                                                        |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| [Dashboard](apps/dashboard/src/main.tsx) and [API](apps/server/index.ts) | Project selection, experiment review, progress, cancellation, and history. One active batch per dashboard server across both paths. |
| [CLI](packages/cli/main.ts)                                              | Local settings, registration, execution, exit status, and exports. Separate processes have independent run lifecycles.              |
| [CI](packages/cli/ci.ts)                                                 | A temporary local registration, one comparison, and summary artifacts. `--sample` also owns the Field Notes server.                 |

The dashboard binds to `127.0.0.1`. It checks the host, checks the origin when supplied, and requires `X-Chaos-Lens: local` on non-GET requests. These checks do not authenticate local processes. Keep the service private to one trusted user. [Security policy](SECURITY.md)

## Registered projects

### From inspection to execution

1. **Inspect.** [Inspection](packages/engine/inspect.ts) reads package metadata, the installed runner version, and candidate paths. It does not import the test. The dashboard accepts roots under its working directory, the bundled sample, and exact non-archived roots already registered through the CLI.
2. **Register.** The [project service](packages/engine/projects.ts) resolves the real directory and checks that the config and named specs stay [inside it](packages/engine/paths.ts). Local origins must be loopback. Staging requires authorization at registration and again at execution. Diagnostics defer staging requests until an authorized run.
3. **Plan.** [`executeProject`](packages/engine/registered.ts) resolves the suite and profile, checks the registration revision before each run, and assigns a shared batch ID. In compare mode it starts the baseline first. Each mode gets a fresh browser, its own run ID, and a separate deadline (45 seconds by default).
4. **Execute.** The engine resolves the project's installed Playwright Test CLI and probes the approved root. It expects HTTP 2xx within 3.5 seconds and follows no redirects. A failed probe ends the run before browser launch. The suite owner is responsible for starting the app and isolating server state between runs.

```mermaid
sequenceDiagram
    participant E as Project runner
    participant B as Browser server
    participant T as Playwright Test
    participant L as Event file
    participant S as SQLite
    loop Each requested mode
        E->>E: Recheck revision, files, runner and origin
        E->>B: Launch a matching browser server
        E->>T: Start local CLI with temporary config
        T->>B: Connect and instrument the page
        T->>B: Run the selected spec
        T->>L: Append hook and reporter events
        E->>L: Read complete lines during execution
        T-->>E: Exit status
        E->>L: Read remaining events
        E->>E: Remove temporary output
        E->>B: Close browser
        E->>S: Save terminal result and summary
    end
```

The sequence shows a successful run. A run in state `FAILED` or `CANCELLED` stops the batch. A completed baseline can contain failed assertions or inconclusive evidence, so the second run can still execute. Each result is saved separately. A stopped pair can leave one valid record.

### Process and trust boundaries

The [runner adapter](packages/engine/adapter/runner.ts) writes a fixed wrapper and temporary configuration. It passes job settings as data and starts the project's CLI with Node. The wrapper imports the reviewed spec after installing page hooks. The config sets one worker, zero retries, the approved base URL, a managed viewport, and blocked service workers. It disables Playwright screenshots, trace, and video. Configurations with `projects`, `webServer`, or global setup and teardown are outside the [supported contract](docs/guides/compatibility.md).

**Trust follows the directory.** Configs, fixtures, and tests run with the caller’s permissions and inherited environment. The adapter limits the instrumented page to one origin and rejects detected extra pages and WebSockets. Browser controls cannot isolate Node code or reset a backend. Review changes and use synthetic data. [Staging rules](docs/guides/staging.md)

Playwright Test 1.66.0 uses the Chaos Lens browser server. [Versions 1.64.1 and 1.65.2](packages/shared/compatibility.ts) use a [helper process](packages/engine/adapter/legacy.ts) to launch matching Chromium. WebKit and experimental Firefox require 1.66.0 and support offline and viewport profiles. Chromium also supports network throttling and CPU slowdown through the Chrome DevTools Protocol (CDP).

### What the timeline measures

- [Page hooks](packages/engine/adapter/hooks.ts) apply the offline profile after the first approved load. A timer restores connectivity after the configured interval (1.5 seconds by default). Other profiles activate before the test navigates. Teardown restores any outstanding condition.
- [Browser controls](packages/browser/controls.ts) change Chromium transport rules before updating the network state visible to JavaScript. An `online` handler can immediately retry a queued write. Reversing the order could send that retry into the old outage.
- The [reporter](packages/engine/adapter/reporter.ts) records selected actions, test ordinals, assertion keys, and outcomes. Hooks optionally capture metadata for the first 300 requests per test. A 204 response is recorded on headers because teardown can precede `requestfinished`.
- Both producers append [JSON lines](packages/engine/adapter/events.ts). The parent polls complete lines, drains the file after the child exits, and bounds wall-clock offsets by the run’s monotonic duration. Delivery order breaks equal timestamps. Adjacent events alone cannot establish cause.

Cancellation signals the child process tree and waits for shutdown. The runner removes its temporary directory, and the engine closes the browser before saving. Cleanup can extend elapsed time beyond the deadline. Hard crashes can leave files behind. Test-created resources remain the suite’s responsibility.

### Follow one save

The [Field Notes spec](samples/field-notes/tests/save.spec.ts) illustrates three different kinds of evidence.

| Observation                                               | What it establishes                                                                                                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Condition restored**                                    | The adapter removed the control. This can happen during teardown.                                                                                             |
| **Online**                                                | The page observed the browser’s connectivity event.                                                                                                           |
| Expected body sent to `POST /notes` and HTTP 204 received | The sample acknowledged the intended write. Its [server](samples/field-notes/server.mjs) discards the body. A reload can restore fields from session storage. |

For a single-test run with request details, [`observedRecovery`](packages/shared/projects.ts) measures from the first **Online** event to the earliest completion of a successful POST, PUT, or PATCH that started at or after that event. It leaves the metric absent without qualifying evidence. An unrelated write can qualify. Put the business requirement in the spec. [Missing-write regression](docs/guides/missing-write.md)

## Comparison rules

**Lifecycle and outcome answer different questions.** `COMPLETED` means the runner reached a result. It can describe a passing test, a baseline mismatch, a disrupted mismatch, or an inconclusive observation. Browser, configuration, availability, timeout, and unsupported-feature errors produce `FAILED`. Cancellation has its own state.

The [comparator](packages/shared/project-comparison.ts) requires opposite modes and equal project ID, registration revision, environment, suite, fingerprint, timeout, browser version, Playwright version, and platform. The fingerprint covers the config and selected spec bytes. Imported helpers, application revisions, and backend state can change independently.

| Compatible baseline                           | Disrupted outcome  | Pair verdict       |
| --------------------------------------------- | ------------------ | ------------------ |
| `PASSED`                                      | `PASSED`           | `PASSED`           |
| `PASSED`                                      | `ASSERTION_FAILED` | `ASSERTION_FAILED` |
| Any other combination, or incompatible inputs | Any                | `INCONCLUSIVE`     |

Assertions align by test ordinal, line and column (or assertion ordinal), and occurrence. An unmatched check stays absent on that side. Field Notes runs two extra assertions while offline, so five baseline checks and seven disrupted checks can form a passing pair.

[CI](packages/cli/ci.ts) handles infrastructure errors and cancellation separately, then maps the evidence to a status and exit policy. With `strict`, a failed baseline yields exit 3. An ordinary `run --project` uses a different [exit mapping](packages/shared/project-comparison.ts) and returns 1 for an otherwise valid pair with a baseline assertion failure. [Policy matrix](docs/guides/ci.md) · [Project outcomes](docs/guides/project-results.md)

## Playground

The [scenario parser](packages/scenarios/index.ts) accepts up to 64 KiB of YAML. Zod checks fixture targets and trigger combinations beyond the structural [JSON Schema](schema.json). Invalid input fails before a run is created.

[`experiment()`](packages/engine/index.ts) accepts a validated scenario, a `buggy` or `corrected` implementation, and optional run settings. Each invocation starts a fresh [fixture service](apps/playground/index.ts) on a loopback port and launches Chromium. The dashboard preview has a separate listener and state. A baseline keeps the scenario snapshot and disables its conditions for execution.

In [Interrupted Save](examples/interrupted-save.yaml), the engine types a draft, applies a 500 ms outage just before the save click, waits one second, and checks both text and status. The [buggy editor](apps/playground/fixture.ts) can display **Saved** with an empty draft. The corrected editor preserves the text and retries. This fixture uses `/api/save`, distinct from the Field Notes endpoint.

### Scheduling and observation

| Clock                                      | Starting point                                                              | Consequence                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [Trace](packages/recorder/index.ts)        | Experiment creation                                                         | Monotonic offsets include preparation. A request’s completion is its start plus duration.                                                    |
| [Conditions](packages/browser/index.ts)    | After navigation, capability checks, and frame settling for click workflows | `at` is relative to this point. `before` waits for activation before the first matching action. A pending start at workflow end is an error. |
| [Assertions](packages/assertions/index.ts) | End of workflow actions                                                     | Checks start together. A timed check keeps its first match or last timely mismatch. No timely sample is a timeout.                           |

A promise queue serializes condition changes while actions and requests continue. The active set determines effective limits. Overlapping outages keep the page offline until the last one expires. Latency uses the maximum, throughput the tightest cap, and viewport the most recently activated remaining size. The experiment deadline includes setup, workflow execution, checks, and optional screenshot capture. The engine closes the browser before the service so listener shutdown cannot introduce a spurious request failure.

A playground run normally moves from `CREATED` through `PREPARING` and `RUNNING` to `COMPLETED`. A completed run yields `PASS` (exit 0) or `FAIL` (exit 1) from its checks. An operational failure yields `ERROR` (exit 2) and cancellation yields `CANCELLED` (exit 130).

The [playground recovery metric](packages/shared/metrics.ts) looks within the first reconnect episode for a matching successful fixture request and completion signal. It uses a different definition from registered-project recovery.

### Reproducing a failure

- **Replay** creates a new run with the stored scenario, seed, viewport, and baseline flag. A seed repeats fixture jitter. Browser scheduling and host load can still change timing.
- **Reduce** uses [candidate removal](packages/engine/minimize.ts) and [duration shrinking](packages/engine/timing.ts). It keeps the same failing check positions in the disrupted buggy run and requires passing buggy-baseline and corrected-disrupted controls.
- **Export** generates a [Playwright spec](packages/reporter/index.ts) for a completed scenario. It calls the engine directly, defaults to corrected mode, and needs no running dashboard.

## Storage and reports

[Settings](packages/engine/settings.ts) default to `.chaos-lens/runs.sqlite` under the working directory. [Storage](packages/storage/index.ts) uses `node:sqlite` in WAL mode. [Migrations](packages/storage/projects.ts) run in a transaction and reject schema versions newer than 4.

| Table          | Contents and boundaries                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `projects`     | Trusted local paths, origin, suite aliases, and revision. A unique partial index permits at most one active registration.                                    |
| `profiles`     | [Validated profile definitions](packages/storage/profiles.ts) and archive flags. Runs retain the selected settings without the free-form description.        |
| `project_runs` | Terminal result, trace, and compact summary. Updating the body invalidates the summary. History validates the body and checks any stored summary against it. |
| `runs`         | Playground scenario, inputs, checks, events, and optional PNG. Use synthetic values.                                                                         |

[Trends](packages/shared/trends.ts) groups summaries in memory. History still reads full records and reports unreadable IDs. Large histories increase read cost. Automatic retention defaults to 30 days and is configured separately for playground and project runs. Exported files and backups have their own lifetime.

[Project reports](packages/reporter/projects.ts) omit paths, origins, raw logs, and assertion values. They retain public labels, IDs, timings, fingerprints, and source positions. `--summary-only` suppresses request events on project runs. [Playground reports](packages/reporter/index.ts) can include user-entered values. CI disables request detail, writes `results.json` and `summary.md`, and removes its temporary store. Keep the unencrypted database private and review exports before sharing.

## Changing the system

| Change                              | Start here                                                                                                                                                                       | Check the behavior                                                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Add a profile or browser capability | [Profiles](packages/shared/profiles.ts), [custom values](packages/shared/custom.ts), [capabilities](packages/shared/compatibility.ts), [hooks](packages/engine/adapter/hooks.ts) | [Registered runs](tests/registered.test.ts) and [browser verification](scripts/verify-browser.ts)                            |
| Add a playground condition          | [Scenario schema](packages/scenarios/index.ts), [scheduler](packages/browser/index.ts), [controls](packages/browser/controls.ts)                                                 | Regenerate `schema.json` with `pnpm schema` and run [condition tests](tests/conditions.test.ts)                              |
| Change evidence or outcomes         | [Reporter](packages/engine/adapter/reporter.ts), [comparison](packages/shared/project-comparison.ts), [storage validation](packages/storage/projects.ts)                         | [Acknowledgement](tests/acknowledgement.test.ts), [persistence](tests/persistence.test.ts), [reports](tests/reports.test.ts) |
| Change the distribution             | [Dashboard build](apps/dashboard/vite.config.ts), [package assembly](scripts/package.mjs)                                                                                        | [Packaging tests](scripts/package-assets.test.mjs) and [clean-install checks](scripts/verify-installed.mjs)                  |

The [npm build](scripts/package.mjs) transpiles server and CLI sources to ESM, copies the sample and built dashboard, and keeps the root README identical across GitHub and npm. The [Electron application](desktop/main.cjs) is a separate, deferred target with its own runtime lock and [packaging guard](desktop/build.mjs). The npm package excludes Electron.

[License review](docs/audits/LICENSES.md) · [Engineering decisions](docs/engineering/DECISIONS.md) · [Verification workflow](.github/workflows/ci.yml) · [Contribution guide](CONTRIBUTING.md)
