# A save across an outage

[Watch the 75-second recording](../images/chaos-lens-0.2.webm) · [Inspect the sample](../../samples/field-notes/README.md) · [Read the spec](../../samples/field-notes/tests/save.spec.ts)

The recording uses the production dashboard, a fresh local store, real headless Chromium runs and an independent Field Notes listener on an ephemeral loopback port. Captions and a pointer guide the viewer. The local directory is blurred during review. Other screenshots come from separate executions, so ports, IDs and timings differ.

## Reproduce in about a minute

Complete [installation](../../README.md#get-started). Start the dashboard and, in another terminal, run `pnpm --dir samples/field-notes start`. Review the test and config before granting trust. Use a new ID if a registration already exists.

| Seconds | Action and evidence                                                                                                                                                                                                                                         |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–5     | Start in **Playground**. Type a synthetic draft and save it.                                                                                                                                                                                                |
| 5–20    | Open **Projects → Add project**. Enter Field Notes, `notes`, Local development, `http://127.0.0.1:4399` and `samples/field-notes`. Leave `playwright.config.ts`. Enter `save` and `tests/save.spec.ts` in the two suite fields. Confirm trust and register. |
| 20–34   | Choose **Check**, then **Run experiment**. Keep **Baseline + disrupted**, choose **Temporary outage**, review the origin, test and budget, then run the comparison.                                                                                         |
| 34–46   | Watch the live stage and timer. Let both runs finish, even if the machine needs longer.                                                                                                                                                                     |
| 46–62   | Select the offline interval, focus the playback slider, press Home and play. Inspect **Online** and the subsequent POST. The captured HTTP 204 establishes acknowledgment.                                                                                  |
| 62–67   | Compare assertion rows. The recorded pair had four shared checks and two additional checks while offline. Confirm the text and site after reload in the spec.                                                                                               |
| 67–75   | Select **HTML** and open the saved comparison offline. Verify both run IDs, the timelines and reproduction commands.                                                                                                                                        |

If your data differs, read the events and [outcomes](project-results.md). Keep the actual result. The original [playground walkthrough](demo.md) remains available.
