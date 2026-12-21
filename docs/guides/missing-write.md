# The save that never happened

[Read the current test](../../samples/field-notes/tests/save.spec.ts) · [Run the regression](#reproduce-locally)

A test can see **Saved**, reload a page and find every field intact even though the server received nothing. We found this gap in the 0.3.0 Field Notes test during the release audit. The missing write is a deliberate fault in a disposable copy of the sample.

## What changed in the test

| Step | Observation                                                                                                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | A local copy of Field Notes returns success in place of the save request. The survey entry survives reload.                                                                                |
| 2    | The archived 0.3.0 spec runs on the 0.3.1-rc.2 engine with Chromium. Four baseline checks and six outage checks pass. The server counts zero POSTs. The disrupted timeline shows two GETs. |
| 3    | Session storage restored the draft. The original test checked the UI alone. The corrected spec observes the POST to `/notes` and requires the expected site, text and HTTP 204 response.   |
| 4    | The corrected spec encounters the same missing write. Its acknowledgement assertion fails after reconnection, as expected.                                                                 |
| 5    | With the original request restored, five baseline checks and seven outage checks pass. Each run records a POST with HTTP 204.                                                              |

The counts come from Playwright assertions and a loopback request counter. The sample server acknowledges the request and discards its contents. Durable storage and exactly-once delivery are outside this test.

## Reproduce locally

After [setup](setup.md#one-command-checkout-setup), run the [negative control](../../tests/registered.test.ts) from the source root. It serves an in-memory copy with the request replaced by a resolved promise. It leaves the real sample files untouched.

```sh
pnpm test tests/registered.test.ts -t "Field Notes rejects Saved"
```

The outer regression passes only if the inner run detects the missing acknowledgement, records no POST and observes reconnection. Then run the current, unmodified app.

```sh
pnpm chaos-lens ci --sample --profile offline --policy strict
node scripts/verify-browser.ts chromium
```

The second command also checks the stored timeline, restoration, generated reports and cleanup. For the visual comparison, [run Field Notes in the dashboard](../../README.md#try-field-notes) and select the POST on the disrupted timeline. Timings vary by host.

These commands test the current correction and its failure control. The earlier [dashboard walkthrough](demo-v03.md) covers project registration and report export.
