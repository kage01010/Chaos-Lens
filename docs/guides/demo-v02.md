# A save across an outage

[Inspect the sample](../../samples/field-notes/README.md) · [Read the spec](../../samples/field-notes/tests/save.spec.ts)

This walkthrough follows the 0.2.0 dashboard. For the current flow, see [Try Field Notes](../../README.md#try-field-notes).

## Reproduce in about a minute

Complete [installation](setup.md#one-command-checkout-setup). Start the dashboard and, in another terminal, run `pnpm --dir samples/field-notes start`. Review the test and config before granting trust. Use a new ID if a registration already exists.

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
