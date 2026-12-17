# Reducing a failing fixture workflow

Deleting the type action in Interrupted Save can yield an empty field for the wrong reason. The target mismatch still appears, yet even a healthy implementation would fail. A reduction oracle needs controls.

The reducer in packages/engine/minimize.ts pins the open step, fixture and assertions. It deletes contiguous partitions of the remaining actions and conditions. It rejects invalid scenarios. A candidate must fail at exactly the same assertion indices in buggy mode, pass an undisrupted buggy control and pass the disrupted corrected implementation.

In a separate trial on recorded run f5646067 the tool attempted six subsets and removed zero units. The corrected retry needs the observation window. Removing the text step invalidates a healthy control and removing the disruption eliminates the defect. Three further buggy executions in the [build log](../PROGRESS.md) all lost the text.

An unchanged result is useful evidence about this deletion order and oracle. It is not a mathematical proof of global minimality. The deletion search does not explore every combination, and its probe budget is finite.

## Follow-up with duration reduction

A later run on the same fixture used a ten-candidate budget. The first six deletion attempts retained the workflow structure. After a rejected wait change, the reducer shortened the outage from 500 to 250 ms, shortened the final wait from 1000 to 500 ms and then reduced the outage to 125 ms. The tool kept four evidence files including initial confirmation. A separate replay passed the buggy control, failed draft preservation under disruption and passed the corrected workflow. These settings are a reproduction observed on this host. They may be too short on a slower host.
