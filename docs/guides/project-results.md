# Profiles, comparisons and evidence

## What changes during a run

A baseline uses normal settings in the selected browser. A disrupted run uses one profile on the instrumented page of each test. Compare runs a baseline and then a disrupted experiment, each with a fresh browser and its own budget. If the first run is cancelled or ends in an operational failure, only that record is available. A completed failing baseline can be followed by a disrupted run, with an inconclusive comparison.

| CLI profile | Applied behavior                               | Scope                                                                                                |
| ----------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `latency`   | 350 ms of network latency                      | From setup until test teardown                                                                       |
| `download`  | 128 KiB/s download limit                       | From setup until test teardown                                                                       |
| `upload`    | 64 KiB/s upload limit                          | From setup until test teardown                                                                       |
| `offline`   | Temporary loss of browser network connectivity | Starts after the first approved document load. Restore after 1.5 seconds or at earlier test teardown |
| `cpu`       | 4× Chromium CPU slowdown                       | From setup until test teardown                                                                       |
| `viewport`  | 390 × 844 CSS pixels                           | From setup until test teardown                                                                       |

All six were exercised in headless Chromium. Bandwidth and latency are emulation settings. Small transfers can complete quickly, and a viewport resize does not emulate an entire phone. The outage timer is subject to scheduling. Inspect the actual interval in the trace. A test that finishes quickly can miss the effect. Use assertions that explicitly exercise the intended user action.

## Run and compare

With [the sample registered](../../README.md#try-field-notes), try these individually.

```sh
npx --offline chaos-lens run --project notes --suite save --baseline
npx --offline chaos-lens run --project notes --suite save --disrupted --profile cpu
npx --offline chaos-lens run --project notes --suite save --compare --profile offline --json
npx --offline chaos-lens history --project notes
```

The default mode is compare, using latency when no profile is specified. Budget per run is 3,000–300,000 ms, including setup. `--summary-only` drops individual request events. Use **Cancel** on a dashboard run or Ctrl+C for the active CLI process. Forced cancellation may preempt test teardown. Browser closure discards the isolated context. A missing restoration event remains unconfirmed.

In **Projects**, open a result, then select **Compare with**. Compatible runs have opposite modes, the same project revision, environment, suite, config and spec fingerprint, browser observation, Playwright version, platform and timeout. A registration change starts a new revision. The fingerprint covers two files, excluding imports, the server build, data and dependency tree. Provide a public application version and reset synthetic state between runs.

The duration delta is disrupted minus baseline, including launch, test runner startup and cleanup. It is a single observation, unsuitable for benchmarking. **Changed** includes a difference in coverage. A check reached in just one mode has **Unobserved** on the other side. Keys use test order, Playwright source line and column, and an occurrence count for repeats. An ordinal substitutes when location is unavailable. Dynamic test ordering, helpers at identical source positions and concurrent expectations can make alignment ambiguous. Inspect the native spec before assigning cause.

## Read outcomes

The terminal lifecycle is `COMPLETED`, `FAILED` or `CANCELLED`. Outcome separately describes what was observed. Input validation can refuse a request before it has a run ID.

| Outcome                   | Evidence and next action                                                                                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PASSED`                  | The runner succeeded. Each test had a check overlapping or following approved load and any control activation. Requested controls were restored. Inspect what the spec actually checked. |
| `ASSERTION_FAILED`        | A disrupted run reported a failed expectation. Compare against a passing baseline and reproduce.                                                                                         |
| `BASELINE_FAILED`         | A normal run reported an expectation mismatch. Resolve it before attributing any difference to disruption.                                                                               |
| `CONFIGURATION_ERROR`     | Missing dependency, unavailable files, incompatible config, discovery or suite startup error. Use doctor and run the native spec.                                                        |
| `ENVIRONMENT_UNAVAILABLE` | Root probe failed or the main document returned an error status. Check the application and approved origin.                                                                              |
| `BROWSER_ERROR`           | Browser, interaction, setup, teardown or runner failure without a reliable standalone assertion result. Inspect the last event and native runner.                                        |
| `UNSUPPORTED`             | A browser capability or the one-origin, one-page workflow boundary was exceeded.                                                                                                         |
| `TIMEOUT`                 | The experiment budget or native test deadline elapsed. An assertion retry limit can instead produce an expectation mismatch.                                                             |
| `CANCELLED`               | Execution stopped at the user's request. Partial evidence can be inspected.                                                                                                              |
| `INCONCLUSIVE`            | Missing observations, skips, expected failures, inconsistent runner evidence, incompatible inputs, an unsuccessful baseline or an operationally incomplete comparison.                   |

Page errors count uncaught page exceptions. A passing test can still have page errors. The tool cannot infer a business expectation from an exception or an HTTP status. A matched pair only reports a disrupted assertion failure as a difference when the baseline passed.

## Attach a report

Use **HTML**, **MD** or **JSON** above a single result or compatible pair. For CLI exports, substitute complete UUIDs from project history.

```sh
npx --offline chaos-lens compare BASELINE_ID DISRUPTED_ID
npx --offline chaos-lens report BASELINE_ID --with DISRUPTED_ID --format html
npx --offline chaos-lens report DISRUPTED_ID --format md
npx --offline chaos-lens report DISRUPTED_ID --format json
```

HTML opens offline. JSON includes structured runs, the optional comparison and reproduction commands. Markdown and HTML include the recorded timeline, outcomes, checks, environment, measurements, limitations and command lines. Files land in the configured store. Move a previous export before requesting the same filename again. Keep the original registration and verify the fingerprint before reproducing. The recipient needs a compatible trusted checkout and authorization to run the commands.

Review project labels, version, runtime metadata, timings and IDs before sharing. The reporter omits origins, absolute paths, assertion values, test titles, raw exceptions, headers, cookies, request bodies and screenshots. Paths and origins are still part of your private registration. [Timeline controls](timeline.md) · [Data handling](../../SECURITY.md)

[Capability matrix](compatibility.md) · [Custom profiles](profiles.md) · [Trends](trends.md) · [Offline reports](reports.md)
