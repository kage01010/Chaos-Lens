# Measuring visible recovery

A browser online event describes availability. It does not show that user work has finished. The metric starts at the first observed Online following an offline condition. It ends at a fixture state named Saved, Uploaded or Completed only if the latest corresponding save, upload or process request started after reconnect and returned HTTP 2xx. A new offline condition ends the observation window. Missing evidence yields an unobserved interval.

In corrected Interrupted Save run 2ce894da, Online arrived at 890 ms and Saved at 942 ms, a 52 ms interval. In the buggy counterpart Saved occurred before reconnect, so the interval was unobserved. Treating this as zero would reward a missing retry. Corrected Interrupted Upload run 05516258 took 591 ms after reconnect because several chunks still needed acknowledgement.

Always inspect the assertions alongside this duration. Repeated outages may contain several episodes. The implementation measures only the first reconnect episode. Matching relies on the operation name and event order. A full recovery analysis would correlate each operation and verify the recovered data independently.
