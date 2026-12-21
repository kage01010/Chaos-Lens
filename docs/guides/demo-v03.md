# A field note through an outage

Start with [Field Notes](../../README.md#try-field-notes) and review the [test](../../samples/field-notes/tests/save.spec.ts). The example compares a normal save with one queued during a temporary outage.

## Follow the save

1. Inspect and register the sample with the local dashboard. Confirm that the readiness check finds the test runner and can reach the sample.
2. Choose **Temporary outage**, review the test and origin, then run both modes.
3. In the baseline, locate the POST to `/notes`. In the disrupted run, find the offline interval and move to the **Online** event.
4. Check the next POST for HTTP 204 and compare the assertion rows. If no POST appears, check request capture and the [missing write example](missing-write.md).
5. Export the [comparison report](reports.md). Open it offline and check that the two run IDs match the dashboard.

## Reproduce the walkthrough locally

After setup run `pnpm demo` from the source root. Leave port 4399 free. The [recording script](../../scripts/demo.mjs) creates a temporary store, exercises both playground implementations, registers the reviewed sample and records the comparison. It writes local screenshots, video, HTML and a print PDF under `artifacts/demo`. Timings depend on your machine. No seeded historical results are used.
