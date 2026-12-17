# Author a local experiment

Start from an [example](../../examples/). Select one fixture. Use a description to explain the invariant. The first step must be a single open. Only registered field and button names work. The YAML decoder disables aliases and the runtime rejects unknown keys. Use the [generated JSON Schema](../../schema.json) for editor hints. Cross-field rules run in Zod at validation time.

| Fixture         | Type into | Click       | Additional observations |
| --------------- | --------- | ----------- | ----------------------- |
| document-editor | editor    | save-button | status                  |
| search          | query     | —           | results                 |
| upload          | —         | start       | progress                |
| form            | name      | next        | step                    |
| tasks           | —         | process     | result                  |

Every fixture exposes status and recovery-indicator. Use text-preserved on inputs, text on rendered output, or visible on a named target. Quote expected strings, especially values like 100%. The runner uses Playwright fill, click and wait, then reads final state. A missing element can indicate a fixture contract error. Use visible when visibility itself is the invariant.

## Waiting for an outcome

Checks without `within` read once. For an eventual outcome, add a 1–60000 ms observation window to any assertion. For example, the [retry window workflow](../../examples/retry-window.yaml) clicks Process and immediately starts observing both fields.

```yaml
assertions:
  - { type: text, target: status, expected: Completed, within: 2000 }
  - { type: text, target: result, expected: Ready, within: 2000 }
```

All windows open together. Each check stops on its first matching sample or expires independently. A match must be observed by the deadline. On expiry the engine uses the last timely sample. If no read finished in time the result is an operational timeout. The engine samples pending checks roughly every 25 ms, subject to browser response time. A brief transition can be missed. Use a final snapshot when later state changes matter, such as a stale search result overwriting a correct one. The experiment deadline also covers setup and observation. If it expires first, the result is an operational error.

## Scheduling

Each condition has exactly one trigger. The integer `at` counts milliseconds after open and the selected capability probes finish. The `before` key names the first matching click or type action and waits for the change before acting. Timeline timestamps include browser startup. A future condition that never starts makes the run an error. Active conditions can expire during a bounded check. A span that is still open when observation ends is clipped to the observed interval. End a freeze before assertions. A scheduled start must occur before the last workflow action ends.

| Type              | Extra fields             | Scope                                                                                    |
| ----------------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| offline           | duration                 | Temporary context disconnection. Cover the observation window for sustained offline mode |
| latency           | duration, ms             | CDP connection latency                                                                   |
| download / upload | duration, bytesPerSecond | Directional CDP limits                                                                   |
| cpu               | duration, rate           | Slowdown multiplier, 1–20                                                                |
| background        | duration                 | CDP frozen then active                                                                   |
| viewport          | duration, width, height  | Page dimensions in CSS pixels                                                            |
| reload / navigate | none                     | Reload or navigate to a new query on the same fixture                                    |
| delay             | duration, ms             | Add delay to new mock requests                                                           |
| timeout           | duration                 | Add 4000 ms to new requests, exceeding the 1800 ms client budget                         |
| unavailable       | duration                 | HTTP 503 for new mock requests                                                           |
| session-expired   | duration                 | HTTP 401 on form advancement                                                             |
| reorder           | duration, ms             | Delay the first search so the second can arrive first                                    |

Offline wins while any outage is active. Overlapping network limits use the lowest throughput and the greatest latency. CPU uses the highest slowdown. The latest active viewport wins. Mock delays are decided at request arrival. A network outage may affect a request differently depending on whether it has already been sent. The upload fixture issues five separate synthetic POSTs.

Use integer seeds from 0 through 4294967295. Workflows allow 1–80 steps, 0–30 conditions, and 1–20 assertions. Each wait or duration is 1–60000 ms. The overall timeout is 500–120000 ms. YAML input is capped at 65536 UTF-8 bytes. For a new custom case, first check a baseline and then check both modes. The engine makes no guarantee that custom scenarios distinguish them.
