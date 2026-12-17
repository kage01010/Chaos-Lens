# A field note through an outage

[Watch the real recording](../images/v03/chaos-lens-03.webm). The browser session lasts 72.8 seconds in the 0.3.1-rc.2 capture. Captions describe actions. Both the storage path and project directory are hidden. The separate historical [desktop screenshot](../images/desktop-03.jpg) shows the 0.3.0 native host.

| Time    | What to look for                                                                                                                               |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–11 s  | [Welcome](../images/v03/welcome.png), [playground overview](../images/v03/overview.png), light theme                                           |
| 11–22 s | [Project inspection](../images/v03/onboarding.png), [readiness checks](../images/v03/readiness.png), [registration](../images/v03/project.png) |
| 22–34 s | [Create a 1,800 ms outage](../images/v03/profiles.png), [choose the test](../images/v03/experiment.png) and review                             |
| 34–49 s | [Live execution](../images/v03/live.png) and [baseline comparison](../images/v03/comparison.png)                                               |
| 49–60 s | [Zoom and step](../images/v03/timeline-light.png), then inspect [assertion differences](../images/v03/assertions.png)                          |
| 60–73 s | [Trends](../images/v03/trends.png), [paired timeline](../images/v03/timeline.png) and [offline report](../images/v03/report.png)               |

After setup run `pnpm demo` from the source root. Leave port 4399 free. The [recording script](../../scripts/demo.mjs) creates a temporary store, exercises both playground implementations, registers the reviewed sample and records the comparison. It writes local screenshots, video, HTML and a print PDF under `artifacts/demo`. Timings depend on your machine. No seeded historical results are used.
