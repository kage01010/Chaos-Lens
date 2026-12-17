# Repeating Interrupted Save under CPU throttling

How much does the observed time vary when the input stays fixed? A follow-up Windows run used the [Interrupted Save workflow](../examples/interrupted-save.yaml) with seed 42, the same viewport and three independent runs per implementation at each setting. Each run used a fresh browser and disabled screenshots. For the second group the runner prepended a CPU condition at 0 ms with rate 4 and duration 1700 ms.

| CPU condition | Implementation | Total duration range | Online to Saved | Outcome      |
| ------------- | -------------- | -------------------- | --------------- | ------------ |
| None          | Buggy          | 1543–2037 ms         | Unobserved      | 3 mismatches |
| None          | Corrected      | 1486–1563 ms         | 46–50 ms        | 3 passes     |
| 4× slowdown   | Buggy          | 1657–1806 ms         | Unobserved      | 3 mismatches |
| 4× slowdown   | Corrected      | 1697–1924 ms         | 52–71 ms        | 3 passes     |

The [12 observations](timing.json) include run IDs, environment, checks, recorded outage durations and recovery intervals. Measured offline spans ranged from 503 to 516 ms for a requested 500 ms. The corrected implementation retained the text in every run. The buggy one always reported Saved after dropping the text.

These are two scheduler settings on a single Windows machine. Browser startup contributes to total duration. Fixed run order, small sample size and other host activity limit interpretation. No result here estimates performance on another operating system. For timing-sensitive workflows, specify an acceptable deadline for the observable outcome and inspect the actual HTTP trace when it is missed.
