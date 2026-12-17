# Reading a chaos timeline

## Registered projects

Open a stored result in **Projects** or **Experiments → Project history**. Use **Compare with** to add the opposite mode for a matching revision. The global **Comparison** page is for playground traces. In the paired view, select the colored condition span, then inspect recorded events on either side. Use **Filter tracks** to isolate requests or assertions. The running clock includes the server probe and browser startup. Test steps use ordinals to avoid exposing private titles.

Look for the approved document load, activation and restoration events. An **Online** marker records the browser event. Compare it with the next request status and the expectations from your own spec. A missing request track can mean detail capture was disabled. Individual request recording is capped at the first 300 requests per test. [Interpret outcomes](project-results.md) · [Phone comparison](../images/project-pair-phone.png)

## Playground

Open a run from **Experiments** or select a point in the overview's duration chart. The playhead starts at the first observed failure, falling back to an assertion or the last event. Milliseconds are measured from experiment creation. Browser preparation is included.

![A failed browser save with its recorded request error and the later assertion mismatch](../images/inspect.png)

In this recorded Interrupted Save run, the save request began at 403 ms, inside the shaded offline interval. Chromium reported a disconnection. The editor still displayed Saved. At 1417 ms the preservation check observed an empty string. Select **1 failure** to return to the mismatch after inspecting the request. The 1014 ms difference between starts does not establish causality.

## Inspect a trace

| Action                             | Result                                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Drag the ruler or the lower slider | Move in time. The slider always spans the full run. The small bars reflect event starts in equal time intervals.                     |
| Point at a marker                  | See its timestamp, recorded details, duration when present and offset from the playhead. On touch, tap to inspect.                   |
| Click a numbered marker repeatedly | Cycle through nearby events. At higher zoom, nearby events can separate. Events at identical timestamps retain their sequence order. |
| Select a failure count             | Jump to the next visible failure or wrap to the first.                                                                               |
| Select a preceding event           | Inspect an earlier observation in the same run. Its offset is measured from the selected event's start.                              |
| Change the track filter            | Choose one track, all ten tracks, or just the active tracks. The filter also applies to the log.                                     |
| Expand **Recorded events & logs**  | Search the visible events by timestamp, category, label or detail. Select a result to inspect it.                                    |

Bars represent measured durations. A point can represent an event with no measured duration or a span too short to label at this scale. Shading extends recorded offline intervals through the other tracks. A failed request can be expected during an outage. Check the assertions to see whether the application recovered.

## Keyboard

Tab to the **Chaos timeline** region. Use the left and right arrows to step through visible events and Space to play or pause. Use **+** or **=** to zoom in and `-` to zoom out. The zoom multiplier button restores the full trace. On the slider, arrows adjust time and Home and End move to the limits. Buttons and fields keep their standard keyboard behavior.

## Compare two runs

Choose two records in **Experiments** and select **Compare**. Both charts use the longer duration and share a cursor, horizontal scroll and zoom. Diagonal hatching beyond a run's end marks time with no further recording. The inspector identifies the selected run. Narrow screens stack the charts. The offline bands still refer to each individual run.

[Interrupted Upload](../images/upload.png) shows several attempts while offline. [The phone layout](../images/phone.png) shows how to inspect a short trace without horizontal scrolling at 1×.
