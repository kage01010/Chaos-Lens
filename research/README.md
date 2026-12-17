# Lab notes

These notes use a [recorded data set](measurements.json) of 30 local runs. Each of ten presets ran against a buggy control with conditions disabled, a disrupted buggy fixture and a disrupted corrected fixture. All used seed 42, Windows x64, Node 24.24.0 and Chromium 160.0.8195.19. The file includes event order, offsets, durations, checks and environment for each run. It excludes screenshots. Reconstruct a workflow from its named [example](../examples/) or [regression](../regressions/).

| Question                                              | Note                                   |
| ----------------------------------------------------- | -------------------------------------- |
| How can two successful responses leave stale results? | [Response ordering](response-order.md) |
| Why can Saved be misleading?                          | [Unsaved work](preserving-work.md)     |
| What does a seed reproduce?                           | [Deterministic inputs](seeds.md)       |
| How do we reconstruct a failure?                      | [Event ordering](events.md)            |
| Where does a recovery measurement end?                | [Recovery intervals](recovery.md)      |
| Can the reproduction be smaller?                      | [Delta debugging](reduction.md)        |
| What makes an exported check trustworthy?             | [Regression design](regressions.md)    |

The [follow-up timing experiment](timing.md) adds 12 separate measurements at two CPU settings on one Windows host.

Each cell in the matrix represents one execution. A passing corrected run shows that this workflow passed on that host. The timings are observations from a controlled demonstration. They do not estimate reliability in the field. See [PROGRESS.md](../PROGRESS.md) for separate repeat and export checks.
