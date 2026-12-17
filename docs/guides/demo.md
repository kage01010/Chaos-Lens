# A lost draft in 60 seconds

[Watch the captioned WebM](../images/chaos-lens.webm) · [Scenario source](../../examples/interrupted-save.yaml) · [Timeline guide](timeline.md)

**Question for the audience** — If the application says _Saved_, what else should a regression test check?

## Before the minute starts

Complete the [installation](../../README.md#get-started), run `pnpm start` and open the printed URL. In **Playground**, select **Interrupted Save**, **Buggy**, one repeat, with **Baseline** off. Keep final screenshots enabled. Have a second terminal open in the workspace root with `CHAOS_MODE` unset. Use an unused filename for the downloaded spec.

![The real playground after saving My important document while online](../images/playground.png)

## Follow the recording

| Time    | Action                                                                                                             | Evidence to point out                                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| 00–06 s | Enter `My important document` in the preview and click **Save document**.                                          | The online editor keeps the text and displays Saved. This manual preview is separate from recorded runs.   |
| 06–11 s | Click **Run scenario**.                                                                                            | A fresh Chromium instance enters the same text. The preset requests a 500 ms outage before Save.           |
| 11–20 s | Inspect the mismatch. Select the red `POST /api/save` marker and then **1 failure**.                               | Chromium recorded a disconnect. The observed editor value is an empty string.                              |
| 20–26 s | Scroll down and expand **Final screenshot**.                                                                       | The status assertion passes while the preservation assertion fails.                                        |
| 26–30 s | Select **Playwright**. Save the download as `regressions/draft.spec.ts`.                                           | The test embeds the input, fault and both expected values.                                                 |
| 30–41 s | Return to **Playground**, choose **Corrected**, then **Run scenario**. Inspect the last save request.              | The first save still fails. A later request receives HTTP 200. Both checks pass.                           |
| 41–49 s | Click **Compare**. Choose the buggy run on the right if necessary. Focus the scrubber, press Home and select Play. | Follow the two cursors. Only one run records a successful retry.                                           |
| 49–60 s | Run `pnpm exec playwright test draft.spec.ts`.                                                                     | Playwright executes the downloaded test against the corrected fixture. It passes with both checks enabled. |

![The failed text check, passing status check and screenshot of the empty document](../images/lost-draft.png)

## What the recording establishes

The recording used the local Windows build, seed 42 and a 1080 × 680 fixture viewport. The two timelines have independent clocks. The buggy run `f72dd8af` started its save at 656 ms, recorded a disconnect and displayed Saved at 662 ms. It recorded the empty-editor mismatch at 1,671 ms. In corrected run `08f775b8`, Online arrived at 1,048 ms and Saved at 1,095 ms after an acknowledged retry. The measured interval was 47 ms on that run.

[Compare the two captured runs](../images/comparison.png). The [fixture code](../../apps/playground/fixture.ts) shows where the buggy error handler clears the input. The corrected handler retains the draft and retries. The mock service acknowledges a request without persisting it to a production datastore.

The recording uses a caption strip and pointer highlight. The final panel displays the command's captured stdout. The presentation overlays are separate from the dashboard. Elapsed times vary. Use your own run IDs in the [CLI](cli.md). The recording's database stays out of the source archive.

To check that the exported test also detects the original fault, run it in buggy mode using the [mode instructions](cli.md#test-the-export). Confirm that **text-preserved · editor** fails while the status check still passes.
